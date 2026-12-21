/**
 * A role picked on a workflow status. The role can see every proposal in the
 * status, and if a template is set it answers that questionnaire for them.
 */
export class WorkflowStatusVisibleRole {
  constructor(
    public workflowStatusId: number,
    public roleId: number,
    public templateId: number | null
  ) {}
}
