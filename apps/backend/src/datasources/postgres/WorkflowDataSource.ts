import { GraphQLError } from 'graphql';
import { inject, injectable } from 'tsyringe';

import { Tokens } from '../../config/Tokens';
import { StatusChangingEvent } from '../../models/StatusChangingEvent';
import { Workflow } from '../../models/Workflow';
import { WorkflowConnection } from '../../models/WorkflowConnections';
import { WorkflowStatus } from '../../models/WorkflowStatus';
import { WorkflowStatusVisibleRole } from '../../models/WorkflowStatusVisibleRole';
import { CreateWorkflowConnectionInput } from '../../resolvers/mutations/settings/CreateWorkflowConnectionMutation';
import { CreateWorkflowInput } from '../../resolvers/mutations/settings/CreateWorkflowMutation';
import { UpdateWorkflowInput } from '../../resolvers/mutations/settings/UpdateWorkflowMutation';
import { UpdateWorkflowStatusInput } from '../../resolvers/mutations/settings/UpdateWorkflowStatusMutation';
import { StatusDataSource } from '../StatusDataSource';
import { WorkflowDataSource } from '../WorkflowDataSource';
import database from './database';
import {
  StatusChangingEventRecord,
  WorkflowConnectionHasActionsRecord,
  WorkflowConnectionRecord,
  WorkflowRecord,
  WorkflowStatusRecord,
  WorkflowStructure,
} from './records';
import { AddStatusToWorkflowInput } from '../../resolvers/mutations/settings/AddStatusToWorkflowMutation';

@injectable()
export default class PostgresWorkflowDataSource implements WorkflowDataSource {
  private workflowStructureCache = new Map<
    number,
    {
      updatedAt: number;
      structure: WorkflowStructure;
    }
  >();

  constructor(
    @inject(Tokens.StatusDataSource) private statusDataSource: StatusDataSource
  ) {}

  private createWorkflowObject(workflow: WorkflowRecord) {
    return new Workflow(
      workflow.workflow_id,
      workflow.name,
      workflow.description,
      workflow.entity_type,
      workflow.connection_line_type
    );
  }

  private createWorkflowConnectionObject(
    workflowConnection: WorkflowConnectionRecord
  ) {
    return new WorkflowConnection(
      workflowConnection.workflow_status_connection_id,
      workflowConnection.workflow_id,
      workflowConnection.prev_workflow_status_id,
      workflowConnection.next_workflow_status_id,
      workflowConnection.source_handle,
      workflowConnection.target_handle
    );
  }

  private createWorkflowStatusObject(workflowStatus: WorkflowStatusRecord) {
    return new WorkflowStatus(
      workflowStatus.workflow_status_id,
      workflowStatus.workflow_id,
      workflowStatus.status_id,
      workflowStatus.pos_x,
      workflowStatus.pos_y
    );
  }

  async createWorkflow(
    newWorkflowInput: CreateWorkflowInput
  ): Promise<Workflow> {
    const initialStatus = await this.statusDataSource.getInitialStatus(
      newWorkflowInput.entityType
    );

    if (!initialStatus) {
      throw new GraphQLError(
        `Could not find default status for ${newWorkflowInput.entityType}`
      );
    }

    const [workflowRecord]: WorkflowRecord[] = await database
      .insert({
        name: newWorkflowInput.name,
        description: newWorkflowInput.description,
        entity_type: newWorkflowInput.entityType,
      })
      .into('workflows')
      .returning('*');

    if (!workflowRecord) {
      throw new GraphQLError(
        `Could not create workflow ${newWorkflowInput.name}`
      );
    }

    await this.addStatusToWorkflow({
      statusId: initialStatus.id,
      workflowId: workflowRecord.workflow_id,
      posX: 0,
      posY: 0,
    });

    return this.createWorkflowObject(workflowRecord);
  }
  async getWorkflow(workflowId: number): Promise<Workflow | null> {
    return database
      .select()
      .from('workflows')
      .where('workflow_id', workflowId)
      .first()
      .then((workflow: WorkflowRecord | null) =>
        workflow ? this.createWorkflowObject(workflow) : null
      );
  }
  async getAllWorkflows(
    entityType: Workflow['entityType']
  ): Promise<Workflow[]> {
    return database
      .select('*')
      .from('workflows')
      .orderBy('workflow_id', 'asc')
      .where('entity_type', entityType)
      .then((workflows: WorkflowRecord[]) => {
        return workflows.map((workflow) => this.createWorkflowObject(workflow));
      });
  }
  async updateWorkflow(workflow: UpdateWorkflowInput): Promise<Workflow> {
    return database
      .update(
        {
          workflow_id: workflow.id,
          name: workflow.name,
          description: workflow.description,
          connection_line_type: workflow.connectionLineType,
        },
        ['*']
      )
      .from('workflows')
      .where('workflow_id', workflow.id)
      .then((records: WorkflowRecord[]) => {
        if (records === undefined || !records.length) {
          throw new GraphQLError(`Workflow not found ${workflow.id}`);
        }

        return this.createWorkflowObject(records[0]);
      });
  }

