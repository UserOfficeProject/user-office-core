import {
  CreateProposalMutationVariables,
  UpdateProposalMutationVariables,
  AdministrationProposalMutationVariables,
  ChangeProposalsStatusMutation,
  UpdateProposalMutation,
  GetProposalsQuery,
  GetProposalQuery,
  AdministrationProposalMutation,
  CreateProposalMutation,
  ChangeProposalsStatusMutationVariables,
  SubmitProposalMutationVariables,
  SubmitProposalMutation,
  SubmitExperimentSafetyMutationVariables,
  SubmitExperimentSafetyMutation,
  createExperimentSafetyMutationVariables,
  createExperimentSafetyMutation,
  CloneProposalsMutationVariables,
  CloneProposalsMutation,
  GetProposalsQueryVariables,
  GetAllExperimentsQueryVariables,
  GetAllExperimentsQuery,
} from '@user-office-software-libs/shared-types';

declare global {
  namespace Cypress {
    interface Chainable {
      /**
       * Creates new proposal with title and abstract passed. If nothing is passed it generates title and abstract on its own. You need to be logged in as a user.
       *
       * @returns {typeof createProposal}
       * @memberof Chainable
       * @example
       *    cy.createProposal(createProposalInput: CreateProposalMutationVariables)
       */
      createProposal: (
        createProposalInput: CreateProposalMutationVariables
      ) => Cypress.Chainable<CreateProposalMutation>;

      /**
       * Updates proposal
       *
       * @returns {typeof updateProposal}
       * @memberof Chainable
       * @example
       *    cy.updateProposal(updateProposalInput: UpdateProposalMutationVariables)
       */
      updateProposal: (
        updateProposalInput: UpdateProposalMutationVariables
      ) => Cypress.Chainable<UpdateProposalMutation>;

      /**
       * Gets proposals
       *
       * @returns {typeof getProposals}
       * @memberof Chainable
       * @example
       *    cy.getProposals(getProposalsInput: GetProposalsQueryVariables)
       */
      getProposals: (
        getProposalsInput: GetProposalsQueryVariables
      ) => Cypress.Chainable<GetProposalsQuery>;

      /**
       * Polls the proposal until it reaches the given status, because workflow transitions run after the triggering mutation returns.
       *
       * @returns {typeof waitForProposalStatus}
       * @memberof Chainable
       * @example
       *    cy.waitForProposalStatus(proposalPk, 'FAP_REVIEW')
       */
      waitForProposalStatus: (
        proposalPk: number,
        statusId: string,
        timeout?: number
      ) => Cypress.Chainable<GetProposalQuery['proposal']>;

      /**
       * Submit proposal
       *
       * @returns {typeof submitProposal}
       * @memberof Chainable
       * @example
       *    cy.submitProposal(submitProposalInput: SubmitProposalMutationVariables)
       */
      submitProposal: (
        submitProposalInput: SubmitProposalMutationVariables
      ) => Cypress.Chainable<SubmitProposalMutation>;

      /**
       * Clone proposals
       *
       * @returns {typeof cloneProposals}
       * @memberof Chainable
       * @example
       *    cy.cloneProposals(cloneProposalsInput: CloneProposalsMutationVariables)
       */
      cloneProposals: (
        cloneProposalsInput: CloneProposalsMutationVariables
      ) => Cypress.Chainable<CloneProposalsMutation>;

      /**
       * Change of the proposal status by name with status name passed as second parameter.
       * If no proposalTitle is passed it selects all proposals.
       *
       * @returns {typeof changeProposalStatus}
       * @memberof Chainable
       * @example
       *    cy.changeProposalStatus(changeProposalStatusInput: ChangeProposalsStatusInput)
       */
      changeProposalsStatus: (
        changeProposalStatusInput: ChangeProposalsStatusMutationVariables
      ) => Cypress.Chainable<ChangeProposalsStatusMutation>;

      /**
       * Get all experiments, optionally filtered/searched.
       *
       * @returns {typeof getExperiments}
       * @memberof Chainable
       * @example
       *    cy.getExperiments({ searchText: '123' })
       */
      getExperiments: (
        getExperimentsInput?: GetAllExperimentsQueryVariables
      ) => Cypress.Chainable<GetAllExperimentsQuery>;

      /**
       * Allocates time for the proposal and optionally submits
       * management decision
       *
       * @returns {typeof updateProposalManagementDecision}
       * @memberof Chainable
       * @example
       *        cy.updateProposalManagementDecision(administrationProposalInput: AdministrationProposalMutationVariables);
       */
      updateProposalManagementDecision: (
        administrationProposalInput: AdministrationProposalMutationVariables
      ) => Cypress.Chainable<AdministrationProposalMutation>;

      /**
       * Update proposal ESI.
       *
       * @returns {typeof updateEsi}
       * @memberof Chainable
       * @example
       *        cy.updateEsi(updateEsiInput: SubmitExperimentSafetyMutationVariables);
       */
      submitExperimentSafety: (
        submitExperimentSafetyInput: SubmitExperimentSafetyMutationVariables
      ) => Cypress.Chainable<SubmitExperimentSafetyMutation>;

      /**
       * Create proposal ESI.
       *
       * @returns {typeof createEsi}
       * @memberof Chainable
       * @example
       *        cy.createEsi(createEsiInput: createExperimentSafetyMutationVariables);
       */
      createExperimentSafety: (
        createExperimentSafetyInput: createExperimentSafetyMutationVariables
      ) => Cypress.Chainable<createExperimentSafetyMutation>;
    }
  }
}

export {};
