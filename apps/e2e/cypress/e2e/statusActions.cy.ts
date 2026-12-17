import { faker } from '@faker-js/faker';
import {
  AllocationTimeUnits,
  EmailStatusActionRecipients,
  FeatureId,
  FeatureUpdateAction,
  Event as PROPOSAL_EVENTS,
  StatusActionType,
} from '@user-office-software-libs/shared-types';
import { DateTime } from 'luxon';
import 'cypress-wait-until';

import initialDBData from '../support/initialDBData';

const currentDayStart = DateTime.now().startOf('day');

const newCall = {
  shortCode: faker.string.alphanumeric(15),
  startCall: faker.date.past().toISOString(),
  endCall: faker.date.future().toISOString(),
  startReview: currentDayStart,
  endReview: currentDayStart,
  startFapReview: currentDayStart,
  endFapReview: currentDayStart,
  startNotify: currentDayStart,
  endNotify: currentDayStart,
  startCycle: currentDayStart,
  endCycle: currentDayStart,
  templateName: initialDBData.template.name,
  templateId: initialDBData.template.id,
  fapReviewTemplateId: initialDBData.fapReviewTemplate.id,
  technicalReviewTemplateId: initialDBData.technicalReviewTemplate.id,
  allocationTimeUnit: AllocationTimeUnits.DAY,
  cycleComment: faker.lorem.word(10),
};

const instrument = {
  name: `0000. ${faker.lorem.words(2)}`,
  shortCode: faker.string.alphanumeric(15),
  description: faker.lorem.words(5),
  managerUserId: 1,
};

let proposal1Id: string;
let proposal2Id: string;
let testEmailTemplate1Id: string;
let testEmailTemplate2Id: string;
let statusActionsConnectionId: number;

