import { faker } from '@faker-js/faker';
import {
  Event,
  FeatureId,
  SettingsId,
  TechnicalReviewStatus,
  TemplateGroupId,
  UserRole,
  WorkflowType,
} from '@user-office-software-libs/shared-types';
import { DateTime } from 'luxon';

import featureFlags from '../support/featureFlags';
import initialDBData from '../support/initialDBData';
import settings from '../support/settings';
import { updatedCall } from '../support/utils';

const statuses = initialDBData.proposalStatuses;

context('Settings tests', () => {
  beforeEach(() => {
    cy.resetDB();
    cy.getAndStoreFeaturesEnabled();
  });

  describe('Proposal statuses tests', () => {
    const name = faker.lorem.words(2);
    const description = faker.lorem.words(5);
    const id = name.toUpperCase().replace(/\s/g, '_');

    it('User should not be able to see Settings page', () => {
      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');

      cy.get('[data-cy="profile-page-btn"]').should('exist');

      cy.get('[data-cy="user-menu-items"]').as('userMenuItems');

      cy.get('@userMenuItems').should('not.contain', 'Settings');
    });

    it('User Officer should be able to create Proposal status', () => {
      cy.login('officer');
      cy.visit('/');

      cy.contains('Settings').click();
      cy.contains('Proposal statuses').click();
      cy.finishedLoading();
      cy.contains('Create').click();
      cy.get('#id').type(id);
      cy.get('#name').type(name);
      cy.get('#description').type(description);
      cy.get('[data-cy="submit"]').click();

      cy.notification({ variant: 'success', text: 'created successfully' });

      cy.get('[data-cy="proposal-statuses-table"]').as('proposalStatusesTable');

      cy.get('[data-cy="proposal-statuses-table"]').as(
        'proposalStatusesTableNew'
      );

      cy.get('@proposalStatusesTableNew')
        .find('[placeholder="Search"]')
        .type(id);

      cy.get('@proposalStatusesTableNew')
        .find('tr[level="0"]')
        .last()
        .as('proposalStatusesTableLastRow');

      cy.get('@proposalStatusesTableLastRow').invoke('text').as('lastRowText');

      cy.get('@lastRowText').should('contain', id);
      cy.get('@lastRowText').should('contain', name);
      cy.get('@lastRowText').should('contain', description);
    });

    it('User Officer should be able to update Proposal status', () => {
      const newName = faker.lorem.words(2);
      const newDescription = faker.lorem.words(5);

      cy.login('officer');
      cy.visit('/');

      cy.contains('Settings').click();
      cy.contains('Proposal statuses').click();

      cy.contains('DRAFT').parent().find('[aria-label="Edit"]').click();

      cy.get('#id').should('be.disabled');

      cy.get('#name').clear();
      cy.get('#name').type(newName);
      cy.get('#description').type(newDescription);
      cy.get('[data-cy="submit"]').click();

      cy.notification({ variant: 'success', text: 'updated successfully' });

      cy.get('[data-cy="proposal-statuses-table"]').as('proposalStatusesTable');
      cy.get('@proposalStatusesTable')
        .should('contain.text', newName)
        .should('contain.text', newDescription);
    });

    it('User Officer should be able to delete Proposal status', () => {
      cy.createStatus({
        id,
        name,
        description,
        entityType: WorkflowType.PROPOSAL,
      });
      cy.login('officer');
      cy.visit('/');

      cy.contains('Settings').click();
      cy.contains('Proposal statuses').click();

      cy.finishedLoading();

      cy.get('[data-cy="proposal-statuses-table"]').as('proposalStatusesTable');
      cy.get('@proposalStatusesTable')
        .find('[placeholder="Search"]')
        .type(name);

      cy.contains(name).parent().find('[aria-label="Delete"]').click();

      cy.get('[data-cy="confirm-ok"]').click();

      cy.notification({ variant: 'success', text: 'deleted successfully' });

      cy.get('@proposalStatusesTable').should('not.contain.text', name);
    });
  });

  describe('Proposal workflows tests', () => {
    const workflowName = faker.lorem.words(2);
    const workflowDescription = faker.lorem.words(5);
    const proposalTitle = faker.lorem.words(2);
    const proposalAbstract = faker.lorem.words(5);
    const proposal2Title = faker.lorem.words(2);
    const proposal2Abstract = faker.lorem.words(5);
    const updatedWorkflowName = faker.lorem.words(2);
    const updatedWorkflowDescription = faker.lorem.words(5);
    const instrument1 = {
      name: faker.lorem.words(2),
      shortCode: faker.string.alphanumeric(15),
      description: faker.lorem.words(5),
      managerUserId: initialDBData.users.user1.id,
    };
    let createdWorkflowId: number;
    let createdDraftWorkflowStatusId: number;
    let createdEsiTemplateId: number;
    let createdInstrumentId: number;

    const createInstrumentAndAssignItToCall = () => {
      cy.createInstrument(instrument1).then((result) => {
        if (result.createInstrument) {
          createdInstrumentId = result.createInstrument.id;

          cy.assignInstrumentToCall({
            callId: initialDBData.call.id,
            instrumentFapIds: [{ instrumentId: createdInstrumentId }],
          });
        }
      });
    };

    const addWorkflowWithChangingEvents = () => {
      // Add FEASIBILITY_REVIEW
      cy.addStatusToWorkflow({
        statusId: statuses.feasibilityReview.id,
        workflowId: createdWorkflowId,
        prevId: createdDraftWorkflowStatusId,
      })
        .then((result) => {
          const connection = result.createWorkflowConnection;

          return cy
            .setStatusChangingEventsOnConnection({
              workflowConnectionId: connection.id,
              statusChangingEvents: [Event.PROPOSAL_SUBMITTED],
            })
            .then(() => result.addStatusToWorkflow.workflowStatusId);
        })
        .then((feasibilityReviewWorkflowStatusId) => {
          // Add FAP_SELECTION
          return cy.addStatusToWorkflow({
            statusId: statuses.fapSelection.id,
            workflowId: createdWorkflowId,
            posX: 0,
            posY: 200,
            prevId: feasibilityReviewWorkflowStatusId,
          });
        })
        .then((result) => {
          const connection = result.createWorkflowConnection;

          return cy
            .setStatusChangingEventsOnConnection({
              workflowConnectionId: connection.id,
              statusChangingEvents: [
                Event.PROPOSAL_FEASIBILITY_REVIEW_FEASIBLE,
                Event.PROPOSAL_INSTRUMENTS_SELECTED,
              ],
            })
            .then(() => result.addStatusToWorkflow.workflowStatusId);
        })
        .then((fapSelectionWorkflowStatusId) => {
          // Add FAP_REVIEW
          return cy.addStatusToWorkflow({
            statusId: statuses.fapReview.id,
            workflowId: createdWorkflowId,
            posX: 0,
            posY: 300,
            prevId: fapSelectionWorkflowStatusId,
          });
        })
        .then((result) => {
          const connection = result.createWorkflowConnection;

          return cy
            .setStatusChangingEventsOnConnection({
              workflowConnectionId: connection.id,
              statusChangingEvents: [Event.PROPOSAL_FAPS_SELECTED],
            })
            .then(() => result.addStatusToWorkflow.workflowStatusId);
        })
        .then((fapReviewWorkflowStatusId) => {
          // Add FAP_MEETING
          return cy.addStatusToWorkflow({
            statusId: statuses.fapMeeting.id,
            workflowId: createdWorkflowId,
            posX: 0,
            posY: 400,
            prevId: fapReviewWorkflowStatusId,
          });
        })
        .then((result) => {
          const connection = result.createWorkflowConnection;
          cy.setStatusChangingEventsOnConnection({
            workflowConnectionId: connection.id,
            statusChangingEvents: [Event.PROPOSAL_ALL_FAP_REVIEWS_SUBMITTED],
          });
        });
    };

    const addWorkflowWithBranchesAndChangingEvents = () => {
      // Add FEASIBILITY_REVIEW from DRAFT
      cy.addStatusToWorkflow({
        statusId: statuses.feasibilityReview.id,
        workflowId: createdWorkflowId,
        posX: 0,
        posY: 100,
        prevId: createdDraftWorkflowStatusId,
      }).then((result) => {
        const createdFeasibilityReviewWorkflowStatus =
          result.addStatusToWorkflow;
        const connection = result.createWorkflowConnection;

        cy.setStatusChangingEventsOnConnection({
          workflowConnectionId: connection.id,
          statusChangingEvents: [Event.PROPOSAL_SUBMITTED],
        });

        // Add FAP_SELECTION from FEASIBILITY_REVIEW
        cy.addStatusToWorkflow({
          statusId: statuses.fapSelection.id,
          workflowId: createdWorkflowId,
          posX: -100,
          posY: 200,
          prevId: createdFeasibilityReviewWorkflowStatus.workflowStatusId,
        }).then((result) => {
          cy.setStatusChangingEventsOnConnection({
            workflowConnectionId: result.createWorkflowConnection.id,
            statusChangingEvents: [Event.PROPOSAL_FEASIBILITY_REVIEW_FEASIBLE],
          });
        });

        // Add NOT_FEASIBLE from FEASIBILITY_REVIEW
        cy.addStatusToWorkflow({
          statusId: statuses.notFeasible.id,
          workflowId: createdWorkflowId,
          posX: 100,
          posY: 200,
          prevId: createdFeasibilityReviewWorkflowStatus.workflowStatusId,
        }).then((result) => {
          cy.setStatusChangingEventsOnConnection({
            workflowConnectionId: result.createWorkflowConnection.id,
            statusChangingEvents: [
              Event.PROPOSAL_FEASIBILITY_REVIEW_UNFEASIBLE,
            ],
          });
        });
      });
    };

    beforeEach(() => {
      // NOTE: Cypress scrolls automatically to the status position and dragging element is problematic when the droppable area is out of the view. For now this solution to extend the height of the view is the fastest
      cy.viewport(1920, 2000);
      cy.createWorkflow({
        name: workflowName,
        description: workflowDescription,
        entityType: WorkflowType.PROPOSAL,
      }).then((result) => {
        const workflow = result.createWorkflow;
        if (workflow) {
          createdWorkflowId = workflow.id;
          createdDraftWorkflowStatusId = workflow.statuses[0].workflowStatusId;

          cy.createTemplate({
            name: 'default esi template',
            groupId: TemplateGroupId.PROPOSAL_ESI,
          }).then((result) => {
            if (result.createTemplate) {
              createdEsiTemplateId = result.createTemplate.templateId;

              cy.updateCall({
                id: initialDBData.call.id,
                ...updatedCall,
                proposalWorkflowId: workflow.id,
                esiTemplateId: createdEsiTemplateId,
                faps: [initialDBData.fap.id],
              });
            }
          });
        }
      });
      cy.getAndStoreAppSettings();
    });

    it('User should be able to edit a submitted proposal in EDITABLE_SUBMITTED status', () => {
      const proposalTitle = faker.lorem.words(3);
      const editedProposalTitle = faker.lorem.words(3);
      cy.addStatusToWorkflow({
        statusId: statuses.editableSubmitted.id,
        workflowId: createdWorkflowId,
        posX: 0,
        posY: 200,
        prevId: createdDraftWorkflowStatusId,
      }).then((result) => {
        cy.setStatusChangingEventsOnConnection({
          workflowConnectionId: result.createWorkflowConnection.id,
          statusChangingEvents: [Event.PROPOSAL_SUBMITTED],
        });
      });
      cy.createProposal({ callId: initialDBData.call.id }).then((result) => {
        if (result.createProposal) {
          cy.updateProposal({
            proposalPk: result.createProposal.primaryKey,
            title: proposalTitle,
            abstract: proposalTitle,
            proposerId: initialDBData.users.user1.id,
          });
        }
      });

      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');

      cy.contains(proposalTitle)
        .parent()
        .find('[aria-label="Edit proposal"]')
        .click();

      cy.contains('Save and continue').click();

      cy.contains('Submit').click();

      cy.on('window:confirm', (str) => {
        expect(str).to.equal(
          'Submit proposal? The proposal can be edited after submission.'
        );

        return true;
      });

      cy.contains('OK').click();

      cy.contains('Submitted');

      cy.contains('Dashboard').click();

      cy.finishedLoading();

      cy.get('[data-cy=proposal-table]')
        .contains(proposalTitle)
        .parent()
        .contains('submitted');

      cy.get('[data-cy="proposal-table"] .MuiTable-root tbody tr')
        .first()
        .then((element) => expect(element.text()).to.contain('submitted'));

      cy.get('[data-cy="proposal-table"] .MuiTable-root tbody tr')
        .first()
        .find('[aria-label="Edit proposal"]')
        .click();

      cy.get('[name="proposal_basis.title"]').clear().type(editedProposalTitle);

      cy.contains('Save and continue').click();

      cy.contains('Submitted');

      cy.contains('Dashboard').click();

      cy.contains(editedProposalTitle);
    });

    it('User should be able to edit a submitted proposal in EDITABLE_SUBMITTED_INTERNAL status', function () {
      if (featureFlags.getEnabledFeatures().get(FeatureId.OAUTH)) {
        this.skip();
      }
      const proposalTitle = faker.lorem.words(3);
      const currentDayStart = DateTime.now().startOf('day');
      const editedProposalTitle = faker.lorem.words(3);
      cy.addStatusToWorkflow({
        statusId: statuses.editableSubmittedInternal.id,
        workflowId: createdWorkflowId,
        posX: 0,
        posY: 200,
        prevId: createdDraftWorkflowStatusId,
      }).then((result) => {
        cy.setStatusChangingEventsOnConnection({
          workflowConnectionId: result.createWorkflowConnection.id,
          statusChangingEvents: [Event.PROPOSAL_SUBMITTED],
        });
      });
      cy.createProposal({ callId: initialDBData.call.id }).then((result) => {
        if (result.createProposal) {
          cy.updateProposal({
            proposalPk: result.createProposal.primaryKey,
            title: proposalTitle,
            abstract: proposalTitle,
            proposerId: initialDBData.users.user1.id,
          });
        }
      });

      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');

      cy.contains(proposalTitle)
        .parent()
        .find('[aria-label="Edit proposal"]')
        .click();

      cy.contains('Save and continue').click();

      cy.contains('Submit').click();

      cy.on('window:confirm', (str) => {
        expect(str).to.equal(
          'Submit proposal? The proposal can be edited after submission.'
        );

        return true;
      });

      cy.contains('OK').click();

      cy.contains('Submitted');

      cy.updateCall({
        id: initialDBData.call.id,
        ...updatedCall,
        startCall: currentDayStart.plus({ days: -10 }),
        endCall: currentDayStart.plus({ days: -3 }),
        endCallInternal: currentDayStart.plus({ days: 365 }),
        proposalWorkflowId: createdWorkflowId,
      });

      cy.contains('Dashboard').click();

      cy.finishedLoading();

      cy.get('[data-cy=proposal-table]')
        .contains(proposalTitle)
        .parent()
        .contains('submitted');

      cy.get('[data-cy="proposal-table"] .MuiTable-root tbody tr')
        .first()
        .then((element) => expect(element.text()).to.contain('submitted'));

      cy.get('[data-cy="proposal-table"] .MuiTable-root tbody tr')
        .first()
        .find('[aria-label="Edit proposal"]')
        .click();

      cy.get('[name="proposal_basis.title"]').clear().type(editedProposalTitle);

      cy.contains('Save and continue').click();

      cy.contains('Submitted');

      cy.contains('Dashboard').click();

      cy.contains(editedProposalTitle);
    });

    it('External user should not be able to edit but view a submitted proposal in EDITABLE_SUBMITTED_INTERNAL status', function () {
      if (featureFlags.getEnabledFeatures().get(FeatureId.OAUTH)) {
        this.skip();
      }
      const proposalTitle = faker.lorem.words(3);
      const currentDayStart = DateTime.now().startOf('day');
      cy.addStatusToWorkflow({
        statusId: statuses.editableSubmittedInternal.id,
        workflowId: createdWorkflowId,
        posX: 0,
        posY: 200,
        prevId: createdDraftWorkflowStatusId,
      }).then((result) => {
        cy.setStatusChangingEventsOnConnection({
          workflowConnectionId: result.createWorkflowConnection.id,
          statusChangingEvents: [Event.PROPOSAL_SUBMITTED],
        });
      });
      cy.createProposal({ callId: initialDBData.call.id }).then((result) => {
        if (result.createProposal) {
          cy.updateProposal({
            proposalPk: result.createProposal.primaryKey,
            title: proposalTitle,
            abstract: proposalTitle,
            proposerId: initialDBData.users.placeholderUser.id,
          });
        }
      });

      cy.login('placeholderUser', initialDBData.roles.user);
      cy.visit('/');

      cy.contains(proposalTitle)
        .parent()
        .find('[aria-label="Edit proposal"]')
        .click();

      cy.contains('Save and continue').click();

      cy.contains('Submit').click();

      cy.on('window:confirm', (str) => {
        expect(str).to.equal(
          'Submit proposal? The proposal can be edited after submission.'
        );

        return true;
      });

      cy.contains('OK').click();

      cy.contains('Submitted');

      cy.updateCall({
        id: initialDBData.call.id,
        ...updatedCall,
        startCall: currentDayStart.plus({ days: -10 }),
        endCall: currentDayStart.plus({ days: -3 }),
        endCallInternal: currentDayStart.plus({ days: 365 }),
        proposalWorkflowId: createdWorkflowId,
      });

      cy.contains('Dashboard').click();

      cy.finishedLoading();

      cy.get('[data-cy=proposal-table]')
        .contains(proposalTitle)
        .parent()
        .contains('submitted');

      cy.get('[data-cy="proposal-table"] .MuiTable-root tbody tr')
        .first()
        .then((element) => expect(element.text()).to.contain('submitted'));

      cy.get('[data-cy="proposal-table"] .MuiTable-root tbody tr')
        .first()
        .find('[aria-label="Edit proposal"]')
        .should('not.exist');

      cy.get('[aria-label="View proposal"]').should('exist');
    });

    it('Proposals submitted during internal call open must have the correct status', function () {
      if (featureFlags.getEnabledFeatures().get(FeatureId.OAUTH)) {
        this.skip();
      }
      const internalProposalTitle = faker.lorem.words(3);
      const currentDayStart = DateTime.now().startOf('day');
      cy.addStatusToWorkflow({
        statusId: statuses.editableSubmitted.id,
        workflowId: createdWorkflowId,
        prevId: createdDraftWorkflowStatusId,
      }).then(
        ({
          createWorkflowConnection: connectionFromDraft,
          addStatusToWorkflow: editableSubmittedWorkflowStatus,
        }) => {
          cy.setStatusChangingEventsOnConnection({
            workflowConnectionId: connectionFromDraft.id,
            statusChangingEvents: [Event.PROPOSAL_SUBMITTED],
          });

          cy.addStatusToWorkflow({
            statusId: statuses.editableSubmittedInternal.id,
            workflowId: createdWorkflowId,
            prevId: editableSubmittedWorkflowStatus.workflowStatusId,
          }).then(
            ({ createWorkflowConnection: connectionFromSubmittedInternal }) => {
              cy.setStatusChangingEventsOnConnection({
                workflowConnectionId: connectionFromSubmittedInternal.id,
                statusChangingEvents: [Event.CALL_ENDED],
              });
              cy.setStatusChangingEventsOnConnection({
                workflowConnectionId: connectionFromSubmittedInternal.id,
                statusChangingEvents: [Event.PROPOSAL_SUBMITTED_INTERNAL],
              });
            }
          );
        }
      );

      cy.createProposal({ callId: initialDBData.call.id }).then((result) => {
        if (result.createProposal) {
          cy.updateProposal({
            proposalPk: result.createProposal.primaryKey,
            title: internalProposalTitle,
            abstract: internalProposalTitle,
            proposerId: initialDBData.users.user1.id,
          });
        }
      });

      cy.login('user1', initialDBData.roles.user);

      cy.visit('/');

      cy.updateCall({
        id: initialDBData.call.id,
        ...updatedCall,
        startCall: currentDayStart.plus({ days: -10 }),
        endCall: currentDayStart.plus({ days: -3 }),
        endCallInternal: currentDayStart.plus({ days: 365 }),
        proposalWorkflowId: createdWorkflowId,
        callEnded: true,
      });

      cy.contains(internalProposalTitle)
        .parent()
        .find('[aria-label="Edit proposal"]')
        .click();

      cy.contains('Save and continue').click();

      cy.contains('Submit').click();

      cy.on('window:confirm', (str) => {
        expect(str).to.equal(
          'Submit proposal? The proposal can be edited after submission.'
        );

        return true;
      });

      cy.contains('OK').click();

      cy.contains('Submitted');

      cy.contains('Dashboard').click();

      cy.logout();

      cy.login('officer');

      cy.visit('/');

      cy.finishedLoading();

      cy.contains(internalProposalTitle)
        .parent()
        .should('contain.text', statuses.editableSubmittedInternal.name);
    });

    it('User Officer should be able to create proposal workflow and it should contain default DRAFT status', () => {
      cy.login('officer');
      cy.visit('/ProposalWorkflows');

      cy.contains('Create').click();

      cy.get('#name').type(workflowName);
      cy.get('#description').type(workflowDescription);
      cy.get('[data-cy="submit"]').click();

      cy.notification({ variant: 'success', text: 'created successfully' });

      cy.finishedLoading();

      cy.get('[data-cy^="workflow_status_DRAFT"]').should(
        'contain.text',
        'DRAFT'
      );

      cy.get('[data-cy="remove-workflow-status-button"]').should('not.exist');
    });

    it('User Officer should be able to update proposal workflow', () => {
      cy.login('officer');
      cy.visit('/');

      cy.contains('Settings').click();
      cy.contains('Proposal workflows').click();

      cy.get('[aria-label="Edit"]').last().click();

      cy.get('[data-cy="Edit-button"]').click();
      cy.get('#name').clear().type(updatedWorkflowName);
      cy.get('#description').clear().type(updatedWorkflowDescription);
      cy.get('[data-cy="submit"]').click();

      cy.notification({ variant: 'success', text: 'updated successfully' });

      cy.get('[data-cy="workflow-metadata-container"]')
        .should('contain.text', updatedWorkflowName)
        .should('contain.text', updatedWorkflowDescription);
    });

    it('User Officer should be able to clone proposal workflow', () => {
      cy.addStatusToWorkflow({
        statusId: statuses.feasibilityReview.id,
        workflowId: createdWorkflowId,
        prevId: createdDraftWorkflowStatusId,
      }).then((result) => {
        cy.setStatusChangingEventsOnConnection({
          workflowConnectionId: result.createWorkflowConnection.id,
          statusChangingEvents: [Event.PROPOSAL_SUBMITTED],
        });
      });

      cy.login('officer');
      cy.visit('/');

      cy.contains('Settings').click();
      cy.contains('Proposal workflows').click();

      cy.contains(workflowName).parent().find('[aria-label="Clone"]').click();

      cy.contains('Yes').click();

      cy.contains(`Copy of ${workflowName}`)
        .parent()
        .find('[aria-label="Edit"]')
        .click();

      cy.finishedLoading();

      cy.get('[data-cy="workflow-metadata-container"]')
        .should('contain.text', `Copy of ${workflowName}`)
        .should('contain.text', workflowDescription);

      cy.get('[data-cy^="workflow_status_DRAFT"]').should(
        'contain.text',
        'DRAFT'
      );

      cy.get('[data-cy^="workflow_status_FEASIBILITY_REVIEW"]').should(
        'contain.text',
        'FEASIBILITY_REVIEW'
      );

      cy.get("[aria-label='Edge from DRAFT to FEASIBILITY_REVIEW']").should(
        'exist'
      );
    });

    it('User Officer should be able to add more statuses in proposal workflow', () => {
      cy.login('officer');
      cy.visit('/');

      cy.contains('Settings').click();
      cy.contains('Proposal workflows').click();

      cy.contains(workflowName).parent().find('[aria-label="Edit"]').click();

      cy.finishedLoading();

      cy.dragStatusIntoWorkflow(statuses.feasibilityReview, {
        clientX: 0,
        clientY: 100,
      });

      cy.get('[data-cy="workflow_status_FEASIBILITY_REVIEW"]').should(
        'contain.text',
        'FEASIBILITY_REVIEW'
      );

      cy.notification({
        variant: 'success',
        text: 'Workflow status added successfully',
      });

      cy.get('[data-cy^="status_FEASIBILITY_REVIEW"]').should('exist');
    });

    it('User Officer should be able to select events that are triggering change to proposal workflow status', () => {
      cy.addStatusToWorkflow({
        statusId: statuses.feasibilityReview.id,
        workflowId: createdWorkflowId,
        posX: 0,
        posY: 150,
        prevId: createdDraftWorkflowStatusId,
      });
      cy.login('officer');
      cy.visit('/');

      cy.contains('Settings').click();
      cy.contains('Proposal workflows').click();

      cy.contains(workflowName).parent().find('[aria-label="Edit"]').click();

      cy.get("[aria-label='Edge from DRAFT to FEASIBILITY_REVIEW']")
        .should('exist')
        .click({ force: true });

      cy.get('[data-cy="status-events-and-actions-modal"]').should('exist');

      cy.contains(Event.PROPOSAL_SUBMITTED).click();

      cy.get('[data-cy="submit"]').click();

      cy.notification({
        variant: 'success',
        text: 'Status changing events set successfully!',
      });

      cy.closeModal();

      cy.get("[aria-label='Edge from DRAFT to FEASIBILITY_REVIEW']")
        .should('exist')
        .click({ force: true });

      cy.get('[data-cy="status-events-and-actions-modal"]').should('exist');

      cy.contains(Event.PROPOSAL_FEASIBILITY_REVIEW_FEASIBLE).click();

      cy.get('[data-cy="submit"]').click();

      cy.notification({
        variant: 'success',
        text: 'Status changing events set successfully!',
      });

      cy.get(
        '[data-cy="edge-label-events-list-DRAFT-FEASIBILITY_REVIEW"]'
      ).contains(`${Event.PROPOSAL_SUBMITTED}`);
      cy.get(
        '[data-cy="edge-label-events-list-DRAFT-FEASIBILITY_REVIEW"]'
      ).contains(`${Event.PROPOSAL_FEASIBILITY_REVIEW_FEASIBLE}`);
    });

    it('User Officer should be able to filter the events that are triggering change to proposal workflow status', () => {
      cy.addStatusToWorkflow({
        statusId: statuses.feasibilityReview.id,
        workflowId: createdWorkflowId,
        posX: 0,
        posY: 150,
        prevId: createdDraftWorkflowStatusId,
      });
      cy.login('officer');
      cy.visit('/');

      cy.contains('Settings').click();
      cy.contains('Proposal workflows').click();

      cy.contains(workflowName).parent().find('[aria-label="Edit"]').click();

      cy.get("[aria-label='Edge from DRAFT to FEASIBILITY_REVIEW']")
        .should('exist')
        .click({ force: true });

      cy.get('[data-cy="status-events-and-actions-modal"]').should('exist');

      cy.get(`#${Event.PROPOSAL_SUBMITTED}`).check();

      cy.viewport(1280, 720);
      cy.get('[data-cy="status-events-and-actions-modal"]')
        .find('.MuiDialogContent-root')
        .should(($content) => {
          expect($content[0].scrollHeight).to.be.at.most(
            $content[0].clientHeight
          );
        });
      cy.viewport(1920, 2000);

      cy.get('[data-cy="status-changing-events-filter"]').type('SUBMITTED');
      cy.get(`#${Event.PROPOSAL_SUBMITTED}`).should('exist');
      cy.get(`#${Event.CALL_ENDED}`).should('not.exist');

      cy.get('[data-cy="status-changing-events-filter"]')
        .clear()
        .type(Event.PROPOSAL_SUBMITTED_INTERNAL);
      cy.get('[data-cy="status-changing-events-list"]').should(($list) => {
        expect($list[0].scrollHeight).to.equal($list[0].clientHeight);
      });

      cy.get('[data-cy="status-changing-events-filter"]')
        .clear()
        .type('end date');
      cy.get(`#${Event.CALL_ENDED}`).should('exist');
      cy.get(`#${Event.PROPOSAL_SUBMITTED}`).should('not.exist');

      cy.get('[data-cy="status-changing-events-filter"]').clear().type('zzzz');
      cy.get('[data-cy="status-changing-events-no-match"]').should(
        'contain.text',
        'No events match'
      );
      cy.get('[data-cy="status-changing-event"]').should('not.exist');

      cy.get('[data-cy="status-changing-events-filter"]').clear();
      cy.get(`#${Event.PROPOSAL_SUBMITTED}`).should('be.checked');
      cy.get(`#${Event.CALL_ENDED}`).should('not.be.checked');

      cy.get('[data-cy="status-changing-events-filter"]').type('call');
      cy.get(`#${Event.PROPOSAL_SUBMITTED}`).should('not.exist');
      cy.get(`#${Event.CALL_ENDED}`).check();

      cy.get('[data-cy="submit"]').click();

      cy.notification({
        variant: 'success',
        text: 'Status changing events set successfully!',
      });

      cy.closeModal();

      cy.get(
        '[data-cy="edge-label-events-list-DRAFT-FEASIBILITY_REVIEW"]'
      ).contains(Event.PROPOSAL_SUBMITTED);
      cy.get(
        '[data-cy="edge-label-events-list-DRAFT-FEASIBILITY_REVIEW"]'
      ).contains(Event.CALL_ENDED);

      cy.get("[aria-label='Edge from DRAFT to FEASIBILITY_REVIEW']").click({
        force: true,
      });

      cy.get('[data-cy="status-changing-events-filter"]').should(
        'have.value',
        ''
      );
      cy.get(`#${Event.PROPOSAL_SUBMITTED}`).should('be.checked');
      cy.get(`#${Event.CALL_ENDED}`).should('be.checked');
    });

    it('Proposal should follow the selected workflow', function () {
      if (!featureFlags.getEnabledFeatures().get(FeatureId.TECHNICAL_REVIEW)) {
        this.skip();
      }
      const internalComment = faker.lorem.words(2);
      const publicComment = faker.lorem.words(2);
      createInstrumentAndAssignItToCall();
      addWorkflowWithChangingEvents();
      cy.createProposal({ callId: initialDBData.call.id }).then((result) => {
        const proposal = result.createProposal;
        if (proposal) {
          cy.updateProposal({
            proposalPk: proposal.primaryKey,
            title: proposalTitle,
            abstract: proposalAbstract,
            proposerId: initialDBData.users.user1.id,
          });
        }
      });

      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');

      cy.finishedLoading();

      cy.get('[data-cy="proposal-table"]')
        .contains(proposalTitle)
        .parent()
        .contains('draft');

      cy.get('[data-cy="proposal-table"] .MuiTable-root tbody tr')
        .first()
        .find('[aria-label="Edit proposal"]')
        .click();

      cy.contains('Save and continue').click();

      cy.contains('Submit').click();

      cy.contains('OK').click();

      cy.contains('Dashboard').click();

      cy.finishedLoading();

      cy.get('[data-cy="proposal-table"] .MuiTable-root tbody tr')
        .first()
        .then((element) => expect(element.text()).to.contain('submitted'));

      cy.logout();
      cy.login('officer');
      cy.visit('/');

      cy.get('.MuiTable-root tbody tr').should('exist');

      cy.finishedLoading();

      cy.get('.MuiTable-root tbody tr').contains(proposalTitle);

      cy.get('.MuiTable-root tbody tr')
        .first()
        .then((element) =>
          expect(element.text()).to.contain(statuses.feasibilityReview.name)
        );

      cy.contains(proposalTitle)
        .closest('tr')
        .find('[type="checkbox"]')
        .check();

      cy.get('[data-cy="assign-remove-instrument"]').click();

      cy.get('[data-cy="proposals-instrument-assignment"]')
        .contains('Loading...')
        .should('not.exist');

      cy.get('#selectedInstrumentIds-input').first().click();

      cy.get('[data-cy="instrument-selection-options"] li')
        .contains(instrument1.name)
        .click();

      cy.get('[data-cy="submit-assign-remove-instrument"]').click();

      cy.get('[data-cy="proposals-instrument-assignment"]').should('not.exist');

      cy.get('[data-cy="view-proposal"]').first().click();
      cy.get('[role="dialog"]').contains('Technical review').click();

      cy.get('[data-cy="timeAllocation"] input').clear().type('20');

      cy.get('[data-cy="technical-review-status"]').click();
      cy.get('[data-cy="technical-review-status-options"]')
        .contains('Feasible')
        .click();

      cy.setTinyMceContent('comment', internalComment);
      cy.setTinyMceContent('publicComment', publicComment);

      cy.getTinyMceContent('comment').then((content) =>
        expect(content).to.have.string(internalComment)
      );

      cy.getTinyMceContent('publicComment').then((content) =>
        expect(content).to.have.string(publicComment)
      );

      cy.get('[data-cy="save-and-continue-button"]').focus().click();
      cy.get('[data-cy="is-review-submitted"]').click();
      cy.get('[data-cy="save-button"]').focus().click();

      cy.notification({
        variant: 'success',
        text: 'Updated',
      });

      cy.closeModal();

      cy.contains('Proposals').click();

      cy.contains('FAP_SELECTION');
    });

    it('Proposal status should update immediately after assigning it to a Fap', () => {
      addWorkflowWithChangingEvents();
      createInstrumentAndAssignItToCall();
      cy.createProposal({ callId: initialDBData.call.id }).then((result) => {
        const proposal = result.createProposal;
        if (proposal) {
          cy.updateProposal({
            proposalPk: proposal.primaryKey,
            title: proposalTitle,
            abstract: proposalAbstract,
            proposerId: initialDBData.users.user1.id,
          });

          cy.submitProposal({ proposalPk: proposal.primaryKey });
          cy.assignProposalsToInstruments({
            instrumentIds: [createdInstrumentId],
            proposalPks: [proposal.primaryKey],
          });
          cy.addProposalTechnicalReview({
            proposalPk: proposal.primaryKey,
            status: TechnicalReviewStatus.FEASIBLE,
            timeAllocation: 1,
            submitted: true,
            reviewerId: 0,
            instrumentId: createdInstrumentId,
            questionaryId: initialDBData.technicalReview.questionaryId,
          });
        }
      });
      cy.login('officer');
      cy.visit('/');

      cy.finishedLoading();

      cy.get('[type="checkbox"]').first().check();

      cy.get("[aria-label='Assign proposals to FAP']").first().click();

      cy.get('[data-cy="fap-selection"] input').should(
        'not.have.class',
        'Mui-disabled'
      );

      cy.get('[data-cy="fap-selection"]').click();

      cy.get('[data-cy="fap-selection-options"] li').first().click();

      cy.get('[data-cy="submit"]').click();

      cy.finishedLoading();

      cy.notification({
        variant: 'success',
        text: 'Proposal/s assigned to the selected FAP successfully',
      });

      cy.should('not.contain', 'FAP_SELECTION');
      cy.contains('FAP_REVIEW');
    });

    it('Proposal status should update immediately after all Fap reviews submitted', function () {
      if (!featureFlags.getEnabledFeatures().get(FeatureId.FAP_REVIEW)) {
        this.skip();
      }
      addWorkflowWithChangingEvents();
      createInstrumentAndAssignItToCall();
      cy.createProposal({ callId: initialDBData.call.id }).then((result) => {
        const proposal = result.createProposal;
        if (proposal) {
          cy.updateProposal({
            proposalPk: proposal.primaryKey,
            title: proposalTitle,
            abstract: proposalAbstract,
            proposerId: initialDBData.users.user1.id,
          });

          cy.submitProposal({ proposalPk: proposal.primaryKey });
          cy.waitForProposalStatus(
            proposal.primaryKey,
            statuses.feasibilityReview.id
          );
          cy.assignProposalsToInstruments({
            instrumentIds: [createdInstrumentId],
            proposalPks: [proposal.primaryKey],
          });
          cy.addProposalTechnicalReview({
            proposalPk: proposal.primaryKey,
            status: TechnicalReviewStatus.FEASIBLE,
            timeAllocation: 1,
            submitted: true,
            reviewerId: 0,
            instrumentId: initialDBData.instrument1.id,
            questionaryId: initialDBData.technicalReview.questionaryId,
          });
          cy.waitForProposalStatus(
            proposal.primaryKey,
            statuses.fapSelection.id
          );

          cy.assignProposalsToFaps({
            proposalPks: [proposal.primaryKey],
            fapInstruments: [
              {
                instrumentId: initialDBData.instrument1.id,
                fapId: initialDBData.fap.id,
              },
            ],
          });
          if (
            featureFlags.getEnabledFeatures().get(FeatureId.USER_MANAGEMENT)
          ) {
            cy.updateUserRoles({
              id: initialDBData.users.user2.id,
              roles: [initialDBData.roles.fapReviewer],
            });
          }
          cy.assignChairOrSecretary({
            assignChairOrSecretaryToFapInput: {
              fapId: 1,
              userId: initialDBData.users.user2.id,
              roleId: UserRole.FAP_CHAIR,
            },
          });
          cy.assignReviewersToFap({
            fapId: 1,
            memberIds: [initialDBData.users.reviewer.id],
          });
          cy.assignFapReviewersToProposals({
            assignments: {
              memberId: initialDBData.users.reviewer.id,
              proposalPk: proposal.primaryKey,
            },
            fapId: 1,
          });
          cy.waitForProposalStatus(proposal.primaryKey, statuses.fapReview.id);
        }
      });
      cy.login('officer');
      cy.visit('/Faps');

      cy.finishedLoading();

      cy.get("[aria-label='Edit']").first().click();

      cy.contains('Proposals and Assignments').click();

      cy.finishedLoading();

      cy.get('[role="dialog"]').should('not.exist');
      cy.get('[aria-label="Detail panel visibility toggle"]').first().click();
      cy.contains('Nilsson')
        .parent()
        .find('[data-cy="grade-proposal-icon"]')
        .click();

      cy.setTinyMceContent('comment', faker.lorem.words(3));
      cy.get(`#comment_ifr`).first().focus().click();

      cy.get('[data-cy="grade-proposal"]').click();
      cy.get('[data-cy="grade-proposal-options"] [role="option"]')
        .first()
        .click();

      cy.get('[data-cy="save-and-continue-button"]').focus().click();
      cy.get('[data-cy="is-grade-submitted"]').click();
      cy.get('[type="submit"]').contains('Save').click();

      cy.notification({ variant: 'success', text: 'Updated' });

      cy.closeModal();

      cy.get('[role="dialog"]').should('not.exist');
      cy.contains('FAP Meeting');
    });

    it('User Officer should be able to filter proposals based on statuses', () => {
      addWorkflowWithChangingEvents();
      createInstrumentAndAssignItToCall();
      cy.createProposal({ callId: initialDBData.call.id });
      cy.createProposal({ callId: initialDBData.call.id }).then((result) => {
        const proposal = result.createProposal;
        if (proposal) {
          cy.updateProposal({
            proposalPk: proposal.primaryKey,
            title: proposalTitle,
            abstract: proposalAbstract,
            proposerId: initialDBData.users.user1.id,
          });

          cy.submitProposal({ proposalPk: proposal.primaryKey });
          cy.waitForProposalStatus(
            proposal.primaryKey,
            statuses.feasibilityReview.id
          );
          cy.assignProposalsToInstruments({
            instrumentIds: [createdInstrumentId],
            proposalPks: [proposal.primaryKey],
          });
          cy.addProposalTechnicalReview({
            proposalPk: proposal.primaryKey,
            status: TechnicalReviewStatus.FEASIBLE,
            timeAllocation: 1,
            submitted: true,
            reviewerId: 0,
            instrumentId: initialDBData.instrument1.id,
            questionaryId: initialDBData.technicalReview.questionaryId,
          });
          cy.waitForProposalStatus(
            proposal.primaryKey,
            statuses.fapSelection.id
          );

          cy.assignProposalsToFaps({
            proposalPks: [proposal.primaryKey],
            fapInstruments: [
              {
                instrumentId: initialDBData.instrument1.id,
                fapId: initialDBData.fap.id,
              },
            ],
          });
          cy.waitForProposalStatus(proposal.primaryKey, statuses.fapReview.id);
        }
      });
      cy.login('officer');
      cy.visit('/');

      cy.finishedLoading();

      cy.get('.MuiTable-root tbody').contains(proposalTitle);

      cy.get('.MuiTable-root tbody')
        .first()
        .should('contain.text', statuses.draft.name);

      cy.contains('.MuiTable-root tbody tr', proposalTitle).should(
        'contain.text',
        statuses.fapReview.name
      );

      cy.get('[data-cy="status-filter"]').click();
      cy.get('[role="listbox"] [data-value="FAP_REVIEW"]').click();

      cy.finishedLoading();

      cy.get('.MuiTable-root tbody').contains(proposalTitle);

      cy.get('.MuiTable-root tbody tr')
        .first()
        .then((element) =>
          expect(element.text()).to.contain(statuses.fapReview.name)
        );

      cy.get('[data-cy="status-filter"]').click();
      cy.get('[role="listbox"] [data-value="DRAFT"]').click();

      cy.finishedLoading();

      cy.get('.MuiTable-root tbody tr').contains(updatedCall.shortCode);

      cy.get('.MuiTable-root tbody tr')
        .first()
        .then((element) =>
          expect(element.text()).to.contain(statuses.draft.name)
        );
    });

    it('User Officer should be able to remove statuses from proposal workflow using trash icon', () => {
      addWorkflowWithChangingEvents();
      cy.login('officer');
      cy.visit('');

      cy.contains('Settings').click();
      cy.contains('Proposal workflows').click();

      cy.contains(workflowName).parent().find('[aria-label="Edit"]').click();

      cy.get('[data-cy="remove-workflow-status-button"]').first().click();

      cy.get('[role="dialog"]').get('[data-cy="confirm-ok"]').click();

      cy.notification({
        variant: 'success',
        text: 'Workflow status removed successfully',
      });

      cy.get('[data-cy^="workflow_status_FEASIBILITY_REVIEW"]').should(
        'not.exist'
      );
    });

    it.skip('User Officer should be able to create proposal workflow with branches', () => {
      // Skipping due to flakiness, enable once CI performance is improved
      cy.login('officer');
      cy.visit(`/ProposalWorkflowEditor/${createdWorkflowId}`);

      cy.dragStatusIntoWorkflow(statuses.feasibilityReview, {
        clientX: 600,
        clientY: 400,
      });
      cy.finishedLoading();
      cy.notification({
        variant: 'success',
        text: 'Workflow status added successfully',
      });
      cy.get('[data-cy="workflow_status_FEASIBILITY_REVIEW"]').should(
        'contain.text',
        'FEASIBILITY_REVIEW'
      );

      cy.dragStatusIntoWorkflow(statuses.fapSelection, {
        clientX: 300,
        clientY: 800,
      });
      cy.finishedLoading();
      cy.notification({
        variant: 'success',
        text: 'Workflow status added successfully',
      });
      cy.get('[data-cy="workflow_status_FAP_SELECTION"]').should(
        'contain.text',
        'FAP_SELECTION'
      );

      cy.dragStatusIntoWorkflow(statuses.notFeasible, {
        clientX: 900,
        clientY: 800,
      });
      cy.finishedLoading();
      cy.notification({
        variant: 'success',
        text: 'Workflow status added successfully',
      });
      cy.get('[data-cy="workflow_status_NOT_FEASIBLE"]').should(
        'contain.text',
        'NOT_FEASIBLE'
      );

      cy.finishedLoading();

      cy.get('[title="fit view"]').click();

      cy.connectReactFlowNodes(
        statuses.feasibilityReview,
        statuses.fapSelection,
        {
          force: true,
        }
      );
      cy.finishedLoading();
      cy.get(
        `[aria-label="Edge from FEASIBILITY_REVIEW to FAP_SELECTION"]`
      ).should('exist');

      cy.connectReactFlowNodes(
        statuses.feasibilityReview,
        statuses.notFeasible,
        {
          force: true,
        }
      );
      cy.finishedLoading();
      cy.get(
        `[aria-label="Edge from FEASIBILITY_REVIEW to NOT_FEASIBLE"]`
      ).should('exist');

      cy.connectReactFlowNodes(statuses.draft, statuses.feasibilityReview, {
        force: true,
      });
      cy.finishedLoading();
      cy.get('[aria-label="Edge from DRAFT to FEASIBILITY_REVIEW"]').should(
        'exist'
      );
    });

    it('Proposal should follow workflow with branches', function () {
      if (!featureFlags.getEnabledFeatures().get(FeatureId.TECHNICAL_REVIEW)) {
        this.skip();
      }
      const firstProposalTitle = faker.lorem.words(2);
      const firstProposalAbstract = faker.lorem.words(5);
      const secondProposalTitle = faker.lorem.words(2);
      const secondProposalAbstract = faker.lorem.words(5);
      const internalComment = faker.lorem.words(2);
      const publicComment = faker.lorem.words(2);

      addWorkflowWithBranchesAndChangingEvents();

      createInstrumentAndAssignItToCall();
      cy.createProposal({ callId: initialDBData.call.id }).then((result) => {
        const proposal = result.createProposal;
        if (proposal) {
          cy.updateProposal({
            proposalPk: proposal.primaryKey,
            title: firstProposalTitle,
            abstract: firstProposalAbstract,
            proposerId: initialDBData.users.user1.id,
          });
          cy.submitProposal({ proposalPk: proposal.primaryKey });
          cy.assignProposalsToInstruments({
            instrumentIds: [createdInstrumentId],
            proposalPks: [proposal.primaryKey],
          });
        }
      });
      cy.createProposal({ callId: initialDBData.call.id }).then((result) => {
        const proposal = result.createProposal;
        if (proposal) {
          cy.updateProposal({
            proposalPk: proposal.primaryKey,
            title: secondProposalTitle,
            abstract: secondProposalAbstract,
            proposerId: initialDBData.users.user1.id,
          });
          cy.submitProposal({ proposalPk: proposal.primaryKey });
          cy.assignProposalsToInstruments({
            instrumentIds: [createdInstrumentId],
            proposalPks: [proposal.primaryKey],
          });
        }
      });

      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');

      cy.contains(firstProposalTitle).parent().contains('submitted');
      cy.contains(secondProposalTitle).parent().contains('submitted');

      cy.logout();
      cy.login('officer');
      cy.visit('/');

      cy.finishedLoading();

      cy.get('.MuiTable-root tbody tr')
        .contains(firstProposalTitle)
        .parent()
        .contains('FEASIBILITY_REVIEW');
      cy.get('.MuiTable-root tbody tr')
        .contains(secondProposalTitle)
        .parent()
        .contains('FEASIBILITY_REVIEW');

      cy.contains(firstProposalTitle)
        .parent()
        .find('[data-cy="view-proposal"]')
        .click();
      cy.get('[role="dialog"]').contains('Technical review').click();

      cy.get('[data-cy="timeAllocation"] input').clear().type('20');

      cy.get('[data-cy="technical-review-status"]').click();
      cy.get('[data-cy="technical-review-status-options"]')
        .contains('Feasible')
        .click();

      cy.setTinyMceContent('comment', internalComment);
      cy.setTinyMceContent('publicComment', publicComment);

      cy.get('[data-cy="save-and-continue-button"]').focus().click();
      cy.get('[data-cy="is-review-submitted"]').click();
      cy.get('[data-cy="save-button"]').focus().click();

      cy.notification({
        variant: 'success',
        text: 'Updated',
      });

      cy.closeModal();

      cy.contains('Proposals').click();

      cy.contains(secondProposalTitle)
        .parent()
        .find('[data-cy="view-proposal"]')
        .click();
      cy.get('[role="dialog"]').contains('Technical review').click();

      cy.get('[data-cy="timeAllocation"] input').clear().type('0');

      cy.get('[data-cy="technical-review-status"]').click();
      cy.get('[data-cy="technical-review-status-options"]')
        .contains('Unfeasible')
        .click();

      cy.get('[data-cy="save-and-continue-button"]').focus().click();
      cy.get('[data-cy="is-review-submitted"]').click();
      cy.get('[data-cy="save-button"]').focus().click();

      cy.notification({
        variant: 'success',
        text: 'Updated',
      });

      cy.closeModal();

      cy.contains(firstProposalTitle).parent().contains('FAP_SELECTION');
      cy.contains(secondProposalTitle).parent().contains('NOT_FEASIBLE');
    });

    it('Feasibility Reviews should only be assigned if the Workflow contains a Feasibility Review Status', function () {
      if (
        settings
          .getEnabledSettings()
          .get(SettingsId.TECH_REVIEW_OPTIONAL_WORKFLOW_STATUS) !==
        'FEASIBILITY'
      ) {
        this.skip();
      }
      createInstrumentAndAssignItToCall();

      cy.createProposal({ callId: initialDBData.call.id }).then((result) => {
        if (result.createProposal) {
          cy.updateProposal({
            proposalPk: result.createProposal.primaryKey,
            title: proposalTitle,
            abstract: proposalAbstract,
            proposerId: initialDBData.users.user1.id,
          });
          cy.assignProposalsToInstruments({
            instrumentIds: [createdInstrumentId],
            proposalPks: [result.createProposal.primaryKey],
          });
        }
      });

      cy.addStatusToWorkflow({
        statusId: statuses.feasibilityReview.id,
        workflowId: createdWorkflowId,
        prevId: createdDraftWorkflowStatusId,
        posX: 0,
        posY: 200,
      }).then((result) => {
        cy.setStatusChangingEventsOnConnection({
          workflowConnectionId: result.createWorkflowConnection.id,
          statusChangingEvents: [Event.PROPOSAL_SUBMITTED],
        });
      });

      cy.createProposal({ callId: initialDBData.call.id }).then((result) => {
        if (result.createProposal) {
          cy.updateProposal({
            proposalPk: result.createProposal.primaryKey,
            title: proposal2Title,
            abstract: proposal2Abstract,
            proposerId: initialDBData.users.user1.id,
          });
          cy.assignProposalsToInstruments({
            instrumentIds: [createdInstrumentId],
            proposalPks: [result.createProposal.primaryKey],
          });
        }
      });
      cy.login('officer');
      cy.visit('/');

      cy.contains(proposalTitle)
        .parent()
        .find('[data-cy="view-proposal"]')
        .click();

      cy.get('[role="dialog"]').as('dialog');
      cy.finishedLoading();
      cy.get('@dialog').contains('Technical review').click();

      cy.contains('No technical reviews found for the selected proposal');

      cy.visit('/');

      cy.contains(proposal2Title)
        .parent()
        .find('[data-cy="view-proposal"]')
        .click();

      cy.get('[role="dialog"]').as('dialog');
      cy.finishedLoading();
      cy.get('@dialog').contains('Technical review').click();

      cy.contains(
        'No technical reviews found for the selected proposal'
      ).should('not.exist');
    });

    describe('Feasibility outcome events', () => {
      let feasibilityReviewWorkflowStatusId: number;
      let fapReviewForFeasibleWorkflowStatusId: number;
      let fapReviewForPartiallyFeasibleWorkflowStatusId: number;
      let notFeasibleWorkflowStatusId: number;
      let instrumentIds: number[];

      const addFeasibilityOutcomeBranch = (
        statusId: string,
        posX: number,
        statusChangingEvent: Event
      ) =>
        cy
          .addStatusToWorkflow({
            statusId,
            workflowId: createdWorkflowId,
            posX,
            posY: 200,
            prevId: feasibilityReviewWorkflowStatusId,
          })
          .then((result) =>
            cy
              .setStatusChangingEventsOnConnection({
                workflowConnectionId: result.createWorkflowConnection.id,
                statusChangingEvents: [statusChangingEvent],
              })
              .then(() => result.addStatusToWorkflow.workflowStatusId)
          );

      const createInstrumentOnCall = () =>
        cy
          .createInstrument({
            name: faker.lorem.words(2),
            shortCode: faker.string.alphanumeric(15),
            description: faker.lorem.words(5),
            managerUserId: initialDBData.users.user1.id,
          })
          .then((result) => result.createInstrument.id);

      const submitProposalWithTechnicalReviews = (
        statuses: TechnicalReviewStatus[]
      ) =>
        cy.createProposal({ callId: initialDBData.call.id }).then((result) => {
          const proposalPk = result.createProposal.primaryKey;

          cy.updateProposal({
            proposalPk,
            title: faker.lorem.words(3),
            abstract: faker.lorem.words(5),
            proposerId: initialDBData.users.user1.id,
          });
          cy.submitProposal({ proposalPk });
          cy.waitForProposalStatus(proposalPk, 'FEASIBILITY_REVIEW');
          cy.assignProposalsToInstruments({
            instrumentIds: instrumentIds.slice(0, statuses.length),
            proposalPks: [proposalPk],
          });

          statuses.forEach((status, index) => {
            cy.addProposalTechnicalReview({
              proposalPk,
              status,
              timeAllocation: 1,
              submitted: true,
              reviewerId: 0,
              instrumentId: instrumentIds[index],
              questionaryId: initialDBData.technicalReview.questionaryId,
            });
          });

          return cy.wrap(proposalPk);
        });

      const expectProposalInWorkflowStatus = (
        proposalPk: number,
        statusId: string,
        workflowStatusId: number
      ) =>
        cy
          .waitForProposalStatus(proposalPk, statusId)
          .its('workflowStatusId')
          .should('eq', workflowStatusId);

      beforeEach(() => {
        cy.addStatusToWorkflow({
          statusId: statuses.feasibilityReview.id,
          workflowId: createdWorkflowId,
          posX: 0,
          posY: 100,
          prevId: createdDraftWorkflowStatusId,
        }).then((result) => {
          feasibilityReviewWorkflowStatusId =
            result.addStatusToWorkflow.workflowStatusId;

          cy.setStatusChangingEventsOnConnection({
            workflowConnectionId: result.createWorkflowConnection.id,
            statusChangingEvents: [Event.PROPOSAL_SUBMITTED],
          });

          addFeasibilityOutcomeBranch(
            statuses.fapReview.id,
            -200,
            Event.PROPOSAL_FEASIBILITY_OUTCOME_FEASIBLE
          ).then((id) => (fapReviewForFeasibleWorkflowStatusId = id));
          addFeasibilityOutcomeBranch(
            statuses.fapReview.id,
            0,
            Event.PROPOSAL_FEASIBILITY_OUTCOME_PARTIALLY_FEASIBLE
          ).then((id) => (fapReviewForPartiallyFeasibleWorkflowStatusId = id));
          addFeasibilityOutcomeBranch(
            statuses.notFeasible.id,
            200,
            Event.PROPOSAL_FEASIBILITY_OUTCOME_UNFEASIBLE
          ).then((id) => (notFeasibleWorkflowStatusId = id));
        });

        createInstrumentOnCall().then((firstInstrumentId) => {
          createInstrumentOnCall().then((secondInstrumentId) => {
            instrumentIds = [firstInstrumentId, secondInstrumentId];

            cy.assignInstrumentToCall({
              callId: initialDBData.call.id,
              instrumentFapIds: instrumentIds.map((instrumentId) => ({
                instrumentId,
              })),
            });
          });
        });
      });

      it('moves the proposal to FAP_REVIEW when all technical reviews are feasible', () => {
        submitProposalWithTechnicalReviews([
          TechnicalReviewStatus.FEASIBLE,
          TechnicalReviewStatus.FEASIBLE,
        ]).then((proposalPk) =>
          expectProposalInWorkflowStatus(
            proposalPk,
            statuses.fapReview.id,
            fapReviewForFeasibleWorkflowStatusId
          )
        );
      });

      it('moves the proposal to NOT_FEASIBLE when all technical reviews are unfeasible', () => {
        submitProposalWithTechnicalReviews([
          TechnicalReviewStatus.UNFEASIBLE,
          TechnicalReviewStatus.UNFEASIBLE,
        ]).then((proposalPk) =>
          expectProposalInWorkflowStatus(
            proposalPk,
            statuses.notFeasible.id,
            notFeasibleWorkflowStatusId
          )
        );
      });

      it('moves the proposal through the partially feasible branch for mixed technical reviews', () => {
        submitProposalWithTechnicalReviews([
          TechnicalReviewStatus.FEASIBLE,
          TechnicalReviewStatus.UNFEASIBLE,
        ]).then((proposalPk) =>
          expectProposalInWorkflowStatus(
            proposalPk,
            statuses.fapReview.id,
            fapReviewForPartiallyFeasibleWorkflowStatusId
          )
        );
      });

      it('moves the proposal through the partially feasible branch for a partially feasible technical review', () => {
        submitProposalWithTechnicalReviews([
          TechnicalReviewStatus.PARTIALLY_FEASIBLE,
        ]).then((proposalPk) =>
          expectProposalInWorkflowStatus(
            proposalPk,
            statuses.fapReview.id,
            fapReviewForPartiallyFeasibleWorkflowStatusId
          )
        );
      });
    });
  });

  describe('Experiment workflow tests', () => {
    const workflowName = faker.lorem.words(2);
    const workflowDescription = faker.lorem.words(5);
    const updatedWorkflowName = faker.lorem.words(2);
    const updatedWorkflowDescription = faker.lorem.words(5);
    let createdWorkflowId: number;

    beforeEach(function () {
      if (
        !featureFlags
          .getEnabledFeatures()
          .get(FeatureId.EXPERIMENT_SAFETY_REVIEW)
      ) {
        this.skip();
      }

      // NOTE: Cypress scrolls automatically to the status position and dragging element is problematic when the droppable area is out of the view. For now this solution to extend the height of the view is the fastest
      cy.viewport(1920, 2000);
      cy.createWorkflow({
        name: workflowName,
        description: workflowDescription,
        entityType: WorkflowType.EXPERIMENT,
      }).then((result) => {
        const workflow = result.createWorkflow;
        if (workflow) {
          createdWorkflowId = workflow.id;
        }
      });
      cy.getAndStoreAppSettings();
    });

    it('User Officer should be able to create Experiment Workflow and it should contain default AWAITING_ESF status', function () {
      cy.login('officer');
      cy.visit('/ExperimentWorkflows');

      cy.contains('Create').click();

      cy.get('#name').type(workflowName);
      cy.get('#description').type(workflowDescription);
      cy.get('[data-cy="submit"]').click();

      cy.notification({ variant: 'success', text: 'created successfully' });
      cy.finishedLoading();

      cy.get('[data-cy^="workflow_status_AWAITING_ESF"]').should('exist');

      cy.get('[data-cy="remove-workflow-status-button"]').should('not.exist');
    });

    it('User Officer should be able to update Experiment workflow', function () {
      cy.login('officer');
      cy.visit('/');

      cy.contains('Settings').click();
      cy.contains('Experiment workflows').click();

      cy.get('[aria-label="Edit"]').last().click();

      cy.get('[data-cy="Edit-button"]').click();
      cy.get('#name').clear().type(updatedWorkflowName);
      cy.get('#description').clear().type(updatedWorkflowDescription);
      cy.get('[data-cy="submit"]').click();

      cy.notification({ variant: 'success', text: 'updated successfully' });

      cy.get('[data-cy="workflow-metadata-container"]')
        .should('contain.text', updatedWorkflowName)
        .should('contain.text', updatedWorkflowDescription);
    });

    it('User Officer should be able to add more statuses of the same type in experiment workflow', function () {
      cy.login('officer');
      cy.visit('/');

      cy.contains('Settings').click();
      cy.contains('Experiment workflows').click();

      cy.contains(workflowName).parent().find('[aria-label="Edit"]').click();

      cy.finishedLoading();

      cy.dragStatusIntoWorkflow(statuses.esfIsReview, {
        clientX: 300,
        clientY: 300,
      });
      cy.notification({
        variant: 'success',
        text: 'Workflow status added successfully',
      });
      cy.get('[data-cy^="workflow_status_ESF_IS_REVIEW"]').should(
        'contain.text',
        'ESF IS REVIEW'
      );

      cy.get('[data-cy^="status_ESF_IS_REVIEW"]').should('exist');
    });

    it('User Officer should be able to select events that are triggering change to ESF workflow status', () => {
      cy.login('officer');
      cy.visit('/');

      cy.contains('Settings').click();
      cy.contains('Experiment workflows').click();

      cy.contains(workflowName).parent().find('[aria-label="Edit"]').click();

      cy.finishedLoading();

      cy.dragStatusIntoWorkflow(statuses.esfIsReview, {
        clientX: 300,
        clientY: 400,
      });

      cy.get('[data-cy^="workflow_status_ESF_IS_REVIEW"]').should('exist');

      cy.notification({
        variant: 'success',
        text: 'Workflow status added successfully',
      });

      cy.connectReactFlowNodes(statuses.awaitingEsf, statuses.esfIsReview, {
        force: true,
      });

      cy.reload();

      cy.get(`[aria-label="Edge from AWAITING_ESF to ESF_IS_REVIEW"]`).click({
        force: true,
      });

      cy.get('[data-cy="status-events-and-actions-modal"]').should('exist');
      cy.contains(Event.EXPERIMENT_ESF_SUBMITTED).click();

      cy.get('[data-cy="submit"]').click();
      cy.notification({
        variant: 'success',
        text: 'Status changing events set successfully!',
      });

      cy.closeModal();

      cy.get('[data-cy="edge-label-events-list-AWAITING_ESF-ESF_IS_REVIEW"]')
        .contains(Event.EXPERIMENT_ESF_SUBMITTED)
        .should('exist');

      cy.get(`[aria-label="Edge from AWAITING_ESF to ESF_IS_REVIEW"]`).click({
        force: true,
      });

      cy.get('[data-cy="status-events-and-actions-modal"]').should('exist');
      cy.contains(Event.EXPERIMENT_ESF_APPROVED_BY_IS).click();

      cy.get('[data-cy="submit"]').click();
      cy.notification({
        variant: 'success',
        text: 'Status changing events set successfully!',
      });

      cy.get(
        '[data-cy="edge-label-events-list-AWAITING_ESF-ESF_IS_REVIEW"]'
      ).should(
        'have.text',
        'EXPERIMENT_ESF_SUBMITTEDEXPERIMENT_ESF_APPROVED_BY_IS'
      );
    });

    it.skip('User Officer should be able to create experiment workflow with branches', () => {
      // Skipping due to flakiness, enable once CI performance is improved
      cy.login('officer');
      cy.visit(`/ExperimentWorkflowEditor/${createdWorkflowId}`);

      cy.dragStatusIntoWorkflow(statuses.esfIsReview, {
        clientX: 600,
        clientY: 400,
      });
      cy.finishedLoading();
      cy.notification({
        variant: 'success',
        text: 'Workflow status added successfully',
      });
      cy.get('[data-cy="workflow_status_ESF_IS_REVIEW"]').should(
        'contain.text',
        statuses.esfIsReview.name
      );

      cy.dragStatusIntoWorkflow(statuses.esfEsrReview, {
        clientX: 300,
        clientY: 800,
      });
      cy.finishedLoading();
      cy.notification({
        variant: 'success',
        text: 'Workflow status added successfully',
      });
      cy.get('[data-cy="workflow_status_ESF_ESR_REVIEW"]').should(
        'contain.text',
        statuses.esfEsrReview.name
      );

      cy.dragStatusIntoWorkflow(statuses.esfRejected, {
        clientX: 900,
        clientY: 800,
      });
      cy.finishedLoading();
      cy.notification({
        variant: 'success',
        text: 'Workflow status added successfully',
      });
      cy.get('[data-cy="workflow_status_ESF_REJECTED"]').should(
        'contain.text',
        statuses.esfRejected.name
      );

      cy.finishedLoading();

      cy.get('[title="fit view"]').click();

      cy.connectReactFlowNodes(statuses.esfIsReview, statuses.esfEsrReview, {
        force: true,
      });
      cy.finishedLoading();
      cy.get(`[aria-label="Edge from ESF_IS_REVIEW to ESF_ESR_REVIEW"]`).should(
        'exist'
      );

      cy.connectReactFlowNodes(statuses.esfIsReview, statuses.esfRejected, {
        force: true,
      });
      cy.finishedLoading();
      cy.get(`[aria-label="Edge from ESF_IS_REVIEW to ESF_REJECTED"]`).should(
        'exist'
      );

      cy.connectReactFlowNodes(statuses.awaitingEsf, statuses.esfIsReview, {
        force: true,
      });
      cy.finishedLoading();
      cy.get(`[aria-label="Edge from AWAITING_ESF to ESF_IS_REVIEW"]`).should(
        'exist'
      );
    });
  });
  describe('API access tokens tests', () => {
    const accessTokenName = faker.lorem.words(2);
    let removedAccessToken: string;

    it('User Officer should be able to create api access token', () => {
      cy.login('officer');
      cy.visit('/');

      cy.contains('Settings').click();
      cy.contains('API access tokens').click();

      cy.get('[data-cy="create-new-entry"]').click();

      cy.finishedLoading();

      cy.get('#accessToken').should('be.empty');

      cy.get('#name').type(accessTokenName);

      cy.contains('ProposalQueries.getAll').click();
      cy.contains('ProposalQueries.getAllView').click();

      cy.get('[data-cy="submit"]').click();

      cy.finishedLoading();

      cy.notification({
        variant: 'success',
        text: 'Api access token created successfully!',
      });

      cy.get('#accessToken').should('contain.value', 'Bearer ');

      cy.get('[aria-label="Copy"]').should('exist');

      cy.get('#accessToken')
        .invoke('val')
        .then((accessToken) => {
          cy.request({
            method: 'POST',
            url: '/graphql',
            body: {
              query:
                'query { proposalsView(filter: {}) { totalCount proposalViews { primaryKey title proposalId }}}',
            },
            auth: {
              bearer: (accessToken as string).split(' ')[1],
            },
          }).then((response) => {
            expect(response.headers['content-type']).to.contain(
              'application/json'
            );
            expect(response.status).to.be.equal(200);
            expect(response.body.data.proposalsView).to.be.deep.equal({
              totalCount: 0,
              proposalViews: [],
            });
          });
        });

      cy.get('[data-cy="submit"]').contains('Update').click();

      cy.notification({
        variant: 'success',
        text: 'Api access token updated successfully!',
      });

      cy.get(
        '[data-cy="api-access-tokens-table"] table tbody [aria-label="Edit"]'
      ).should('have.length', 1);

      cy.contains(accessTokenName).parent().find('[aria-label="Edit"]').click();

      cy.get('[data-cy="close-modal-btn"]').click();

      cy.get('[data-cy="create-new-entry"]').click();
      cy.finishedLoading();

      cy.get('#name').invoke('val').should('be.empty');
    });

    it('User Officer should be able to update api access token', () => {
      cy.createApiAccessToken({
        name: accessTokenName,
        accessPermissions:
          '{"ProposalQueries.getAll":true,"ProposalQueries.getAllView":true}',
      });
      cy.login('officer');
      cy.visit('/');

      cy.contains('Settings').click();
      cy.contains('API access tokens').click();

      cy.contains(accessTokenName).parent().find('[aria-label="Edit"]').click();

      cy.finishedLoading();

      cy.contains('ProposalQueries.getAllView').click();

      cy.get('[data-cy="submit"]').click();

      cy.finishedLoading();

      cy.notification({
        variant: 'success',
        text: 'Api access token updated successfully!',
      });

      cy.get('[aria-label="Copy"]').should('exist');

      cy.get('#accessToken')
        .invoke('val')
        .then((accessToken) => {
          removedAccessToken = accessToken as string;
          cy.request({
            method: 'POST',
            url: '/graphql',
            body: {
              query:
                'query { proposalsView(filter: {}) { totalCount proposalViews { primaryKey title proposalId }}}',
            },
            auth: {
              bearer: removedAccessToken.split(' ')[1],
            },
          }).then((response) => {
            expect(response.headers['content-type']).to.contain(
              'application/json'
            );
            expect(response.status).to.be.equal(200);
            expect(response.body.data.proposalsView).to.be.equal(null);
          });
        });
    });

    it('User Officer should be able to delete api access token', () => {
      cy.createApiAccessToken({
        name: accessTokenName,
        accessPermissions:
          '{"ProposalQueries.getAll":true,"ProposalQueries.getAllView":true}',
      });
      cy.login('officer');
      cy.visit('/');

      cy.contains('Settings').click();
      cy.contains('API access tokens').click();

      cy.contains(accessTokenName)
        .parent()
        .find('[aria-label="Delete"]')
        .click();
      cy.get('[aria-label="Save"]').click();

      cy.notification({
        variant: 'success',
        text: 'Api access token deleted successfully',
      });

      cy.request({
        method: 'POST',
        url: '/graphql',
        body: {
          query:
            'query { proposals(filter: {}) { totalCount proposals { primaryKey title proposalId }}}',
        },
        auth: {
          bearer: removedAccessToken.split(' ')[1],
        },
        failOnStatusCode: false,
      }).then((response) => {
        expect(response.body.errors[0].extensions.code).to.equal(
          'INTERNAL_SERVER_ERROR'
        );
      });
    });

    it('User Officer should be able to select and unselect all permissions for a group', () => {
      cy.login('officer');
      cy.visit('/');

      cy.contains('Settings').click();
      cy.contains('API access tokens').click();

      cy.get('[data-cy="create-new-entry"]').click();

      cy.get('fieldset').first().as('permissionGroup');

      cy.get('@permissionGroup')
        .contains('button', 'Unselect all')
        .should('not.exist');

      // click 'Select all' and verify it switches to 'Unselect all'
      cy.get('@permissionGroup').contains('button', 'Select all').click();
      cy.get('@permissionGroup')
        .contains('button', 'Select all')
        .should('not.exist');
      cy.get('@permissionGroup')
        .contains('button', 'Unselect all')
        .should('exist');

      // verify all checkboxes are checked
      cy.get('@permissionGroup')
        .find('input[type="checkbox"]')
        .should('be.checked');

      // click 'Unselect all' and verify it switches to 'Select all'
      cy.get('@permissionGroup').contains('button', 'Unselect all').click();
      cy.get('@permissionGroup')
        .contains('button', 'Unselect all')
        .should('not.exist');
      cy.get('@permissionGroup')
        .contains('button', 'Select all')
        .should('exist');

      // verify all checkboxes are unchecked
      cy.get('@permissionGroup')
        .find('input[type="checkbox"]')
        .should('not.be.checked');
    });
  });
});
