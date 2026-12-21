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
}