context('Status actions tests', () => {
  beforeEach(function () {
    cy.resetDB();
    cy.getAndStoreFeaturesEnabled();

    cy.createInstrument(instrument).then((result) => {
      if (result.createInstrument) {
        const createdInstrumentId = result.createInstrument.id;
        cy.assignInstrumentToCall({
          callId: initialDBData.call.id,
          instrumentFapIds: [{ instrumentId: createdInstrumentId }],
        });
      }
    });

    cy.createEmailTemplate({
      name: initialDBData.emailTemplates.template1.name,
      description: initialDBData.emailTemplates.template1.description,
      useTemplateFile: initialDBData.emailTemplates.template1.useTemplateFile,
      subject: initialDBData.emailTemplates.template1.subject,
      body: initialDBData.emailTemplates.template1.body,
    }).then((result) => {
      testEmailTemplate1Id = result.createEmailTemplate.id.toString();
    });

    cy.createEmailTemplate({
      name: initialDBData.emailTemplates.template2.name,
      description: initialDBData.emailTemplates.template2.description,
      useTemplateFile: initialDBData.emailTemplates.template2.useTemplateFile,
      subject: initialDBData.emailTemplates.template2.subject,
      body: initialDBData.emailTemplates.template2.body,
    }).then((result) => {
      testEmailTemplate2Id = result.createEmailTemplate.id.toString();
    });

    cy.updateFeature({
      action: FeatureUpdateAction.ENABLE,
      featureIds: [FeatureId.PREGENERATED_PROPOSAL_PDF],
    });
  });

  describe('Status actions workflow tests', () => {
    it('User Officer should be able to add a status action to workflow connection', () => {
      cy.addStatusToWorkflow({
        statusId: initialDBData.proposalStatuses.feasibilityReview.id,
        workflowId: initialDBData.workflows.defaultWorkflow.id,
        prevId:
          initialDBData.workflows.defaultWorkflow.workflowStatuses.draft.id,
        posX: 0,
        posY: 200,
      });
      cy.login('officer');
      cy.visit('/ProposalWorkflowEditor/1');

      cy.finishedLoading();

      cy.get(`[aria-label="Edge from DRAFT to FEASIBILITY_REVIEW"]`)
        .should('exist')
        .click({ force: true });

      cy.get('[data-cy="status-events-and-actions-modal"]').should('exist');
      cy.get('[data-cy="status-events-and-actions-modal"]')
        .contains('Status actions')
        .click();

      cy.finishedLoading();

      cy.get('[data-cy="PROPOSALDOWNLOAD-status-action"] input').click();
      cy.get('[data-cy="EMAIL-status-action"] input').click();
      cy.get('[data-cy="submit"]').contains('Add status actions').click();

      // Testing the form validation here and required fields.
      cy.get('[data-cy="action-recipient-PI"] input').should('be.focused');
      cy.get('[data-cy="action-recipient-PI"] input').then(($el) => {
        const $input = $el as JQuery<HTMLInputElement>;
        expect($input[0].validity.valid).to.be.false;
        expect($input[0].validationMessage).to.include(
          'Please check this box if you want to proceed.'
        );
      });

      cy.get('[data-cy="action-recipient-PI"] input').click();

      cy.get('[data-cy="submit"]').contains('Add status actions').click();

      cy.get('[data-cy="PI-email-template"] input').should('be.focused');
      cy.get('[data-cy="PI-email-template"] input').then(($el) => {
        const $input = $el as JQuery<HTMLInputElement>;
        expect($input[0].validity.valid).to.be.false;
        expect($input[0].validationMessage).to.include(
          'Please fill out this field.'
        );
      });

      cy.get('[data-cy="PI-combine-emails"]').should('not.be.checked');

      cy.get('[data-cy="PI-email-template"] input').click();
      cy.get('.MuiAutocomplete-listbox li').first().click();

      cy.get('[data-cy="submit"]').contains('Add status actions').click();

      cy.notification({ variant: 'success', text: 'success' });

      cy.closeModal();

      cy.get(
        `[data-cy="edge-label-actions-list-DRAFT-FEASIBILITY_REVIEW"]`
      ).contains('Email action');
      cy.get(
        `[data-cy="edge-label-actions-list-DRAFT-FEASIBILITY_REVIEW"]`
      ).contains('Proposal download action');
    });

    it('User Officer should be able to update a status action added to the workflow connection', () => {
      const statusActionConfig = {
        recipientsWithEmailTemplate: [
          {
            recipient: {
              name: EmailStatusActionRecipients.PI,
              description: '',
            },
            emailTemplate: {
              id: testEmailTemplate1Id,
              name: initialDBData.emailTemplates.template1.name,
            },
            combineEmails: true,
          },
        ],
      };

      cy.addStatusToWorkflow({
        statusId: initialDBData.proposalStatuses.feasibilityReview.id,
        workflowId: initialDBData.workflows.defaultWorkflow.id,
        prevId:
          initialDBData.workflows.defaultWorkflow.workflowStatuses.draft.id,
        posX: 0,
        posY: 200,
      }).then((result) => {
        cy.reload();
        cy.addConnectionStatusActions({
          actions: [
            {
              actionId: 1,
              actionType: StatusActionType.EMAIL,
              config: JSON.stringify(statusActionConfig),
            },
          ],
          connectionId: result.createWorkflowConnection.id,
          workflowId: initialDBData.workflows.defaultWorkflow.id,
        });
      });

      cy.login('officer');
      cy.visit('/ProposalWorkflowEditor/1');

      cy.finishedLoading();

      cy.get(
        `[data-cy="edge-label-actions-list-DRAFT-FEASIBILITY_REVIEW"]`
      ).contains('Email action');

      cy.get(`[aria-label="Edge from DRAFT to FEASIBILITY_REVIEW"]`)
        .should('exist')
        .click({ force: true });

      cy.get('[data-cy="status-events-and-actions-modal"]')
        .contains('Status actions')
        .click();

      cy.finishedLoading();

      cy.get('[data-cy="EMAIL-status-action"] input').should('be.checked');

      cy.get('[data-cy="action-recipient-PI"] input').should('be.checked');
      cy.get('[data-cy="PI-email-template"] input')
        .invoke('val')
        .should('not.be.empty');
      cy.get('[data-cy="PI-combine-emails"] input').should('be.checked');

      cy.get('[data-cy="action-recipient-CO_PROPOSERS"] input').click();

      cy.get('[data-cy="submit"]').contains('Add status actions').click();

      cy.get('[data-cy="CO_PROPOSERS-email-template"] input').should(
        'be.focused'
      );
      cy.get('[data-cy="CO_PROPOSERS-email-template"] input').then(($el) => {
        const $input = $el as JQuery<HTMLInputElement>;
        expect($input[0].validity.valid).to.be.false;
        expect($input[0].validationMessage).to.include(
          'Please fill out this field.'
        );
      });
      cy.get('[data-cy="CO_PROPOSERS-combine-emails"] input').should(
        'not.be.checked'
      );

      cy.get('[data-cy="CO_PROPOSERS-email-template"] input').click();
      cy.get('.MuiAutocomplete-listbox li').last().click();

      cy.get('[data-cy="submit"]').contains('Add status actions').click();

      cy.notification({ variant: 'success', text: 'success' });
    });

    it('User Officer should be able to delete a status action added to the workflow connection', () => {
      const statusActionConfig = {
        recipientsWithEmailTemplate: [
          {
            recipient: {
              name: EmailStatusActionRecipients.PI,
              description: '',
            },
            emailTemplate: {
              id: testEmailTemplate2Id,
              name: initialDBData.emailTemplates.template2.name,
            },
          },
        ],
      };

      cy.addStatusToWorkflow({
        statusId: initialDBData.proposalStatuses.feasibilityReview.id,
        workflowId: initialDBData.workflows.defaultWorkflow.id,
        prevId:
          initialDBData.workflows.defaultWorkflow.workflowStatuses.draft.id,
        posX: 0,
        posY: 200,
      }).then((result) => {
        cy.addConnectionStatusActions({
          actions: [
            {
              actionId: 1,
              actionType: StatusActionType.EMAIL,
              config: JSON.stringify(statusActionConfig),
            },
            { actionId: 3, actionType: StatusActionType.PROPOSALDOWNLOAD },
          ],
          connectionId: result.createWorkflowConnection.id,
          workflowId: initialDBData.workflows.defaultWorkflow.id,
        });
      });

      cy.login('officer');
      cy.visit('/ProposalWorkflowEditor/1');

      cy.finishedLoading();

      cy.get(`[aria-label="Edge from DRAFT to FEASIBILITY_REVIEW"]`)
        .should('exist')
        .click({ force: true });

      cy.get('[data-cy="status-events-and-actions-modal"]')
        .contains('Status actions')
        .click();

      cy.finishedLoading();

      cy.get('[data-cy="EMAIL-status-action"] input').should('be.checked');

      cy.get('[data-cy="PROPOSALDOWNLOAD-status-action"] input')
        .scrollIntoView()
        .should('be.checked');

      cy.get('[data-cy="EMAIL-status-action"] input').uncheck();

      cy.get('[data-cy="PROPOSALDOWNLOAD-status-action"] input').uncheck();

      cy.get('[data-cy="submit"]').contains('Add status actions').click();

      cy.notification({ variant: 'success', text: 'success' });

      cy.closeModal();

      cy.get(
        '[data-cy="edge-label-events-list-DRAFT-FEASIBILITY_REVIEW"]'
      ).should('not.exist');
    });

    it('User Officer should be able to add other recipients by email', () => {
      const statusActionConfig = {
        recipientsWithEmailTemplate: [
          {
            recipient: {
              name: EmailStatusActionRecipients.PI,
              description: '',
            },
            emailTemplate: {
              id: testEmailTemplate1Id,
              name: initialDBData.emailTemplates.template1.name,
            },
          },
        ],
      };
      const invalidEmail = 'test@test';
      const validEmail = faker.internet.email();

      cy.addStatusToWorkflow({
        statusId: initialDBData.proposalStatuses.feasibilityReview.id,
        workflowId: initialDBData.workflows.defaultWorkflow.id,
        prevId:
          initialDBData.workflows.defaultWorkflow.workflowStatuses.draft.id,
        posX: 0,
        posY: 200,
      }).then((result) => {
        cy.addConnectionStatusActions({
          actions: [
            {
              actionId: 1,
              actionType: StatusActionType.EMAIL,
              config: JSON.stringify(statusActionConfig),
            },
          ],
          connectionId: result.createWorkflowConnection.id,
          workflowId: initialDBData.workflows.defaultWorkflow.id,
        });
      });

      cy.login('officer');
      cy.visit('/ProposalWorkflowEditor/1');

      cy.finishedLoading();

      cy.get(
        'ul[data-cy="edge-label-actions-list-DRAFT-FEASIBILITY_REVIEW"] > li'
      )
        .should('exist')
        .click({ force: true });

      cy.get('[data-cy="status-events-and-actions-modal"]')
        .contains('Status actions')
        .click();

      cy.finishedLoading();

      cy.get('[data-cy="EMAIL-status-action"] input').should('be.checked');

      cy.get('[data-cy="action-recipient-PI"] input').should('be.checked');
      cy.get('[data-cy="PI-email-template"] input')
        .invoke('val')
        .should('not.be.empty');
      cy.get('[data-cy="PI-combine-emails"]').should('not.be.checked');

      cy.get('[data-cy="action-recipient-OTHER"] input').click();

      cy.get('[data-cy="submit"]').contains('Add status actions').click();

      cy.get('[data-cy="OTHER-email-template"] input').should('be.focused');
      cy.get('[data-cy="OTHER-email-template"] input').then(($el) => {
        const $input = $el as JQuery<HTMLInputElement>;
        expect($input[0].validity.valid).to.be.false;
        expect($input[0].validationMessage).to.include(
          'Please fill out this field.'
        );
      });

      cy.get('[data-cy="OTHER-email-template"] input').click();
      cy.get('[data-cy="OTHER-combine-emails"]').should('not.exist');
      cy.get('.MuiAutocomplete-listbox li').first().click();

      cy.get('[data-cy="submit"]').contains('Add status actions').click();

      cy.get('[data-cy="other-email-recipients"] input').should('be.focused');
      cy.get('[data-cy="other-email-recipients"] input').then(($el) => {
        const $input = $el as JQuery<HTMLInputElement>;
        expect($input[0].validity.valid).to.be.false;
        expect($input[0].validationMessage).to.include(
          'Please fill out this field.'
        );
      });

      cy.get('[data-cy="other-email-recipients"] input')
        .clear()
        .type(invalidEmail);

      cy.realPress('Enter');

      cy.get('[data-cy="other-email-recipients"]').contains(
        `${invalidEmail} is not a valid email address.`
      );

      cy.get('[data-cy="other-email-recipients"] input')
        .clear()
        .type(invalidEmail);

      cy.realPress('Enter');

      cy.get('[data-cy="submit"]').contains('Add status actions').click();

      cy.notification({ variant: 'error', text: 'Input validation errors' });

      cy.closeNotification();

      cy.get('[data-cy="other-email-recipients"] input')
        .clear()
        .type(validEmail);

      cy.get('[data-cy="submit"]').contains('Add status actions').click();

      cy.get('[data-cy="other-email-recipients"]').contains(
        'Please add the typed value by pressing Enter'
      );

      cy.get('[data-cy="other-email-recipients"] input').focus();

      cy.realPress('Enter');

      cy.get('[data-cy="added-email-recipients"]').should(
        'contain.text',
        validEmail
      );

      cy.get('[data-cy="submit"]').contains('Add status actions').click();

      cy.notification({ variant: 'success', text: 'success' });

      cy.closeModal();

      cy.get(`[aria-label="Edge from DRAFT to FEASIBILITY_REVIEW"]`)
        .should('exist')
        .click({ force: true });

      cy.get('[data-cy="status-events-and-actions-modal"]')
        .contains('Status actions')
        .click();

      cy.finishedLoading();

      cy.get('[data-cy="action-recipient-OTHER"] input').should('be.checked');

      cy.get('[data-cy="added-email-recipients"]').should(
        'contain.text',
        validEmail
      );
    });

    it('User Officer should be able to add multiple actions per status', () => {
      const emailStatusActionConfig = {
        recipientsWithEmailTemplate: [
          {
            recipient: {
              name: EmailStatusActionRecipients.OTHER,
              description:
                'Other email recipients manually added by their email',
            },
            emailTemplate: {
              id: testEmailTemplate1Id,
              name: initialDBData.emailTemplates.template1.name,
            },
            otherRecipientEmails: [faker.internet.email()],
          },
        ],
      };

      cy.addStatusToWorkflow({
        statusId: initialDBData.proposalStatuses.feasibilityReview.id,
        workflowId: initialDBData.workflows.defaultWorkflow.id,
        prevId:
          initialDBData.workflows.defaultWorkflow.workflowStatuses.draft.id,
        posX: 0,
        posY: 150,
      }).then((result) => {
        cy.addConnectionStatusActions({
          actions: [
            {
              actionId: 1,
              actionType: StatusActionType.EMAIL,
              config: JSON.stringify(emailStatusActionConfig),
            },
            { actionId: 3, actionType: StatusActionType.PROPOSALDOWNLOAD },
          ],
          connectionId: result.createWorkflowConnection.id,
          workflowId: initialDBData.workflows.defaultWorkflow.id,
        });
      });

      cy.login('officer');
      cy.visit('/ProposalWorkflowEditor/1');

      cy.finishedLoading();

      cy.get(`[aria-label="Edge from DRAFT to FEASIBILITY_REVIEW"]`)
        .should('exist')
        .click({ force: true });

      cy.get('[data-cy="status-events-and-actions-modal"]')
        .contains('Status actions')
        .click();

      cy.finishedLoading();

      cy.get('[data-cy="EMAIL-status-action"] input').should('be.checked');

      cy.get('[data-cy="PROPOSALDOWNLOAD-status-action"] input')
        .scrollIntoView()
        .should('be.checked');

      cy.get('[data-cy="RABBITMQ-status-action"] input').should(
        'not.be.checked'
      );
      cy.get('[data-cy="RABBITMQ-status-action"] input').check();

      cy.get('[data-cy="submit"]').contains('Add status actions').click();

      cy.notification({ variant: 'success', text: 'success' });

      cy.closeModal();

      cy.get(
        '[data-cy="edge-label-actions-list-DRAFT-FEASIBILITY_REVIEW"]'
      ).contains('Email action');
      cy.get(
        '[data-cy="edge-label-actions-list-DRAFT-FEASIBILITY_REVIEW"]'
      ).contains('RabbitMQ action');
      cy.get(
        '[data-cy="edge-label-actions-list-DRAFT-FEASIBILITY_REVIEW"]'
      ).contains('Proposal download action');

      cy.get(`[aria-label="Edge from DRAFT to FEASIBILITY_REVIEW"]`)
        .should('exist')
        .click({ force: true });

      cy.get('[data-cy="status-events-and-actions-modal"]')
        .contains('Status actions')
        .click();

      cy.finishedLoading();

      cy.get('[data-cy="EMAIL-status-action"] input').should('be.checked');

      cy.get('[data-cy="PROPOSALDOWNLOAD-status-action"] input')
        .scrollIntoView()
        .should('be.checked');

      cy.get('[data-cy="RABBITMQ-status-action"] input')
        .scrollIntoView()
        .should('be.checked');
    });

    it('User Officer should be able to see logs after status actions successful run', () => {
      const proposalTitle = faker.lorem.words(3);
      const proposalAbstract = faker.lorem.paragraph();
      const statusActionEmail = faker.internet.email();
      const statusActionEvent = 'PROPOSAL_STATUS_ACTION_EXECUTED';

      cy.createProposal({ callId: initialDBData.call.id }).then((result) => {
        if (result.createProposal) {
          const createdProposalPk = result.createProposal.primaryKey;

          cy.updateProposal({
            proposalPk: createdProposalPk,
            title: proposalTitle,
            abstract: proposalAbstract,
          });
        }
      });

      const emailStatusActionConfig = {
        recipientsWithEmailTemplate: [
          {
            recipient: {
              name: EmailStatusActionRecipients.OTHER,
              description:
                'Other email recipients manually added by their email',
            },
            emailTemplate: {
              id: testEmailTemplate1Id,
              name: initialDBData.emailTemplates.template1.name,
            },
            otherRecipientEmails: [statusActionEmail],
          },
        ],
      };

      const rabbitMQStatusActionConfig = {
        exchanges: ['user_office_backend.fanout'],
      };

      cy.addStatusToWorkflow({
        statusId: initialDBData.proposalStatuses.feasibilityReview.id,
        workflowId: initialDBData.workflows.defaultWorkflow.id,
        prevId:
          initialDBData.workflows.defaultWorkflow.workflowStatuses.draft.id,
      }).then((result) => {
        cy.setStatusChangingEventsOnConnection({
          workflowConnectionId: result.createWorkflowConnection.id,
          statusChangingEvents: [PROPOSAL_EVENTS.PROPOSAL_INSTRUMENTS_SELECTED],
        });
        cy.addConnectionStatusActions({
          actions: [
            {
              actionId: 1,
              actionType: StatusActionType.EMAIL,
              config: JSON.stringify(emailStatusActionConfig),
            },
            {
              actionId: 2,
              actionType: StatusActionType.RABBITMQ,
              config: JSON.stringify(rabbitMQStatusActionConfig),
            },
            { actionId: 3, actionType: StatusActionType.PROPOSALDOWNLOAD },
          ],
          connectionId: result.createWorkflowConnection.id,
          workflowId: initialDBData.workflows.defaultWorkflow.id,
        });
      });

      cy.login('officer');
      cy.visit('/');

      cy.finishedLoading();

      cy.contains(proposalTitle)
        .parent()
        .find('input[type="checkbox"]')
        .check();

      cy.get('[data-cy="assign-remove-instrument"]').click();

      cy.get('[data-cy="proposals-instrument-assignment"]')
        .contains('Loading...')
        .should('not.exist');

      cy.get('#selectedInstrumentIds-input').first().click();

      cy.get('[data-cy="instrument-selection-options"] li')
        .contains(instrument.name)
        .click();

      cy.get('[data-cy="submit-assign-remove-instrument"]').click();

      cy.get('[data-cy="proposals-instrument-assignment"]').should('not.exist');

      cy.contains(proposalTitle)
        .parent()
        .find('input[type="checkbox"]')
        .check();

      cy.get('[data-cy="change-proposal-status"]').click();

      cy.get('[role="presentation"] .MuiDialogContent-root').as('dialog');

      cy.get('@dialog').find('[data-cy="status-selection"] input').click();

      cy.get('[role="listbox"]')
        .contains(initialDBData.proposalStatuses.feasibilityReview.name)
        .click();

      cy.get('[data-cy="submit-proposal-status-change"]').click();

      cy.notification({
        variant: 'success',
        text: 'status changed successfully',
      });

      cy.get('@dialog').should('not.exist');

      cy.contains(proposalTitle)
        .parent()
        .contains(initialDBData.proposalStatuses.feasibilityReview.name);

      cy.contains(proposalTitle)
        .parent()
        .find('[aria-label="View proposal"]')
        .click();

      cy.finishedLoading();

      cy.get('[role="dialog"] [role="tab"]').contains('Logs').click();

      cy.finishedLoading();

      cy.contains('PROPOSAL_STATUS_CHANGED_BY_USER')
        .parent()
        .contains(
          `Status changed to: ${initialDBData.proposalStatuses.feasibilityReview.name}`
        );

      cy.get('[data-cy="event-logs-table"]')
        .invoke('text')
        .then((tableText) => {
          expect(tableText).to.contain(
            `${statusActionEvent}Email successfully sent`
          );

          expect(tableText).to.contain(
            `${statusActionEvent}Proposal event successfully sent to the message broker`
          );
        });
    });

    it('Status actions should execute automatically when workflow transition is triggered by an event', () => {
      const proposalTitle = faker.lorem.words(3);
      const proposalAbstract = faker.lorem.paragraph();
      const statusActionEmail = faker.internet.email();
      let createdProposalPk: number;
      let connectionId: number;

      const emailStatusActionConfig = {
        recipientsWithEmailTemplate: [
          {
            recipient: {
              name: EmailStatusActionRecipients.OTHER,
              description:
                'Other email recipients manually added by their email',
            },
            emailTemplate: {
              id: testEmailTemplate1Id,
              name: initialDBData.emailTemplates.template1.name,
            },
            otherRecipientEmails: [statusActionEmail],
          },
        ],
      };

      cy.addStatusToWorkflow({
        statusId: initialDBData.proposalStatuses.feasibilityReview.id,
        workflowId: initialDBData.workflows.defaultWorkflow.id,
        prevId:
          initialDBData.workflows.defaultWorkflow.workflowStatuses.draft.id,
      }).then((result) => {
        connectionId = result.createWorkflowConnection.id;
        cy.setStatusChangingEventsOnConnection({
          workflowConnectionId: connectionId,
          statusChangingEvents: [PROPOSAL_EVENTS.PROPOSAL_SUBMITTED],
        });
        cy.addConnectionStatusActions({
          actions: [
            {
              actionId: 1,
              actionType: StatusActionType.EMAIL,
              config: JSON.stringify(emailStatusActionConfig),
            },
          ],
          connectionId,
          workflowId: initialDBData.workflows.defaultWorkflow.id,
        });
      });

      cy.createProposal({ callId: initialDBData.call.id }).then((result) => {
        if (result.createProposal) {
          createdProposalPk = result.createProposal.primaryKey;

          cy.updateProposal({
            proposalPk: createdProposalPk,
            title: proposalTitle,
            abstract: proposalAbstract,
          });

          cy.submitProposal({ proposalPk: createdProposalPk });
        }
      });

      cy.waitUntil(
        () =>
          cy
            .getStatusActionsLogs({
              filter: {
                connectionIds: [connectionId],
                statusActionType: StatusActionType.EMAIL,
              },
            })
            .then((result) => {
              const logs = result.statusActionsLogs?.statusActionsLogs ?? [];

              return logs.some(
                (log) =>
                  log.statusActionsSuccessful &&
                  log.proposals.some((p) => p.primaryKey === createdProposalPk)
              );
            }),
        {
          timeout: 20000,
          interval: 1000,
          errorMsg:
            'Status action logs were not created for workflow event transition',
        }
      );

      cy.login('officer');
      cy.visit('/');

      cy.finishedLoading();

      cy.contains(proposalTitle)
        .parent()
        .contains(initialDBData.proposalStatuses.feasibilityReview.name);

      cy.contains(proposalTitle)
        .parent()
        .find('[aria-label="View proposal"]')
        .click();

      cy.finishedLoading();

      cy.get('[role="dialog"] [role="tab"]').contains('Logs').click();

      cy.finishedLoading();

      cy.contains('PROPOSAL_STATUS_CHANGED_BY_WORKFLOW')
        .parent()
        .contains('FEASIBILITY_REVIEW');

      cy.get('[data-cy="event-logs-table"]')
        .invoke('text')
        .then((tableText) => {
          expect(tableText).to.contain(
            'PROPOSAL_STATUS_ACTION_EXECUTEDEmail successfully sent'
          );
        });
    });
  });

  describe('Status actions logs tests', () => {
    beforeEach(() => {
      const emailStatusActionConfig = {
        recipientsWithEmailTemplate: [
          {
            recipient: {
              name: EmailStatusActionRecipients.PI,
              description: '',
            },
            emailTemplate: {
              id: testEmailTemplate1Id,
              name: initialDBData.emailTemplates.template1.name,
            },
          },
          {
            recipient: {
              name: EmailStatusActionRecipients.OTHER,
              description:
                'Other email recipients manually added by their email',
            },
            emailTemplate: {
              id: testEmailTemplate2Id,
              name: initialDBData.emailTemplates.template2.name,
            },
            otherRecipientEmails: [faker.internet.email()],
          },
        ],
      };

      const rabbitMQStatusActionConfig = {
        exchanges: ['user_office_backend.fanout'],
      };

      cy.addStatusToWorkflow({
        statusId: initialDBData.proposalStatuses.editableSubmitted.id,
        workflowId: initialDBData.workflows.defaultWorkflow.id,
        prevId:
          initialDBData.workflows.defaultWorkflow.workflowStatuses.draft.id,
      }).then((result) => {
        const connection = result.createWorkflowConnection;
        if (connection) {
          statusActionsConnectionId = connection.id;
          cy.setStatusChangingEventsOnConnection({
            workflowConnectionId: connection.id,
            statusChangingEvents: [PROPOSAL_EVENTS.PROPOSAL_SUBMITTED],
          });
          cy.addConnectionStatusActions({
            actions: [
              {
                actionId: 1,
                actionType: StatusActionType.EMAIL,
                config: JSON.stringify(emailStatusActionConfig),
              },
              {
                actionId: 2,
                actionType: StatusActionType.RABBITMQ,
                config: JSON.stringify(rabbitMQStatusActionConfig),
              },
              { actionId: 3, actionType: StatusActionType.PROPOSALDOWNLOAD },
            ],
            connectionId: connection.id,
            workflowId: initialDBData.workflows.defaultWorkflow.id,
          });
        }
      });

      cy.createCall({
        ...newCall,
        proposalWorkflowId: initialDBData.workflows.defaultWorkflow.id,
      }).then((result) => {
        cy.createProposal({ callId: result.createCall.id }).then((result) => {
          const proposal = result.createProposal;
          if (proposal) {
            cy.submitProposal({ proposalPk: proposal.primaryKey }).then(
              (result) => {
                proposal1Id = result.submitProposal.proposalId;
              }
            );
          }
        });
      });

      cy.createProposal({ callId: initialDBData.call.id }).then((result) => {
        const proposal = result.createProposal;
        if (proposal) {
          cy.submitProposal({ proposalPk: proposal.primaryKey }).then(
            (result) => {
              proposal2Id = result.submitProposal.proposalId;
            }
          );
        }
      });

      // Wait for the status actions to complete successfully since
      // they can take some time (proposal download especially).
      const waitForSuccessfulActionLogs = (
        statusActionType: StatusActionType
      ) =>
        cy.waitUntil(
          () =>
            cy
              .getStatusActionsLogs({
                filter: {
                  connectionIds: [statusActionsConnectionId],
                  statusActionType,
                },
              })
              .then((result) => {
                const logs = result.statusActionsLogs?.statusActionsLogs ?? [];

                const successfulProposalIds = new Set(
                  logs
                    .filter((log) => log.statusActionsSuccessful)
                    .flatMap((log) => log.proposals.map((p) => p.proposalId))
                );

                return (
                  successfulProposalIds.has(proposal1Id) &&
                  successfulProposalIds.has(proposal2Id)
                );
              }),
          {
            timeout: 60000,
            interval: 1000,
            errorMsg: `${statusActionType} status action logs did not complete successfully in time`,
          }
        );

      // RabbitMQ status actions aren't logged so are excluded.
      waitForSuccessfulActionLogs(StatusActionType.EMAIL);
      waitForSuccessfulActionLogs(StatusActionType.PROPOSALDOWNLOAD);
    });

    it('User Officer should be able to select and replay an email status action', () => {
      cy.login('officer');
      cy.visit('/');

      cy.navigateToStatusActionLogsSubmenu('Email');

      cy.finishedLoading();

      cy.get('[data-cy="status-actions-logs-table"] tbody tr')
        .first()
        .find('input[type="checkbox"]')
        .check();

      cy.get('[data-cy="replay_all_status_action_icon"]').click({
        force: true,
      });

      cy.contains(
        'Any selected status action log(s) that can no longer be replayed will be skipped.'
      ).should('exist');

      cy.get('[data-cy="confirm-ok"]').click();

      cy.notification({
        variant: 'success',
        text: 'Status action replay successfully sent.',
      });
    });

    it('User Officer should be able to select and replay a proposal download status action(s)', () => {
      cy.login('officer');
      cy.visit('/');

      cy.navigateToStatusActionLogsSubmenu('Proposal Download');

      cy.finishedLoading();

      cy.get('[data-cy="status-actions-logs-table"] tbody tr')
        .first()
        .find('input[type="checkbox"]')
        .check();

      cy.get('[data-cy="replay_all_status_action_icon"]').click({
        force: true,
      });

      cy.contains(
        'Any selected status action log(s) that can no longer be replayed will be skipped.'
      ).should('exist');

      cy.get('[data-cy="confirm-ok"]').click();

      cy.notification({
        variant: 'success',
        text: 'Status action replay successfully sent.',
      });
    });

    it('User Officer should see status actions logs whose connection configuration was later removed, with selection disabled', () => {
      cy.addConnectionStatusActions({
        actions: [],
        connectionId: statusActionsConnectionId,
        workflowId: initialDBData.workflows.defaultWorkflow.id,
      });

      cy.login('officer');
      cy.visit('/');

      cy.navigateToStatusActionLogsSubmenu('Email');

      cy.finishedLoading();

      cy.get('[data-cy="status-actions-logs-table"]')
        .find('tbody td')
        .filter(':contains("SUCCESSFUL")')
        .should('have.length.greaterThan', 0);

      cy.get('[data-cy="status-actions-logs-table"] tbody tr')
        .first()
        .find('input[type="checkbox"]')
        .should('be.disabled');

      cy.get('[data-cy="status-actions-logs-table"] tbody tr')
        .first()
        .find('.MuiCheckbox-root')
        .should(
          'have.attr',
          'title',
          'This status action can no longer be replayed'
        );
    });

    it('User Officer should be able to replay all email status actions in a call', () => {
      cy.login('officer');
      cy.visit('/');

      cy.navigateToStatusActionLogsSubmenu('Email');

      cy.get('[data-cy="call-filter"]').click();
      cy.get('[role="listbox"]').contains('All').click();

      cy.get('[data-cy="replay_all_status_action_icon"]').should('not.exist');

      cy.get('[data-cy="call-filter"]').click();
      cy.get('[role="listbox"]').contains(initialDBData.call.shortCode).click();

      cy.get('[data-cy="replay_all_status_action_icon"]')
        .should('exist')
        .first()
        .click({ force: true });

      cy.contains(
        `all failed status actions in call '${initialDBData.call.shortCode}'`
      ).should('exist');

      cy.get('[data-cy="confirm-ok"]').click();
    });

    it('User Officer should be able to replay all proposal download status actions in a call', () => {
      cy.login('officer');
      cy.visit('/');

      cy.navigateToStatusActionLogsSubmenu('Proposal Download');

      cy.get('[data-cy="call-filter"]').click();
      cy.get('[role="listbox"]').contains('All').click();

      cy.get('[data-cy="replay_all_status_action_icon"]').should('not.exist');

      cy.get('[data-cy="call-filter"]').click();
      cy.get('[role="listbox"]').contains(initialDBData.call.shortCode).click();

      cy.get('[data-cy="replay_all_status_action_icon"]')
        .should('exist')
        .first()
        .click({ force: true });

      cy.contains(
        `all failed status actions in call '${initialDBData.call.shortCode}'`
      ).should('exist');

      cy.get('[data-cy="confirm-ok"]').click();
    });

    it('User Officer should be able to view and filter email status actions logs', () => {
      const assertProposalPresentInTable = (proposalId: string) => {
        return cy
          .get('[data-cy="status-actions-logs-table"]')
          .find('tbody td')
          .contains(proposalId)
          .parents('tr')
          .should('contain', 'SUCCESSFUL');
      };

      const assertProposalAbsentInTable = (proposalId: string) => {
        cy.get('[data-cy="status-actions-logs-table"]').should(
          'not.contain',
          proposalId
        );
      };

      cy.login('officer');
      cy.visit('/');

      cy.navigateToStatusActionLogsSubmenu('Email');

      cy.contains('Email Status Actions Logs').should('exist');

      cy.get('[data-cy="status-actions-log-status-filter"]').click();
      cy.get('[role="listbox"]').contains('Successful').click();

      cy.finishedLoading();

      cy.get('[data-cy="status-actions-logs-table"]')
        .find('tbody td')
        .filter(':contains("SUCCESSFUL")')
        .should('have.length', 4);

      assertProposalPresentInTable(String(proposal1Id));
      assertProposalPresentInTable(String(proposal2Id));

      cy.get('[data-cy="status-actions-log-status-filter"]').click();
      cy.get('[role="listbox"]').contains('Failed').click();

      cy.finishedLoading();

      cy.get('[data-cy="status-actions-logs-table"]')
        .find('tbody td')
        .first()
        .then((element) => {
          expect(element.text()).to.be.equal('No records to display');
        });

      cy.get('[data-cy="status-actions-log-status-filter"]').click();
      cy.get('[role="listbox"]').contains('All').click();

      cy.finishedLoading();

      cy.get('[data-cy="status-actions-logs-table"]')
        .find('tbody td')
        .filter(':contains("SUCCESSFUL")')
        .should('have.length', 4);

      assertProposalPresentInTable(String(proposal1Id));
      assertProposalPresentInTable(String(proposal2Id));

      cy.get('[data-cy="call-filter"]').click();
      cy.get('[role="listbox"]').contains(initialDBData.call.shortCode).click();

      cy.finishedLoading();

      cy.get('[data-cy="status-actions-logs-table"]')
        .find('tbody td')
        .filter(':contains("SUCCESSFUL")')
        .should('have.length', 2);

      assertProposalAbsentInTable(String(proposal1Id));
      assertProposalPresentInTable(String(proposal2Id));

      cy.get('[data-cy="call-filter"]').click();
      cy.get('[role="listbox"]').contains(newCall.shortCode).click();

      cy.finishedLoading();

      cy.get('[data-cy="status-actions-logs-table"]')
        .find('tbody td')
        .filter(':contains("SUCCESSFUL")')
        .should('have.length', 2);

      assertProposalPresentInTable(String(proposal1Id));
      assertProposalAbsentInTable(String(proposal2Id));

      cy.get('[data-cy="call-filter"]').click();
      cy.get('[role="listbox"]').contains('All').click();

      cy.finishedLoading();

      assertProposalPresentInTable(String(proposal1Id));
      assertProposalPresentInTable(String(proposal2Id));

      cy.get('[data-cy="status-actions-logs-table"]')
        .find('tbody td')
        .filter(':contains("SUCCESSFUL")')
        .should('have.length', 4);
    });

    it('User Officer should be able to view and filter proposal download status actions logs', () => {
      const assertProposalPresentInTable = (proposalId: string) => {
        return cy
          .get('[data-cy="status-actions-logs-table"]')
          .find('tbody td')
          .contains(proposalId)
          .parents('tr')
          .should('contain', 'SUCCESSFUL');
      };

      const assertProposalAbsentInTable = (proposalId: string) => {
        cy.get('[data-cy="status-actions-logs-table"]').should(
          'not.contain',
          proposalId
        );
      };

      cy.login('officer');
      cy.visit('/');

      cy.navigateToStatusActionLogsSubmenu('Proposal Download');

      cy.contains('Proposal Download Status Actions Logs').should('exist');

      cy.get('[data-cy="status-actions-log-status-filter"]').click();
      cy.get('[role="listbox"]').contains('Successful').click();

      cy.finishedLoading();

      cy.get('[data-cy="status-actions-logs-table"]')
        .find('tbody td')
        .filter(':contains("SUCCESSFUL")')
        .should('have.length', 2);

      assertProposalPresentInTable(String(proposal1Id));
      assertProposalPresentInTable(String(proposal2Id));

      cy.log('after');

      cy.get('[data-cy="status-actions-log-status-filter"]').click();
      cy.get('[role="listbox"]').contains('Failed').click();

      cy.finishedLoading();
      cy.get('[data-cy="status-actions-logs-table"]')
        .find('tbody td')
        .first()
        .then((element) => {
          expect(element.text()).to.be.equal('No records to display');
        });

      cy.get('[data-cy="status-actions-log-status-filter"]').click();
      cy.get('[role="listbox"]').contains('All').click();

      cy.finishedLoading();

      cy.get('[data-cy="status-actions-logs-table"]')
        .find('tbody td')
        .filter(':contains("SUCCESSFUL")')
        .should('have.length', 2);

      assertProposalPresentInTable(String(proposal1Id));
      assertProposalPresentInTable(String(proposal2Id));

      cy.get('[data-cy="call-filter"]').click();
      cy.get('[role="listbox"]').contains(initialDBData.call.shortCode).click();

      cy.finishedLoading();

      assertProposalAbsentInTable(String(proposal1Id));
      assertProposalPresentInTable(String(proposal2Id));

      cy.get('[data-cy="call-filter"]').click();
      cy.get('[role="listbox"]').contains(newCall.shortCode).click();

      cy.finishedLoading();

      assertProposalPresentInTable(String(proposal1Id));
      assertProposalAbsentInTable(String(proposal2Id));

      cy.get('[data-cy="call-filter"]').click();
      cy.get('[role="listbox"]').contains('All').click();

      cy.finishedLoading();

      cy.get('[data-cy="status-actions-logs-table"]')
        .find('tbody td')
        .filter(':contains("SUCCESSFUL")')
        .should('have.length', 2);

      assertProposalPresentInTable(String(proposal1Id));
      assertProposalPresentInTable(String(proposal2Id));
    });

    it('User Officer should be able to persist row selection across page changes', () => {
      cy.login('officer');
      cy.visit('/EmailStatusActionsLogs?pageSize=2');

      cy.finishedLoading();

      cy.get('[data-cy="replay_all_status_action_icon"]').should('not.exist');

      cy.get('[data-cy="status-actions-logs-table"] tbody tr')
        .first()
        .find('input[type="checkbox"]')
        .check();

      cy.get('[data-cy="status-actions-logs-table"] tbody tr')
        .first()
        .find('input[type="checkbox"]')
        .should('be.checked');

      cy.get('button[aria-label="Next Page"]').click();

      cy.finishedLoading();

      cy.get('[data-cy="status-actions-logs-table"] tbody tr')
        .first()
        .find('input[type="checkbox"]')
        .should('not.be.checked');

      cy.get('[data-cy="replay_all_status_action_icon"]').should('exist');
      cy.get('[data-cy="replay_selected_status_actions_count"]')
        .find('.MuiBadge-badge')
        .should('have.text', '1');

      cy.get('[data-cy="status-actions-logs-table"] tbody tr')
        .first()
        .find('input[type="checkbox"]')
        .check();

      cy.get('[data-cy="replay_selected_status_actions_count"]')
        .find('.MuiBadge-badge')
        .should('have.text', '2');

      cy.get('button[aria-label="Previous Page"]').click();

      cy.finishedLoading();

      cy.get('[data-cy="status-actions-logs-table"] tbody tr')
        .first()
        .find('input[type="checkbox"]')
        .should('be.checked');

      cy.get('[data-cy="replay_all_status_action_icon"]').should('exist');
      cy.get('[data-cy="replay_selected_status_actions_count"]')
        .find('.MuiBadge-badge')
        .should('have.text', '2');

      cy.get('button[aria-label="Next Page"]').click();

      cy.finishedLoading();

      cy.get('[data-cy="status-actions-logs-table"] tbody tr')
        .first()
        .find('input[type="checkbox"]')
        .should('be.checked');
    });

    it('User Officer should be able to replay multiple selected email status actions', () => {
      cy.login('officer');
      cy.visit('/EmailStatusActionsLogs');

      cy.finishedLoading();

      cy.get('[data-cy="status-actions-logs-table"] tbody tr')
        .eq(0)
        .find('input[type="checkbox"]')
        .check();

      cy.get('[data-cy="status-actions-logs-table"] tbody tr')
        .eq(1)
        .find('input[type="checkbox"]')
        .check();

      cy.contains('2 row(s) selected').should('exist');

      cy.get('[data-cy="replay_all_status_action_icon"]').click({
        force: true,
      });

      cy.contains(
        'You are about to send a status action replay request for 2 selected status action log(s).'
      ).should('exist');

      cy.get('[data-cy="confirm-ok"]').click();

      cy.notification({
        variant: 'success',
        text: 'Status action replay successfully sent.',
      });

      cy.contains('row(s) selected').should('not.exist');

      cy.get('[data-cy="status-actions-logs-table"] tbody tr')
        .eq(0)
        .find('input[type="checkbox"]')
        .should('not.be.checked');
    });

    it('User Officer should be able to access the proposal from the link in status actions logs', () => {
      cy.login('officer');
      cy.visit('/');

      cy.finishedLoading();

      cy.navigateToStatusActionLogsSubmenu('Proposal Download');

      cy.contains(proposal2Id).click();

      cy.get('h1')
        .should('contain.text', 'View proposal')
        .should('contain.text', proposal2Id);

      cy.visit('/');

      cy.navigateToStatusActionLogsSubmenu('Email');

      cy.contains(proposal2Id).click();

      cy.get('h1')
        .should('contain.text', 'View proposal')
        .should('contain.text', proposal2Id);
    });
  });
});