  async updateWorkflowTimestamp(workflowId: number): Promise<void> {
    await database
      .update({
        updated_at: new Date(),
      })
      .from('workflows')
      .where('workflow_id', workflowId);
  }

  async deleteWorkflow(workflowId: number): Promise<Workflow> {
    return database('workflows')
      .where('workflow_id', workflowId)
      .del()
      .returning('*')
      .then((workflows: WorkflowRecord[]) => {
        if (workflows === undefined || workflows.length !== 1) {
          throw new GraphQLError(
            `Could not delete workflow with id: ${workflowId} `
          );
        }

        this.workflowStructureCache.delete(workflowId);

        return this.createWorkflowObject(workflows[0]);
      });
  }

  async cloneWorkflow(workflowId: number): Promise<Workflow> {
    return database.transaction(async (trx) => {
      // fetch source workflow
      const sourceWorkflow: WorkflowRecord | undefined = await trx
        .select('*')
        .from('workflows')
        .where('workflow_id', workflowId)
        .first();

      if (!sourceWorkflow) {
        throw new GraphQLError(
          `Could not find workflow with id: ${workflowId}`
        );
      }

      // create new cloned workflow
      const clonedName = `Copy of ${sourceWorkflow.name}`;
      const [newWorkflowRecord]: WorkflowRecord[] = await trx
        .insert({
          name: clonedName,
          description: sourceWorkflow.description,
          entity_type: sourceWorkflow.entity_type,
          connection_line_type: sourceWorkflow.connection_line_type,
        })
        .into('workflows')
        .returning('*');

      if (!newWorkflowRecord) {
        throw new GraphQLError('Could not create cloned workflow');
      }

      const newWorkflowId = newWorkflowRecord.workflow_id;

      // clone workflow statuses and build status mapping
      const sourceStatuses: WorkflowStatusRecord[] = await trx
        .select('*')
        .from('workflow_has_statuses')
        .where('workflow_id', workflowId);

      const statusIdMap = new Map<number, number>();

      for (const status of sourceStatuses) {
        const [newStatus]: WorkflowStatusRecord[] = await trx
          .insert({
            workflow_id: newWorkflowId,
            status_id: status.status_id,
            pos_x: status.pos_x,
            pos_y: status.pos_y,
          })
          .into('workflow_has_statuses')
          .returning('*');

        if (newStatus) {
          statusIdMap.set(
            status.workflow_status_id,
            newStatus.workflow_status_id
          );
        }
      }

      // clone role visibility of workflow statuses
      if (statusIdMap.size > 0) {
        const sourceVisibleRoles: {
          workflow_status_id: number;
          role_id: number;
          template_id: number | null;
          answer_reader_role_ids: number[];
          questionnaire_name: string | null;
        }[] = await trx
          .select('*')
          .from('workflow_status_visible_roles')
          .whereIn('workflow_status_id', [...statusIdMap.keys()]);

        if (sourceVisibleRoles.length > 0) {
          await trx('workflow_status_visible_roles').insert(
            sourceVisibleRoles.map((visibleRole) => ({
              workflow_status_id: statusIdMap.get(
                visibleRole.workflow_status_id
              ),
              role_id: visibleRole.role_id,
              template_id: visibleRole.template_id,
              answer_reader_role_ids: visibleRole.answer_reader_role_ids,
              questionnaire_name: visibleRole.questionnaire_name,
            }))
          );
        }
      }

      // clone workflow connections and build connection mapping
      const sourceConnections: WorkflowConnectionRecord[] = await trx
        .select('*')
        .from('workflow_status_connections')
        .where('workflow_id', workflowId);

      const connectionIdMap = new Map<number, number>();

      for (const connection of sourceConnections) {
        const newPrevStatusId = statusIdMap.get(
          connection.prev_workflow_status_id
        );
        const newNextStatusId = statusIdMap.get(
          connection.next_workflow_status_id
        );

        if (newPrevStatusId === undefined || newNextStatusId === undefined) {
          throw new GraphQLError(
            `Could not find cloned status mapping for connection Id ${connection.workflow_status_connection_id} ` +
              `(previous status Id: ${connection.prev_workflow_status_id}, next status Id: ${connection.next_workflow_status_id}).`
          );
        }

        const [newConnection]: WorkflowConnectionRecord[] = await trx
          .insert({
            workflow_id: newWorkflowId,
            prev_workflow_status_id: newPrevStatusId,
            next_workflow_status_id: newNextStatusId,
            source_handle: connection.source_handle,
            target_handle: connection.target_handle,
          })
          .into('workflow_status_connections')
          .returning('*');

        if (newConnection) {
          connectionIdMap.set(
            connection.workflow_status_connection_id,
            newConnection.workflow_status_connection_id
          );
        }
      }

      // clone status changing events based on connections
      if (sourceConnections.length > 0) {
        const sourceConnectionIds = sourceConnections.map(
          (c) => c.workflow_status_connection_id
        );

        const sourceEvents: StatusChangingEventRecord[] = await trx
          .select('*')
          .from('workflow_status_connection_has_events')
          .whereIn('workflow_status_connection_id', sourceConnectionIds);

        for (const event of sourceEvents) {
          const newConnectionId = connectionIdMap.get(
            Number(event.workflow_status_connection_id)
          );

          if (newConnectionId !== undefined) {
            await trx
              .insert({
                workflow_status_connection_id: newConnectionId,
                status_changing_event: event.status_changing_event,
              })
              .into('workflow_status_connection_has_events');
          }
        }

        // clone status actions based on connections
        const sourceActions: WorkflowConnectionHasActionsRecord[] = await trx
          .select('*')
          .from('workflow_status_connection_has_actions')
          .whereIn('workflow_status_connection_id', sourceConnectionIds);

        for (const action of sourceActions) {
          const newConnectionId = connectionIdMap.get(
            action.workflow_status_connection_id
          );

          if (newConnectionId !== undefined) {
            await trx
              .insert({
                workflow_status_connection_id: newConnectionId,
                workflow_status_action_id: action.workflow_status_action_id,
                workflow_id: newWorkflowId,
                config: action.config,
              })
              .into('workflow_status_connection_has_actions');
          }
        }
      }

      return this.createWorkflowObject(newWorkflowRecord);
    });
  }

