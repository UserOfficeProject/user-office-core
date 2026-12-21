import {
  addNextStatusEventsValidationSchema,
  addStatusActionsToConnectionValidationSchema,
  cloneWorkflowValidationSchema,
  createWorkflowValidationSchema,
  deleteWorkflowStatusValidationSchema,
  deleteWorkflowValidationSchema,
  updateWorkflowValidationSchema,
} from '@user-office-software/duo-validation';
import { inject, injectable } from 'tsyringe';

import { Tokens } from '../config/Tokens';
import { StatusActionsDataSource } from '../datasources/StatusActionsDataSource';
import { WorkflowDataSource } from '../datasources/WorkflowDataSource';
import { Authorized, ValidateArgs } from '../decorators';
import { rejection, Rejection } from '../models/Rejection';
import { Roles } from '../models/Role';
import {
  ConnectionHasStatusAction,
  StatusActionType,
} from '../models/StatusAction';
import { StatusChangingEvent } from '../models/StatusChangingEvent';
import { UserWithRole } from '../models/User';
import { Workflow } from '../models/Workflow';
import { WorkflowConnection } from '../models/WorkflowConnections';
import { WorkflowStatus } from '../models/WorkflowStatus';
import { AddStatusToWorkflowInput } from '../resolvers/mutations/settings/AddStatusToWorkflowMutation';
import { CreateWorkflowConnectionInput } from '../resolvers/mutations/settings/CreateWorkflowConnectionMutation';
import { CreateWorkflowInput } from '../resolvers/mutations/settings/CreateWorkflowMutation';
import { DeleteWorkflowStatusInput } from '../resolvers/mutations/settings/DeleteWorkflowStatusMutation';
import { SetStatusActionsOnConnectionInput } from '../resolvers/mutations/settings/SetStatusActionsOnConnectionMutation';
import { SetStatusChangingEventsOnConnectionInput } from '../resolvers/mutations/settings/SetStatusChangingEventsOnConnectionMutation';
import { SetWorkflowStatusVisibleRolesInput } from '../resolvers/mutations/settings/SetWorkflowStatusVisibleRolesMutation';
import { UpdateWorkflowInput } from '../resolvers/mutations/settings/UpdateWorkflowMutation';
import { UpdateWorkflowStatusInput } from '../resolvers/mutations/settings/UpdateWorkflowStatusMutation';
import { EmailStatusActionRecipients } from '../resolvers/types/StatusActionConfig';

@injectable()
export default class WorkflowMutations {
  constructor(
    @inject(Tokens.WorkflowDataSource)
    private dataSource: WorkflowDataSource,

    @inject(Tokens.StatusActionsDataSource)
    private statusActionsDataSource: StatusActionsDataSource
  ) {}

  @ValidateArgs(createWorkflowValidationSchema)
  @Authorized([Roles.USER_OFFICER])
  async createWorkflow(
    agent: UserWithRole | null,
    args: CreateWorkflowInput
  ): Promise<Workflow | Rejection> {
    return this.dataSource.createWorkflow(args).catch((error) => {
      return rejection('Could not create workflows', { agent, args }, error);
    });
  }

  @ValidateArgs(updateWorkflowValidationSchema)
  @Authorized([Roles.USER_OFFICER])
  async updateWorkflow(
    agent: UserWithRole | null,
    args: UpdateWorkflowInput
  ): Promise<Workflow | Rejection> {
    return this.dataSource.updateWorkflow(args).catch((error) => {
      return rejection('Could not update workflow', { agent, args }, error);
    });
  }

  @ValidateArgs(deleteWorkflowValidationSchema)
  @Authorized([Roles.USER_OFFICER])
  async deleteWorkflow(
    agent: UserWithRole | null,
    args: { id: number }
  ): Promise<Workflow | Rejection> {
    return this.dataSource.deleteWorkflow(args.id).catch((error) => {
      return rejection('Could not delete workflow', { agent, args }, error);
    });
  }

  @ValidateArgs(cloneWorkflowValidationSchema)
  @Authorized([Roles.USER_OFFICER])
  async cloneWorkflow(
    agent: UserWithRole | null,
    {
      workflowId,
    }: {
      workflowId: number;
    }
  ) {
    return this.dataSource.cloneWorkflow(workflowId).catch((error) => {
      return rejection(
        'Could not clone workflow',
        { agent, workflowId },
        error
      );
    });
  }

