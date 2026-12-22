import {
  ObjectType,
  Field,
  Int,
  Resolver,
  FieldResolver,
  Root,
  Ctx,
} from 'type-graphql';

import { Status } from './Status';
import { ResolverContext } from '../../context';
import { WorkflowStatus as WorkflowStatusOrigin } from '../../models/WorkflowStatus';
import { WorkflowStatusVisibleRole as WorkflowStatusVisibleRoleOrigin } from '../../models/WorkflowStatusVisibleRole';

@ObjectType()
export class WorkflowStatus implements Partial<WorkflowStatusOrigin> {
  @Field(() => Int)
  public workflowStatusId: number;

  @Field(() => Int)
  public workflowId: number;

  @Field(() => String)
  public statusId: string;

  @Field(() => Int)
  public posX: number;

  @Field(() => Int)
  public posY: number;
}

@Resolver(() => WorkflowStatus)
export class WorkflowStatusResolver {
  @FieldResolver(() => Status)
  async status(
    @Root() workflowStatus: WorkflowStatus,
    @Ctx() context: ResolverContext
  ): Promise<Status | null> {
    return context.queries.status.getStatus(
      context.user,
      workflowStatus.statusId
    );
  }

  @FieldResolver(() => [Int], {
    description:
      'Roles that can see every proposal in this workflow status. Empty means the normal access rules apply.',
  })
  async visibleRoleIds(
    @Root() workflowStatus: WorkflowStatus,
    @Ctx() context: ResolverContext
  ): Promise<number[]> {
    return context.queries.workflow.getWorkflowStatusVisibleRoleIds(
      context.user,
      workflowStatus.workflowStatusId
    );
  }

  @FieldResolver(() => [WorkflowStatusVisibleRole], {
    description:
      'Roles picked on this workflow status, with the questionnaire template each one answers.',
  })
  async visibleRoles(
    @Root() workflowStatus: WorkflowStatus,
    @Ctx() context: ResolverContext
  ): Promise<WorkflowStatusVisibleRole[]> {
    return context.queries.workflow.getWorkflowStatusVisibleRoles(
      context.user,
      workflowStatus.workflowStatusId
    );
  }
}

@ObjectType()
export class WorkflowStatusVisibleRole
  implements Partial<WorkflowStatusVisibleRoleOrigin>
{
  @Field(() => Int)
  public workflowStatusId: number;

  @Field(() => Int)
  public roleId: number;

  @Field(() => Int, { nullable: true })
  public templateId: number | null;

  @Field(() => [Int], {
    description:
      'Other roles that can read the submitted answers to the status questionnaire of this role. User officers can always read them.',
  })
  public answerReaderRoleIds: number[];

  @Field(() => String, {
    nullable: true,
    description:
      'Name of the review this role does in the status, e.g. "Bio review".',
  })
  public questionnaireName: string | null;
}