  async getWorkflowConnections(
    workflowId: number
  ): Promise<WorkflowConnection[]> {
    const workflowConnections: WorkflowConnectionRecord[] = await database
      .select('*')
      .from('workflow_status_connections')
      .where('workflow_id', workflowId);

    return workflowConnections.map((workflowConnection) =>
      this.createWorkflowConnectionObject(workflowConnection)
    );
  }

  async getWorkflowStatuses(workflowId: number): Promise<WorkflowStatus[]> {
    const workflowStatuses: WorkflowStatusRecord[] = await database
      .select('*')
      .from('workflow_has_statuses')
      .where('workflow_id', workflowId);

    return workflowStatuses.map((workflowStatus) =>
      this.createWorkflowStatusObject(workflowStatus)
    );
  }

  async getInitialWorkflowStatus(
    workflowId: number
  ): Promise<WorkflowStatus | null> {
    const workflow = await database
      .select()
      .from('workflows')
      .where('workflow_id', workflowId)
      .first();

    if (!workflow) {
      throw new GraphQLError(`Workflow not found with id: ${workflowId}`);
    }

    const defaultStatus = await this.statusDataSource.getInitialStatus(
      workflow.entity_type
    );

    if (!defaultStatus) {
      return null;
    }

    const workflowStatus: WorkflowStatusRecord | null = await database
      .select()
      .from('workflow_has_statuses')
      .where('workflow_id', workflowId)
      .andWhere('status_id', defaultStatus.id)
      .first();

    if (!workflowStatus) {
      return null;
    }

    return this.createWorkflowStatusObject(workflowStatus);
  }

