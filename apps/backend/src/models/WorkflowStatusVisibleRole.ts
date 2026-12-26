/**
 * A role picked on a workflow status. The role can see every proposal in the
 * status, and if a template is set it answers that questionnaire for them.
 * Roles in answerReaderRoleIds can read its submitted answers.
 * questionnaireName is what the review is called, e.g. "Bio review".
 */
export class WorkflowStatusVisibleRole {
  constructor(
    public workflowStatusId: number,
    public roleId: number,
    public templateId: number | null,
    public answerReaderRoleIds: number[] = [],
    public questionnaireName: string | null = null
  ) {}
}