  @Authorized([Roles.USER_OFFICER])
  async addStatusToWorkflow(
    agent: UserWithRole | null,
    args: AddStatusToWorkflowInput
  ): Promise<WorkflowStatus | Rejection> {
    try {
      return await this.dataSource.addStatusToWorkflow(args);
    } catch (error) {
      return rejection('Could not add workflow status', { agent, args }, error);
    }
  }

  @Authorized([Roles.USER_OFFICER])
  async createWorkflowConnection(
    agent: UserWithRole | null,
    args: CreateWorkflowConnectionInput
  ): Promise<WorkflowConnection | Rejection> {
    try {
      return await this.dataSource.createWorkflowConnection(args);
    } catch (error) {
      return rejection(
        'Could not add workflow connection',
        { agent, args },
        error
      );
    }
  }

  @Authorized([Roles.USER_OFFICER])
  async updateWorkflowStatus(
    agent: UserWithRole | null,
    args: UpdateWorkflowStatusInput
  ): Promise<WorkflowStatus | Rejection> {
    try {
      return await this.dataSource.updateWorkflowStatus(args);
    } catch (error) {
      return rejection(
        'Could not update workflow status',
        { agent, args },
        error
      );
    }
  }

  @Authorized([Roles.USER_OFFICER])
  async setWorkflowStatusVisibleRoles(
    agent: UserWithRole | null,
    args: SetWorkflowStatusVisibleRolesInput
  ): Promise<WorkflowStatus | Rejection> {
    try {
      await this.dataSource.setWorkflowStatusVisibleRoles(
        args.workflowStatusId,
        args.roleIds
      );

      const workflowStatus = await this.dataSource.getWorkflowStatus(
        args.workflowStatusId
      );

      if (!workflowStatus) {
        return rejection('Could not find workflow status', { agent, args });
      }

      return workflowStatus;
    } catch (error) {
      return rejection(
        'Could not set visible roles on workflow status',
        { agent, args },
        error
      );
    }
  }

  @ValidateArgs(addNextStatusEventsValidationSchema)
  @Authorized([Roles.USER_OFFICER])
  async setStatusChangingEventsOnConnection(
    agent: UserWithRole | null,
    args: SetStatusChangingEventsOnConnectionInput
  ): Promise<StatusChangingEvent[] | Rejection> {
    return this.dataSource
      .setStatusChangingEventsOnConnection(
        args.workflowConnectionId,
        args.statusChangingEvents
      )
      .catch((error) => {
        return rejection(
          'Could not add next status events',
          { agent, args },
          error
        );
      });
  }

  @ValidateArgs(deleteWorkflowStatusValidationSchema)
  @Authorized([Roles.USER_OFFICER])
  async deleteWorkflowStatus(
    agent: UserWithRole | null,
    args: DeleteWorkflowStatusInput
  ): Promise<boolean | Rejection> {
    try {
      await this.dataSource.deleteWorkflowStatus(args.workflowStatusId);

      return true;
    } catch (error) {
      return rejection(
        'Could not delete workflow status',
        { agent, args },
        error
      );
    }
  }

  @Authorized([Roles.USER_OFFICER])
  async deleteWorkflowConnection(
    agent: UserWithRole | null,
    connectionId: number
  ): Promise<WorkflowConnection | Rejection> {
    try {
      const deletedConnection =
        await this.dataSource.deleteWorkflowConnection(connectionId);

      if (!deletedConnection) {
        return rejection(
          'Workflow connection not found',
          { agent, connectionId },
          new Error('Connection not found')
        );
      }

      return deletedConnection;
    } catch (error) {
      return rejection(
        'Could not delete workflow connection',
        { agent, connectionId },
        error
      );
    }
  }

  @ValidateArgs(
    addStatusActionsToConnectionValidationSchema<
      StatusActionType,
      EmailStatusActionRecipients
    >(
      StatusActionType.EMAIL,
      StatusActionType.RABBITMQ,
      StatusActionType.PROPOSALDOWNLOAD,
      Object.values(StatusActionType),
      EmailStatusActionRecipients.OTHER
    )
  )
  @Authorized([Roles.USER_OFFICER])
  async setStatusActionsOnConnection(
    agent: UserWithRole | null,
    input: SetStatusActionsOnConnectionInput
  ): Promise<ConnectionHasStatusAction[] | null> {
    return this.statusActionsDataSource.setStatusActionsOnConnection(input);
  }
}