  async getWorkflowConnection(
    connectionId: number
  ): Promise<WorkflowConnection | null> {
    const workflowConnection: WorkflowConnectionRecord = await database
      .select('*')
      .from('workflow_status_connections')
      .where('workflow_status_connection_id', connectionId)
      .first();

    return workflowConnection
      ? this.createWorkflowConnectionObject(workflowConnection)
      : null;
  }
  async addStatusToWorkflow(
    newWorkflowStatusInput: AddStatusToWorkflowInput
  ): Promise<WorkflowStatus> {
    const workflow = await this.getWorkflow(newWorkflowStatusInput.workflowId);

    if (!workflow) {
      throw new GraphQLError(
        `Could not find workflow with id: ${newWorkflowStatusInput.workflowId}`
      );
    }
    const [workflowStatusRecord]: WorkflowStatusRecord[] = await database
      .insert({
        workflow_id: newWorkflowStatusInput.workflowId,
        status_id: newWorkflowStatusInput.statusId,
        pos_x: newWorkflowStatusInput.posX,
        pos_y: newWorkflowStatusInput.posY,
      })
      .into('workflow_has_statuses')
      .returning('*');

    if (!workflowStatusRecord) {
      throw new GraphQLError('Could not create workflow status');
    }

    await this.updateWorkflowTimestamp(newWorkflowStatusInput.workflowId);

    return this.createWorkflowStatusObject(workflowStatusRecord);
  }

  async updateWorkflowStatus(
    args: UpdateWorkflowStatusInput
  ): Promise<WorkflowStatus> {
    const [updatedStatus]: WorkflowStatusRecord[] = await database
      .update(
        {
          pos_x: args.posX,
          pos_y: args.posY,
        },
        ['*']
      )
      .from('workflow_has_statuses')
      .where('workflow_status_id', args.workflowStatusId);

    if (!updatedStatus) {
      throw new GraphQLError('Could not update workflow status');
    }

    await this.updateWorkflowTimestamp(updatedStatus.workflow_id);

    return this.createWorkflowStatusObject(updatedStatus);
  }

  async getWorkflowStatusVisibleRoles(
    workflowStatusId: number
  ): Promise<WorkflowStatusVisibleRole[]> {
    const records: {
      workflow_status_id: number;
      role_id: number;
      template_id: number | null;
      answer_reader_role_ids: number[] | null;
      questionnaire_name: string | null;
    }[] = await database
      .select('*')
      .from('workflow_status_visible_roles')
      .where('workflow_status_id', workflowStatusId)
      .orderBy('role_id');

    return records.map(
      (record) =>
        new WorkflowStatusVisibleRole(
          record.workflow_status_id,
          record.role_id,
          record.template_id,
          record.answer_reader_role_ids ?? [],
          record.questionnaire_name
        )
    );
  }

  async getWorkflowStatusVisibleRoleIds(
    workflowStatusId: number
  ): Promise<number[]> {
    return (await this.getWorkflowStatusVisibleRoles(workflowStatusId)).map(
      (visibleRole) => visibleRole.roleId
    );
  }

  async setWorkflowStatusVisibleRoles(
    workflowStatusId: number,
    roles: {
      roleId: number;
      templateId?: number | null;
      answerReaderRoleIds?: number[] | null;
      questionnaireName?: string | null;
    }[]
  ): Promise<WorkflowStatusVisibleRole[]> {
    const workflowStatus = await this.getWorkflowStatus(workflowStatusId);

    if (!workflowStatus) {
      throw new GraphQLError(
        `Could not find workflow status with id: ${workflowStatusId}`
      );
    }

    // One row per role; the last entry for a role wins
    const rolesById = new Map(roles.map((role) => [role.roleId, role]));

    await database.transaction(async (trx) => {
      await trx('workflow_status_visible_roles')
        .where('workflow_status_id', workflowStatusId)
        .delete();

      if (rolesById.size > 0) {
        await trx('workflow_status_visible_roles').insert(
          [...rolesById.values()].map((role) => ({
            workflow_status_id: workflowStatusId,
            role_id: role.roleId,
            template_id: role.templateId ?? null,
            // A role always reads its own answers; no need to list it
            answer_reader_role_ids: [
              ...new Set(role.answerReaderRoleIds ?? []),
            ].filter((readerRoleId) => readerRoleId !== role.roleId),
            questionnaire_name: role.questionnaireName?.trim() || null,
          }))
        );
      }
    });

    await this.updateWorkflowTimestamp(workflowStatus.workflowId);

    return this.getWorkflowStatusVisibleRoles(workflowStatusId);
  }

