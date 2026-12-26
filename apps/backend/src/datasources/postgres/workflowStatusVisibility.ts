import { Knex } from 'knex';

/**
 * Limits a query to rows whose workflow status is visible to the given role.
 *
 * A workflow status with no rows in `workflow_status_visible_roles` is visible
 * to every role. A workflow status with rows there is visible only to the
 * roles listed.
 *
 * @param workflowStatusColumn fully qualified column holding the workflow status id,
 * for example `proposals.workflow_status_id`
 */
export function whereWorkflowStatusVisibleToRole(
  query: Knex.QueryBuilder,
  workflowStatusColumn: string,
  roleId: number
) {
  query.andWhere((qb) => {
    qb.whereNotExists((sub) => {
      sub
        .select(1)
        .from('workflow_status_visible_roles as wsvr')
        .whereRaw('wsvr.workflow_status_id = ??', [workflowStatusColumn]);
    }).orWhereExists((sub) => {
      sub
        .select(1)
        .from('workflow_status_visible_roles as wsvr')
        .whereRaw('wsvr.workflow_status_id = ??', [workflowStatusColumn])
        .andWhere('wsvr.role_id', roleId);
    });
  });
}

/**
 * Adds an OR branch that matches rows whose workflow status explicitly lists
 * the given role. Used to let a picked role see every proposal in a status,
 * on top of the role's normal access rules.
 */
export function orWhereWorkflowStatusGrantsRole(
  query: Knex.QueryBuilder,
  workflowStatusColumn: string,
  roleId: number
) {
  query.orWhereExists((sub) => {
    sub
      .select(1)
      .from('workflow_status_visible_roles as wsvr')
      .whereRaw('wsvr.workflow_status_id = ??', [workflowStatusColumn])
      .andWhere('wsvr.role_id', roleId);
  });
}
