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
export class WorkflowStatusVisibleRoleInput {
  @Field(() => Int)
  public roleId: number;

  @Field(() => Int, {
    nullable: true,
    description:
      'Status questionnaire template that this role answers for proposals in the status.',
  })
  public templateId?: number | null;

  @Field(() => [Int], {
    nullable: true,
    description:
      'Other roles that can read the submitted answers to the status questionnaire of this role. User officers can always read them.',
  })
  public answerReaderRoleIds?: number[] | null;

  @Field(() => String, {
    nullable: true,
    description:
      'Name of the review this role does in the status, e.g. "Bio review". At most 100 characters.',
  })
  public questionnaireName?: string | null;
}

@InputType()
export class SetWorkflowStatusVisibleRolesInput {
  @Field(() => Int)
  public workflowStatusId: number;

  @Field(() => [WorkflowStatusVisibleRoleInput], {
    description:
      'Roles that can see every proposal in this workflow status (the User role still only sees its own). Other roles cannot see them. An empty list means the normal access rules apply.',
  })
  public roles: WorkflowStatusVisibleRoleInput[];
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