  async createWorkflowConnection({
    prevWorkflowStatusId,
    nextWorkflowStatusId,
    sourceHandle,
    targetHandle,
  }: CreateWorkflowConnectionInput): Promise<WorkflowConnection> {
    const prevStatus = await this.getWorkflowStatus(prevWorkflowStatusId);

    if (!prevStatus) {
      throw new GraphQLError(
        `Could not find workflow status with id: ${prevWorkflowStatusId}`
      );
    }

    const nextStatus = await this.getWorkflowStatus(nextWorkflowStatusId);

    if (!nextStatus) {
      throw new GraphQLError(
        `Could not find workflow status with id: ${nextWorkflowStatusId}`
      );
    }

    if (prevStatus.workflowId !== nextStatus.workflowId) {
      throw new GraphQLError(
        `Cannot connect statuses from different workflows previous status belongs to workflow id: ${prevStatus.workflowId} while next status belongs to workflow id: ${nextStatus.workflowId}`
      );
    }

    const [createdConnection]: WorkflowConnectionRecord[] = await database(
      'workflow_status_connections'
    )
      .insert({
        workflow_id: prevStatus.workflowId,
        prev_workflow_status_id: prevWorkflowStatusId,
        next_workflow_status_id: nextWorkflowStatusId,
        source_handle: sourceHandle,
        target_handle: targetHandle,
      })
      .returning('*');

    if (!createdConnection) {
      throw new GraphQLError('Could not create workflow connection');
    }

    await this.updateWorkflowTimestamp(createdConnection.workflow_id);

    return this.createWorkflowConnectionObject(createdConnection);
  }

  async deleteWorkflowConnection(
    connectionId: number
  ): Promise<WorkflowConnection | null> {
    const [deletedConnection]: WorkflowConnectionRecord[] = await database(
      'workflow_status_connections'
    )
      .where('workflow_status_connection_id', connectionId)
      .del()
      .returning('*');

    if (!deletedConnection) {
      return null;
    }

    await this.updateWorkflowTimestamp(deletedConnection.workflow_id);

    return this.createWorkflowConnectionObject(deletedConnection);
  }

  async deleteWorkflowStatus(
    workflowStatusId: number
  ): Promise<WorkflowStatus> {
    const [deletedStatus]: WorkflowStatusRecord[] = await database(
      'workflow_has_statuses'
    )
      .where('workflow_status_id', workflowStatusId)
      .del()
      .returning('*');

    if (!deletedStatus) {
      throw new GraphQLError(
        `Could not delete from workflow_has_statuses with workflow_status_id: ${workflowStatusId} `
      );
    }

    await this.updateWorkflowTimestamp(deletedStatus.workflow_id);

    return this.createWorkflowStatusObject(deletedStatus);
  }

  private createStatusChangingEventObject(
    statusChangingEvent: StatusChangingEventRecord
  ) {
    return new StatusChangingEvent(
      statusChangingEvent.workflow_status_connection_id,
      statusChangingEvent.status_changing_event
    );
  }

  async setStatusChangingEventsOnConnection(
    workflowConnectionId: number,
    statusChangingEvents: string[]
  ): Promise<StatusChangingEvent[]> {
    const workflowConnection = await database
      .select()
      .from('workflow_status_connections')
      .where('workflow_status_connection_id', workflowConnectionId)
      .first()
      .then((workflowConnection: WorkflowConnectionRecord | null) =>
        workflowConnection
          ? this.createWorkflowConnectionObject(workflowConnection)
          : null
      );

    if (!workflowConnection) {
      throw new GraphQLError(
        `Could not find workflow connection with id: ${workflowConnectionId}`
      );
    }

    await database('workflow_status_connection_has_events')
      .where('workflow_status_connection_id', workflowConnectionId)
      .del();

    const eventsToReturn: StatusChangingEvent[] = [];

    for (const eventName of statusChangingEvents) {
      await database('workflow_status_connection_has_events').insert({
        workflow_status_connection_id: workflowConnectionId,
        status_changing_event: eventName,
      });

      eventsToReturn.push(
        new StatusChangingEvent(workflowConnectionId, eventName)
      );
    }

    if (workflowConnection) {
      await this.updateWorkflowTimestamp(workflowConnection.workflowId);
    }

    return eventsToReturn;
  }

