import {
  Arg,
  Ctx,
  Field,
  InputType,
  Int,
  Mutation,
  Resolver,
} from 'type-graphql';

import { ResolverContext } from '../../../context';
import { WorkflowStatus } from '../../types/WorkflowStatus';

@InputType()
export class SetWorkflowStatusVisibleRolesInput {
  @Field(() => Int)
  public workflowStatusId: number;

  @Field(() => [Int], {
    description:
      'Roles that can see every proposal in this workflow status (the User role still only sees its own). Other roles cannot see them. An empty list means the normal access rules apply.',
  })
  public roleIds: number[];
}

@Resolver()
export class SetWorkflowStatusVisibleRolesMutation {
  @Mutation(() => WorkflowStatus)
  async setWorkflowStatusVisibleRoles(
    @Ctx() context: ResolverContext,
    @Arg('setWorkflowStatusVisibleRolesInput')
    setWorkflowStatusVisibleRolesInput: SetWorkflowStatusVisibleRolesInput
  ) {
    return context.mutations.workflow.setWorkflowStatusVisibleRoles(
      context.user,
      setWorkflowStatusVisibleRolesInput
    );
  }
}
