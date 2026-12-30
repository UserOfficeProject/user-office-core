import { inject, injectable } from 'tsyringe';

import { Tokens } from '../config/Tokens';
import { WorkflowDataSource } from '../datasources/WorkflowDataSource';
import { Authorized } from '../decorators';
import { MailService } from '../eventHandlers/MailService/MailService';
import { Roles } from '../models/Role';
import { UserWithRole } from '../models/User';
import { WorkflowType } from '../models/Workflow';

@injectable()
export default class WorkflowQueries {
  constructor(
    @inject(Tokens.WorkflowDataSource)
    public dataSource: WorkflowDataSource,
    @inject(Tokens.MailService)
    public emailService: MailService
  ) {}

  @Authorized([Roles.USER_OFFICER, Roles.INSTRUMENT_SCIENTIST])
  async getWorkflow(
    agent: UserWithRole | null,
    id: number,
    entityType: WorkflowType
  ) {
    const workflow = await this.dataSource.getWorkflow(id);

    if (workflow?.entityType !== entityType) {
      return null;
    }

    return workflow;
  }

  @Authorized([Roles.USER_OFFICER])
  async getAllWorkflows(agent: UserWithRole | null, entityType: WorkflowType) {
    const workflows = await this.dataSource.getAllWorkflows(entityType);

    return workflows;
  }

  @Authorized()
  async getConnections(agent: UserWithRole | null, workflowId: number) {
    return this.dataSource.getWorkflowConnections(workflowId);
  }

  @Authorized()
  async getWorkflowStatuses(agent: UserWithRole | null, workflowId: number) {
    return this.dataSource.getWorkflowStatuses(workflowId);
  }

  @Authorized()
  async getWorkflowStatus(
    agent: UserWithRole | null,
    workflowStatusId: number
  ) {
    return this.dataSource.getWorkflowStatus(workflowStatusId);
  }

  /**
   * Which roles are picked on a status and what they review is only for user
   * officers. Workflow statuses are also part of what applicants load with a
   * call, so other roles get an empty list rather than an error.
   */
  @Authorized()
  async getWorkflowStatusVisibleRoles(
    agent: UserWithRole | null,
    workflowStatusId: number
  ) {
    if (agent?.currentRole?.shortCode !== Roles.USER_OFFICER) {
      return [];
    }

    return this.dataSource.getWorkflowStatusVisibleRoles(workflowStatusId);
  }

  @Authorized()
  async getWorkflowStatusVisibleRoleIds(
    agent: UserWithRole | null,
    workflowStatusId: number
  ) {
    if (agent?.currentRole?.shortCode !== Roles.USER_OFFICER) {
      return [];
    }

    return this.dataSource.getWorkflowStatusVisibleRoleIds(workflowStatusId);
  }

  @Authorized([Roles.USER_OFFICER])
  async getStatusChangingEventsByConnectionId(
    agent: UserWithRole | null,
    workflowConnectionId: number
  ) {
    const statusChangingEvents =
      await this.dataSource.getStatusChangingEventsByConnectionIds([
        workflowConnectionId,
      ]);

    return statusChangingEvents;
  }
}