  async getStatusChangingEventsByConnectionIds(
    workflowConnectionIds: number[]
  ): Promise<StatusChangingEvent[]> {
    return database
      .select('workflow_status_connection_id', 'status_changing_event')
      .from('workflow_status_connection_has_events')
      .whereIn('workflow_status_connection_id', workflowConnectionIds)
      .then((statusChangingEvents: StatusChangingEventRecord[]) => {
        return statusChangingEvents.map((statusChangingEvent) =>
          this.createStatusChangingEventObject(statusChangingEvent)
        );
      });
  }

  async getWorkflowStatus(
    workflowStatusId: number
  ): Promise<WorkflowStatus | null> {
    const workflowStatus: WorkflowStatusRecord = await database
      .select('*')
      .from('workflow_has_statuses')
      .where('workflow_status_id', workflowStatusId)
      .first();

    return workflowStatus
      ? this.createWorkflowStatusObject(workflowStatus)
      : null;
  }

  async getWorkflowStructure(workflowId: number): Promise<WorkflowStructure> {
    const workflow = await database
      .select('updated_at')
      .from('workflows')
      .where('workflow_id', workflowId)
      .first();

    if (!workflow) {
      throw new GraphQLError(`Workflow not found with id: ${workflowId}`);
    }

    const cacheEntry = this.workflowStructureCache.get(workflowId);
    if (
      cacheEntry &&
      workflow.updated_at &&
      cacheEntry.updatedAt === new Date(workflow.updated_at).getTime()
    ) {
      return cacheEntry.structure;
    }

    const workflowStatuses = await database
      .select(
        'workflow_has_statuses.workflow_status_id as workflowStatusId',
        'workflow_has_statuses.status_id as statusId'
      )
      .from('workflow_has_statuses')
      .join('statuses', 'workflow_has_statuses.status_id', 'statuses.status_id')
      .where('workflow_has_statuses.workflow_id', workflowId);

    const workflowConnections = await database
      .select(
        'workflow_status_connections.workflow_status_connection_id as workflowStatusConnectionId',
        'workflow_status_connections.prev_workflow_status_id as prevWorkflowStatusId',
        'workflow_status_connections.next_workflow_status_id as nextWorkflowStatusId',
        'workflow_status_connection_has_events.status_changing_event as statusChangingEvent'
      )
      .from('workflow_status_connections')
      .leftJoin(
        'workflow_status_connection_has_events',
        'workflow_status_connections.workflow_status_connection_id',
        'workflow_status_connection_has_events.workflow_status_connection_id'
      )
      .where('workflow_status_connections.workflow_id', workflowId);

    const normalizedWorkflowConnectionsMap = new Map<
      number,
      {
        workflowStatusConnectionId: number;
        prevWorkflowStatusId: number;
        nextWorkflowStatusId: number;
        statusChangingEvents: string[];
      }
    >();

    workflowConnections.forEach((wc) => {
      const existingConnection = normalizedWorkflowConnectionsMap.get(
        wc.workflowStatusConnectionId
      );

      if (!existingConnection) {
        normalizedWorkflowConnectionsMap.set(wc.workflowStatusConnectionId, {
          workflowStatusConnectionId: wc.workflowStatusConnectionId,
          prevWorkflowStatusId: wc.prevWorkflowStatusId,
          nextWorkflowStatusId: wc.nextWorkflowStatusId,
          statusChangingEvents: [],
        });
      }

      if (wc.statusChangingEvent) {
        normalizedWorkflowConnectionsMap
          .get(wc.workflowStatusConnectionId)!
          .statusChangingEvents.push(wc.statusChangingEvent);
      }
    });

    const normalizedWorkflowConnections = Array.from(
      normalizedWorkflowConnectionsMap.values()
    );

    if (workflow.updated_at) {
      this.workflowStructureCache.set(workflowId, {
        updatedAt: new Date(workflow.updated_at).getTime(),
        structure: {
          workflowStatuses,
          workflowConnections: normalizedWorkflowConnections,
        },
      });
    }

    return {
      workflowStatuses,
      workflowConnections: normalizedWorkflowConnections,
    };
  }
}
