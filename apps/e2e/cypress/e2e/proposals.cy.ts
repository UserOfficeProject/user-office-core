import { faker } from '@faker-js/faker';
import {
  AllocationTimeUnits,
  DataType,
  EmailStatusActionRecipients,
  FeatureId,
  ProposalEndStatus,
  SettingsId,
  StatusActionType,
  TemplateCategoryId,
  TemplateGroupId,
  WorkflowType,
} from '@user-office-software-libs/shared-types';
import { DateTime } from 'luxon';
import PdfParse from 'pdf-parse';

import featureFlags from '../support/featureFlags';
import initialDBData from '../support/initialDBData';
import settings from '../support/settings';
import { updatedCall } from '../support/utils';

context('Proposal tests', () => {
  faker.seed(0);
  const title = faker.lorem.words(2);
  const abstract = faker.lorem.words(3);
  const maxTitleLen = 175;
  const maxAbstractLen = 1500;
  const newProposalTitle = faker.lorem.words(2);
  const newProposalAbstract = faker.lorem.words(3);
  const proposalTitleUpdated = faker.lorem.words(2);
  const time = faker.number.int({ min: 1, max: 1 }).toString();
  const clonedProposalTitle = `Copy of ${newProposalTitle}`;
  const clonedProposalInternalTitle = `Copy of ${title}`;
  const proposer = initialDBData.users.user1;
  const proposalWorkflow = {
    name: faker.lorem.words(2),
    description: faker.lorem.words(5),
  };
  const instrument1 = {
    name: faker.lorem.words(2),
    shortCode: faker.string.alphanumeric(15),
    description: faker.lorem.words(5),
    managerUserId: initialDBData.users.user1.id,
  };

  const proposalInternalWorkflow = {
    name: faker.lorem.words(2),
    description: faker.lorem.words(5),
  };

  let createdWorkflowId: number;
  let createdProposalPk: number;
  let createdProposalId: string;
  let createdCallId: number;
  let createdTemplateId: number;
  let createdFapMeetingWorkflowStatusId: number;
  const textQuestion = faker.lorem.words(2);

  const currentDayStart = DateTime.now().startOf('day');
  const yesterday = currentDayStart.plus({ days: -1 });
  const twoDaysAgo = currentDayStart.plus({ days: -2 });
  const tomorrow = currentDayStart.plus({ days: 1 });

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

  const createTopicAndQuestionToExistingTemplate = () => {
    cy.createTopic({
      templateId: initialDBData.template.id,
      sortOrder: 1,
    }).then((topicResult) => {
      if (topicResult.createTopic) {
        const topicId =
          topicResult.createTopic.steps[
            topicResult.createTopic.steps.length - 1
          ].topic.id;
        cy.createQuestion({
          categoryId: TemplateCategoryId.PROPOSAL_QUESTIONARY,
          dataType: DataType.TEXT_INPUT,
        }).then((result) => {
          if (result.createQuestion) {
            cy.updateQuestion({
              id: result.createQuestion.id,
              question: textQuestion,
            });

            cy.createQuestionTemplateRelation({
              templateId: initialDBData.template.id,
              sortOrder: 0,
              topicId: topicId,
              questionId: result.createQuestion.id,
            });
          }
        });
      }
    });
  };

  describe('Proposal basic tests', () => {
    beforeEach(() => {
      // NOTE: Stop the web application and clearly separate the end-to-end tests by visiting the blank about page after each test.
      // This prevents flaky tests with some long-running network requests from one test to finish in the next and unexpectedly update the app.
      cy.window().then((win) => {
        win.location.href = 'about:blank';
      });

      cy.resetDB();
      cy.getAndStoreFeaturesEnabled();
      cy.createTemplate({
        name: 'default esi template',
        groupId: TemplateGroupId.PROPOSAL_ESI,
      });
      cy.addStatusToWorkflow({
        statusId: initialDBData.proposalStatuses.fapMeeting.id,
        workflowId: initialDBData.workflows.defaultWorkflow.id,
      }).then((workflowStatusResult) => {
        if (workflowStatusResult.addStatusToWorkflow) {
          createdFapMeetingWorkflowStatusId =
            workflowStatusResult.addStatusToWorkflow.workflowStatusId;
        }
      });
      cy.createWorkflow({
        name: proposalWorkflow.name,
        description: proposalWorkflow.description,
        entityType: WorkflowType.PROPOSAL,
      }).then((result) => {
        if (result.createWorkflow) {
          cy.addStatusToWorkflow({
            statusId: initialDBData.proposalStatuses.feasibilityReview.id,
            workflowId: result.createWorkflow.id,
            posY: 200,
          });
          createdWorkflowId = result.createWorkflow.id;
        }
      });
      cy.createProposal({ callId: initialDBData.call.id }).then((result) => {
        if (result.createProposal) {
          createdProposalPk = result.createProposal.primaryKey;
          createdProposalId = result.createProposal.proposalId;
          cy.updateProposal({
            proposalPk: result.createProposal.primaryKey,
            title: newProposalTitle,
            abstract: newProposalAbstract,
            proposerId: proposer.id,
          });
        }
      });
    });

    it('Should be able add user to proposal though data access feature', function () {
      if (!featureFlags.getEnabledFeatures().get(FeatureId.DATA_ACCESS_USERS)) {
        this.skip();
      }
      cy.submitProposal({ proposalPk: createdProposalPk });

      cy.updateProposalManagementDecision({
        proposalPk: createdProposalPk,
        finalStatus: ProposalEndStatus.ACCEPTED,
        managementTimeAllocations: [
          { instrumentId: initialDBData.instrument1.id, value: 5 },
        ],
        managementDecisionSubmitted: true,
      });

      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');
      cy.get('[aria-label="View data access users"]').click();
      cy.get('[data-cy="add-participant-button"]').click();
      cy.get('[data-cy="invite-user-autocomplete"]').type(
        initialDBData.users.user3.email
      );
      cy.get('[role=presentation]')
        .contains(initialDBData.users.user3.lastName)
        .click();
      cy.get('[data-cy="invite-user-autocomplete"]').type('{enter}');
      cy.get('[data-cy="invite-user-submit-button"]')
        .should('be.enabled')
        .click();
      cy.get('[data-cy="save-data-access-users-modal"]').click();
      cy.logout();
      cy.login('user3', initialDBData.roles.user);
      cy.visit('/');
      cy.get('[aria-label="View proposal"]').click();
      cy.get('[data-cy="questionary-details-view"]').contains(
        createdProposalId
      );
      cy.get('[data-cy="questionary-details-view"]').contains(newProposalTitle);
      cy.get('[data-cy="data-access-users-list"]').contains(
        initialDBData.users.user3.lastName
      );
    });

    it('Copy to clipboard should work for Proposal ID', () => {
      cy.login('officer');
      cy.visit('/');

      cy.finishedLoading();

      cy.get('[data-cy="copy-to-clipboard"]').realClick();

      cy.window().then((win) => {
        win.navigator.clipboard.readText().then((text) => {
          cy.get('[role="alert"]').should('contain', text);
        });
      });
    });

    it('Principal investigator without a last name should be displayed', () => {
      cy.login('officer');
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body?.operationName === 'getProposalsCore') {
          req.alias = 'getProposalsCore';
          req.continue((res) => {
            const proposal = res.body?.data?.proposalsView?.proposalViews?.find(
              (proposalView: { proposalId: string }) =>
                proposalView.proposalId === createdProposalId
            );

            if (proposal?.principalInvestigator) {
              proposal.principalInvestigator.lastname = '';
            }
          });
        }
      });

      cy.visit('/');

      cy.wait('@getProposalsCore');
      cy.finishedLoading();

      cy.contains('td', newProposalTitle)
        .parents('tbody tr')
        .first()
        .find('td')
        .eq(5)
        .should('not.contain.text', '-')
        .should('contain.text', 'Carl');
    });

    it('Should be able to create proposal', () => {
      cy.login('user1', initialDBData.roles.user);

      cy.visit('/');

      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]').find('li:first-child').click();

      cy.get('[data-cy=principal-investigator] input').should(
        'contain.value',
        'Carl'
      );

      cy.get('[data-cy=edit-proposer-button]').click();

      cy.finishedLoading();
      cy.get('[data-cy="invite-user-autocomplete"]').click();
      cy.get('[data-cy="invite-user-autocomplete"]')
        .find('.MuiAutocomplete-clearIndicator')
        .click();
      cy.get('[data-cy="invite-user-autocomplete"]').type(
        initialDBData.users.user2.email
      );
      cy.get('[role=presentation]')
        .contains(initialDBData.users.user2.lastName)
        .click();
      cy.get('[data-cy="invite-user-autocomplete"]').type('{enter}');
      cy.get('[data-cy="invite-user-submit-button"]')
        .should('be.enabled')
        .click();

      cy.get('[data-cy="save-and-continue-button"]').focus().click();

      cy.contains('Proposal Title is required');
      cy.contains('Proposal Abstract is required');

      cy.get('[data-cy=title]').type(' ');
      cy.get('[data-cy=abstract]').type(' ');

      cy.get('[data-cy="save-and-continue-button"]').focus().click();

      cy.contains('Proposal Title is required');
      cy.contains('Proposal Abstract is required');

      cy.get('[data-cy=title]').type('x'.repeat(maxTitleLen + 1));
      cy.get('[data-cy=abstract]').type('y'.repeat(maxAbstractLen + 1));

      cy.get('[data-cy="save-and-continue-button"]').focus().click();

      cy.contains(`Please make title at most ${maxTitleLen} characters long`);
      cy.contains(
        `Please make abstract at most ${maxAbstractLen} characters long`
      );

      cy.contains('New Proposal').click();

      cy.on('window:confirm', (str) => {
        expect(str).to.equal(
          'Changes you recently made in this tab will be lost! Are you sure?'
        );

        return true;
      });

      cy.get('[data-cy=call-list]').find('li:first-child').click();

      cy.get('[data-cy=save-button]').should('be.disabled');

      cy.get('[data-cy=title] input').type(title).should('have.value', title);

      cy.get('[data-cy=abstract] textarea').first().focus();
      cy.get('[data-cy=save-button]').focus().should('not.be.disabled').click();

      cy.contains('Proposal Abstract is required');

      cy.get('[data-cy=title] input').clear().should('have.value', '');
      cy.get('[data-cy=abstract] textarea')
        .first()
        .type(abstract)
        .should('have.value', abstract);

      cy.get('[data-cy=save-button]').focus().should('not.be.disabled').click();

      cy.contains('Proposal Title is required');

      cy.get('[data-cy=title] input').type(title).should('have.value', title);

      // Save button should be disabled after successful save
      cy.get('[data-cy=save-button]').focus().click();
      cy.notification({ variant: 'success', text: 'Saved' });
      cy.get('[data-cy=save-button]').should('be.disabled');

      // Save button should be enabled after modifying form again
      const modifiedAbstract = abstract + '.';
      cy.get('[data-cy=abstract] textarea')
        .first()
        .clear()
        .type(modifiedAbstract)
        .should('have.value', modifiedAbstract);
      cy.get('[data-cy=save-button]').focus().should('not.be.disabled');

      cy.get('[data-cy="save-and-continue-button"]').focus().click();

      cy.finishedLoading();

      cy.notification({ variant: 'success', text: 'Saved' });

      cy.contains('Dashboard').click();

      cy.contains(title).parent().contains('draft');

      cy.contains(title)
        .parent()
        .find('[aria-label="Edit proposal"]')
        .should('exist')
        .click();

      cy.contains('Submit').click();

      cy.contains('OK').click();

      cy.get('[data-cy="questionary-stepper"').contains('New proposal').click();

      cy.get('#title-input').should('have.value', title);
      cy.get('#abstract-input').should('have.value', modifiedAbstract);

      cy.contains('Dashboard').click();
      cy.contains(title);
      cy.contains('submitted');

      cy.get('[aria-label="View proposal"]').should('exist');
    });

    it('Officer should be able to edit proposal', () => {
      cy.login('officer');
      cy.visit('/');

      cy.contains('Proposals').click();

      cy.contains(newProposalTitle)
        .parent()
        .find('[aria-label="View proposal"]')
        .click();

      cy.contains('Edit proposal').click();

      cy.contains('New proposal').click();

      cy.get('[data-cy=title] input')
        .clear()
        .type(proposalTitleUpdated)
        .should('have.value', proposalTitleUpdated);

      cy.get('[data-cy=save-and-continue-button]').click();

      cy.contains('Close').click();

      cy.contains(proposalTitleUpdated);
    });

    it('Officer should be able to navigate to proposal using proposal ID', () => {
      cy.login('officer');

      cy.visit('/', {
        qs: {
          proposalId: createdProposalId,
        },
      });
      cy.url().should('contain', `proposalId=${createdProposalId}`);

      cy.contains(newProposalTitle);

      cy.closeModal();

      cy.url().should('not.contain', `proposalId=${createdProposalId}`);
    });

    it('User officer should be able to save proposal column selection', function () {
      if (!featureFlags.getEnabledFeatures().get(FeatureId.FAP_REVIEW)) {
        this.skip();
      }
      cy.login('officer');
      cy.visit('/');

      cy.contains('Proposals').click();

      cy.get("[aria-label='Show Columns']").first().click();
      cy.get('.MuiPopover-paper')
        .contains('Call')
        .parent()
        .find('input')
        .uncheck();
      cy.get('.MuiPopover-paper')
        .contains('FAP')
        .parent()
        .find('input')
        .uncheck();

      cy.get('body').click();

      cy.contains('Calls').click();

      cy.finishedLoading();

      cy.contains('Proposals').click();

      cy.get('[data-cy="officer-proposals-table"] table').should(
        'not.contain',
        'Call'
      );
      cy.get('[data-cy="officer-proposals-table"] table').should(
        'not.contain',
        'FAP'
      );

      cy.get("[aria-label='Show Columns']").first().click();
      cy.get('.MuiPopover-paper')
        .contains('Call')
        .parent()
        .find('input')
        .check();
      cy.get('.MuiPopover-paper')
        .contains('FAP')
        .parent()
        .find('input')
        .check();

      cy.reload();

      cy.get('[data-cy="officer-proposals-table"] table').should(
        'contain',
        'Call'
      );
      cy.get('[data-cy="officer-proposals-table"] table').should(
        'contain',
        'FAP'
      );
    });

    // NOTE: This functionality should be refactored and the test as well. https://jira.esss.lu.se/browse/SWAP-4143
    // it('User officer should be able to select all prefetched proposals in the table', function () {
    //   const NUMBER_OF_PROPOSALS = 11;
    //   const DEFAULT_ROWS_PER_PAGE = 10;

    //   for (let index = 0; index < NUMBER_OF_PROPOSALS; index++) {
    //     cy.createProposal({ callId: initialDBData.call.id }).then((result) => {
    //       if (result.createProposal) {
    //         cy.updateProposal({
    //           proposalPk: result.createProposal.primaryKey,
    //           title: newProposalTitle + index,
    //           abstract: newProposalAbstract + index,
    //           proposerId: proposer.id,
    //         });
    //       }
    //     });
    //   }

    //   cy.login('officer');
    //   cy.visit('/');

    //   cy.contains('Proposals').click();
    //   cy.finishedLoading();

    //   cy.get('[data-cy="officer-proposals-table"]').contains(newProposalTitle);
    //   cy.get('[data-cy="officer-proposals-table"]').should(
    //     'not.contain',
    //     `${newProposalTitle}${NUMBER_OF_PROPOSALS - 1}`
    //   );
    //   cy.get('[data-cy="officer-proposals-table"] tfoot').contains(
    //     `${DEFAULT_ROWS_PER_PAGE} rows`
    //   );

    //   cy.get(
    //     '[data-cy="officer-proposals-table"] thead [aria-label="Select All Rows"][type="checkbox"]'
    //   ).check();

    //   cy.get(
    //     '[data-cy="officer-proposals-table"] [data-cy="select-all-toolbar"]'
    //   ).contains(`${DEFAULT_ROWS_PER_PAGE} row(s) selected`);
    //   cy.get(
    //     '[data-cy="officer-proposals-table"] [data-cy="select-all-toolbar"] [data-cy="select-all-proposals"] [data-cy="select-all-prefetched-proposals"]'
    //   ).click();

    //   cy.get(
    //     '[data-cy="officer-proposals-table"] [data-cy="select-all-toolbar"] [data-cy="select-all-proposals"]'
    //   ).contains('All proposals are selected');

    //   cy.get(
    //     '[data-cy="officer-proposals-table"] tfoot button[aria-label="Next Page"]'
    //   ).click();

    //   cy.get('[data-cy="officer-proposals-table"]')
    //     .contains(`${newProposalTitle}${NUMBER_OF_PROPOSALS - 1}`)
    //     .parent()
    //     .find('input[type="checkbox"]')
    //     .should('be.checked');

    //   cy.get(
    //     '[data-cy="officer-proposals-table"] [data-cy="select-all-toolbar"] [data-cy="select-all-proposals"] [data-cy="clear-all-selection"]'
    //   ).click();

    //   cy.get(
    //     '[data-cy="officer-proposals-table"] [data-cy="select-all-toolbar"] [data-cy="select-all-proposals"]'
    //   ).should('not.exist');

    //   cy.get(
    //     '[data-cy="officer-proposals-table"] tfoot button[aria-label="Previous Page"]'
    //   ).click();

    //   cy.get('[data-cy="officer-proposals-table"]')
    //     .contains(newProposalTitle)
    //     .parent()
    //     .find('input[type="checkbox"]')
    //     .should('not.be.checked');
    // });

    it('Should be able to see proposal allocation time unit on the proposal', function () {
      if (!featureFlags.getEnabledFeatures().get(FeatureId.TECHNICAL_REVIEW)) {
        this.skip();
      }
      if (
        settings
          .getEnabledSettings()
          .get(SettingsId.TECH_REVIEW_OPTIONAL_WORKFLOW_STATUS) !==
        'FEASIBILITY'
      ) {
        cy.addFeasibilityReviewToDefaultWorkflow();
      }

      const allocationTime = '10';
      cy.createInstrument(instrument1).then((result) => {
        if (result.createInstrument) {
          cy.assignInstrumentToCall({
            callId: initialDBData.call.id,
            instrumentFapIds: [{ instrumentId: result.createInstrument.id }],
          });

          cy.assignProposalsToInstruments({
            instrumentIds: [result.createInstrument.id],
            proposalPks: [createdProposalPk],
          });
        }
      });
      cy.login('officer');
      cy.visit('/');

      cy.contains('Proposals').click();

      cy.get("[aria-label='Show Columns']").first().click();
      cy.get('.MuiPopover-paper').contains('Technical time allocation').click();
      cy.get('.MuiPopover-paper').contains('Final time allocation').click();

      cy.get('body').click();

      cy.contains(newProposalTitle)
        .parent()
        .find('[aria-label="View proposal"]')
        .click();

      cy.contains('Technical review').click();

      cy.get('[data-cy="timeAllocation"] input').clear().type(allocationTime);

      cy.get('[data-cy="technical-review-status"]').click();
      cy.get('[data-cy="technical-review-status-options"]')
        .contains('Feasible')
        .click();

      cy.get('[data-cy="save-button"]').focus().click();

      cy.closeModal();

      cy.contains(newProposalTitle)
        .parent()
        .contains(`${allocationTime} (${AllocationTimeUnits.DAY}s)`);

      cy.contains('Calls').click();

      cy.finishedLoading();

      cy.get('[aria-label="Edit"]').first().click();

      cy.get('[data-cy="proposal-call-workflow"]').click();
      cy.get('[role="presentation"]').contains(proposalWorkflow.name).click();

      cy.get('[data-cy="allocation-time-unit"]').click();
      cy.contains(AllocationTimeUnits.HOUR).click();

      if (featureFlags.getEnabledFeatures().get(FeatureId.RISK_ASSESSMENT)) {
        cy.get('[data-cy="call-esi-template"]').click();
        cy.get('[role="listbox"] li').first().click();
      }

      cy.get('[data-cy="next-step"]').click();
      cy.get('[data-cy="next-step"]').click();
      cy.get('[data-cy="submit"]').click();

      cy.notification({ variant: 'success', text: 'successfully' });

      cy.contains('Proposals').click();
      cy.contains(newProposalTitle)
        .parent()
        .contains(`${allocationTime} (${AllocationTimeUnits.HOUR}s)`);
    });

    it('Should be able clone proposal to another call', () => {
      cy.createCall({
        ...newCall,
        proposalWorkflowId: createdWorkflowId,
      });

      // Create an ended call to test if it is not available for cloning.
      cy.createCall({
        ...newCall,
        shortCode: 'CALL_HAS_ENDED',
        endCall: newCall.startCall,
        proposalWorkflowId: createdWorkflowId,
      });

      cy.submitProposal({ proposalPk: createdProposalPk });

      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');

      cy.contains(newProposalTitle);
      cy.contains('submitted');

      cy.get('[aria-label="View proposal"]').should('exist');

      cy.get('[aria-label="Clone proposal"]').first().click();

      cy.get('[data-cy="call-selection"]').click();

      cy.get('[data-cy="call-selection-options"]')
        .contains('CALL_HAS_ENDED')
        .should('not.exist');

      cy.get('[data-cy="call-selection-options"]')
        .contains(newCall.shortCode)
        .click();

      cy.get('[data-cy="submit"]').click();

      cy.notification({
        variant: 'success',
        text: 'Proposal cloned successfully',
      });

      cy.contains(clonedProposalTitle)
        .parent()
        .should('contain.text', newCall.shortCode);
    });

    it('Should be able clone proposal to another call. Cloned proposals should be assigned the source proposals instruments', () => {
      // Create an ended call to test if it is not available for cloning.
      cy.createCall({
        ...newCall,
        shortCode: 'CALL_HAS_ENDED',
        endCall: newCall.startCall,
        proposalWorkflowId: createdWorkflowId,
      });

      cy.submitProposal({ proposalPk: createdProposalPk });

      cy.createInstrument(instrument1).then((result) => {
        if (result.createInstrument) {
          cy.assignInstrumentToCall({
            callId: initialDBData.call.id,
            instrumentFapIds: [{ instrumentId: result.createInstrument.id }],
          });

          cy.assignProposalsToInstruments({
            instrumentIds: [result.createInstrument.id],
            proposalPks: [createdProposalPk],
          });

          cy.createCall({
            ...newCall,
            proposalWorkflowId: createdWorkflowId,
          }).then((call) => {
            cy.assignInstrumentToCall({
              callId: call.createCall.id,
              instrumentFapIds: [{ instrumentId: result.createInstrument.id }],
            });
          });
        }
      });

      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');

      cy.contains(newProposalTitle);
      cy.contains('submitted');

      cy.get('[aria-label="View proposal"]').should('exist');

      cy.get('[aria-label="Clone proposal"]').first().click();

      cy.get('[data-cy="call-selection"]').click();

      cy.get('[data-cy="call-selection-options"]')
        .contains('CALL_HAS_ENDED')
        .should('not.exist');

      cy.get('[data-cy="call-selection-options"]')
        .contains(newCall.shortCode)
        .click();

      cy.get('[data-cy="submit"]').click();

      cy.notification({
        variant: 'success',
        text: 'Proposal cloned successfully',
      });

      cy.contains(clonedProposalTitle)
        .parent()
        .should('contain.text', newCall.shortCode);

      cy.login('officer');
      cy.visit('/');

      cy.contains(clonedProposalTitle)
        .parent()
        .should('contain.text', instrument1.name);
    });

    it('User officer should be able to change status to one or multiple proposals', () => {
      cy.cloneProposals({
        callId: initialDBData.call.id,
        proposalsToClonePk: [createdProposalPk],
      });
      cy.login('officer');
      cy.visit('/');

      cy.get('[type="checkbox"]').first().check();

      cy.get('[data-cy="change-proposal-status"]').click();

      cy.get('[role="presentation"] .MuiDialogContent-root').as('dialog');
      cy.get('@dialog').contains('Change proposal(s) status');

      cy.get('@dialog')
        .find('#selectedWorkflowStatusId-input')
        .should('not.have.class', 'Mui-disabled');

      cy.get('@dialog').find('#selectedWorkflowStatusId-input').click();

      cy.get('[role="listbox"]').contains('DRAFT').click();

      cy.get('[role="alert"] .MuiAlert-message').contains(
        'Be aware that changing status to "DRAFT" will reopen proposal for changes and submission.'
      );

      cy.get('[data-cy="submit-proposal-status-change"]').click();

      cy.notification({
        variant: 'success',
        text: 'status changed successfully',
      });

      cy.get('[data-cy="change-proposal-status"]').click();

      cy.get('[role="presentation"] .MuiDialogContent-root').as('dialog');
      cy.get('@dialog').contains('Change proposal(s) status');

      cy.get('@dialog')
        .find('#selectedWorkflowStatusId-input')
        .should('not.have.class', 'Mui-disabled');

      cy.get('@dialog').find('#selectedWorkflowStatusId-input').click();

      cy.get('[role="listbox"]')
        .contains(initialDBData.proposalStatuses.fapMeeting.name)
        .click();

      cy.get('[data-cy="submit-proposal-status-change"]').click();

      cy.notification({
        variant: 'success',
        text: 'status changed successfully',
      });

      cy.contains(newProposalTitle)
        .parent()
        .should('contain.text', initialDBData.proposalStatuses.fapMeeting.name);
      cy.contains(clonedProposalTitle)
        .parent()
        .should('contain.text', initialDBData.proposalStatuses.fapMeeting.name);
    });

    it('User officer should be able to see proposal status when opening change status modal', () => {
      cy.cloneProposals({
        callId: initialDBData.call.id,
        proposalsToClonePk: [createdProposalPk],
      });
      cy.changeProposalsStatus({
        workflowStatusId: createdFapMeetingWorkflowStatusId,
        proposalPks: [createdProposalPk],
      });
      cy.login('officer');
      cy.visit('/');

      cy.contains(clonedProposalTitle)
        .parent()
        .find('[type="checkbox"]')
        .check();

      cy.get('[data-cy="change-proposal-status"]').click();

      cy.finishedLoading();

      cy.get('[data-cy="status-selection"] input').should(
        'have.value',
        `${initialDBData.proposalStatuses.draft.name}`
      );

      // Close the modal
      cy.get('body').trigger('keydown', { keyCode: 27 });

      cy.contains(clonedProposalTitle)
        .parent()
        .find('[type="checkbox"]')
        .uncheck();

      cy.contains(initialDBData.proposalStatuses.fapMeeting.name)
        .closest('tr')
        .find('[type="checkbox"]')
        .check();
      cy.get('[data-cy="change-proposal-status"]').click();

      cy.finishedLoading();

      cy.get('[data-cy="status-selection"] input').should(
        'have.value',
        `${initialDBData.proposalStatuses.fapMeeting.name}`
      );

      // Close the modal
      cy.get('body').trigger('keydown', { keyCode: 27 });

      cy.changeProposalsStatus({
        workflowStatusId: createdFapMeetingWorkflowStatusId,
        proposalPks: [createdProposalPk],
      });

      cy.contains(clonedProposalTitle)
        .parent()
        .find('[type="checkbox"]')
        .check();
      cy.get('[data-cy="change-proposal-status"]').click();

      cy.get('[data-cy="status-selection"] input').should('not.have.value');

      cy.get('[data-cy="proposal-different-statuses-change"]')
        .should('exist')
        .should(
          'have.text',
          'Be aware that selected proposals have different statuses and changing status will affect all of them.'
        );
    });

    it('User officer should see all proposals after switching the status filter back to All and keep the filter on reload', () => {
      cy.cloneProposals({
        callId: initialDBData.call.id,
        proposalsToClonePk: [createdProposalPk],
      });
      cy.changeProposalsStatus({
        workflowStatusId: createdFapMeetingWorkflowStatusId,
        proposalPks: [createdProposalPk],
      });
      cy.login('officer');
      cy.visit('/');

      cy.finishedLoading();

      cy.get('[data-cy="officer-proposals-table"]').should(
        'contain',
        createdProposalId
      );
      cy.contains(clonedProposalTitle).should('exist');

      cy.get('[data-cy="status-filter"]').click();
      cy.get(
        `[role="listbox"] [data-value="${initialDBData.proposalStatuses.draft.id}"]`
      ).click();

      cy.finishedLoading();

      cy.location('search').should(
        'include',
        `status=${initialDBData.proposalStatuses.draft.id}`
      );
      cy.get('[data-cy="officer-proposals-table"]').should(
        'not.contain',
        createdProposalId
      );
      cy.contains(clonedProposalTitle).should('exist');

      // The status filter is read back from the URL after a reload
      cy.reload();

      cy.finishedLoading();

      cy.get('[data-cy="status-filter"]').should(
        'contain.text',
        initialDBData.proposalStatuses.draft.name
      );
      cy.get('[data-cy="officer-proposals-table"]').should(
        'not.contain',
        createdProposalId
      );
      cy.contains(clonedProposalTitle).should('exist');

      // Switching back to "All" must not filter on a non-existing "ALL" status
      cy.get('[data-cy="status-filter"]').click();
      cy.get('[role="listbox"] [data-value="ALL"]').click();

      cy.finishedLoading();

      cy.location('search').should('include', 'status=ALL');
      cy.get('[data-cy="officer-proposals-table"]').should(
        'contain',
        createdProposalId
      );
      cy.contains(clonedProposalTitle).should('exist');
    });

    it('User officer should be able to opt-in to run status actions when changing status', () => {
      const statusActionConfig = {
        recipientsWithEmailTemplate: [
          {
            recipient: {
              name: EmailStatusActionRecipients.PI,
              description: '',
            },
            emailTemplate: {
              id: initialDBData.emailTemplates.template1.id,
              name: initialDBData.emailTemplates.template1.name,
            },
            combineEmails: true,
          },
        ],
      };

      // Add a status with a connection from DRAFT and attach a status action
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
      cy.visit('/');

      cy.contains(newProposalTitle).parent().find('[type="checkbox"]').check();

      cy.get('[data-cy="change-proposal-status"]').click();

      cy.finishedLoading();

      cy.get('[role="presentation"] .MuiDialogContent-root').as('dialog');

      // Select the status that has a connection with actions
      cy.get('@dialog').find('#selectedWorkflowStatusId-input').click();
      cy.get('[role="listbox"]')
        .contains(initialDBData.proposalStatuses.feasibilityReview.name)
        .click();

      // The run status actions checkbox should appear and be unchecked
      cy.get('[data-cy="run-status-actions-checkbox"] input')
        .should('exist')
        .should('not.be.checked');

      // Check it to opt-in to running status actions
      cy.get('[data-cy="run-status-actions-checkbox"] input').check();

      // Should be able to submit the status change
      cy.get('[data-cy="submit-proposal-status-change"]').click();

      cy.notification({
        variant: 'success',
        text: 'status changed successfully',
      });
    });

    it('Should be able to delete proposal', () => {
      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');

      cy.contains(newProposalTitle)
        .parent()
        .find('[aria-label="Delete proposal"]')
        .click();

      cy.contains('OK').click();

      cy.contains(newProposalTitle).should('not.exist');
    });

    it('Proposals with long title should fit in one line rows', () => {
      const longProposalTitle = faker.lorem.paragraph(2);
      cy.createProposal({ callId: initialDBData.call.id }).then((result) => {
        if (result.createProposal) {
          createdProposalPk = result.createProposal.primaryKey;

          cy.updateProposal({
            proposalPk: result.createProposal.primaryKey,
            title: longProposalTitle,
            abstract: newProposalAbstract,
            proposerId: proposer.id,
          });
        }
      });
      cy.login('officer');
      cy.visit('/');

      cy.contains(longProposalTitle).should(
        'have.attr',
        'title',
        longProposalTitle
      );

      cy.contains(longProposalTitle).invoke('outerWidth').should('be.gt', 400);
      cy.contains(longProposalTitle)
        .parent()
        .invoke('outerWidth')
        .should('be.gte', 400)
        .should('be.lt', 410);

      cy.contains(longProposalTitle)
        .parent()
        .should('have.css', 'text-overflow', 'ellipsis')
        .and('have.css', 'white-space', 'nowrap');
    });

    it('User should not be able to create and submit proposal on a call that is ended', () => {
      createTopicAndQuestionToExistingTemplate();
      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');

      cy.contains(newProposalTitle)
        .parent()
        .find('[aria-label="Edit proposal"]')
        .click();

      cy.get('[data-cy="save-and-continue-button"]').focus().click();

      cy.contains('label', textQuestion).then(($elem) => {
        cy.get(`#${$elem.attr('for')}`).type(faker.lorem.word());
      });
      cy.get('[data-cy="save-and-continue-button"]').focus().click();
      cy.notification({ text: 'Saved', variant: 'success' });

      cy.updateCall({
        id: initialDBData.call.id,
        ...newCall,
        startCall: twoDaysAgo,
        endCall: yesterday,
        endCallInternal: yesterday,
        proposalWorkflowId: createdWorkflowId,
      });

      cy.visit('/');

      cy.contains(newProposalTitle)
        .parent()
        .find('[aria-label="View proposal"]')
        .click();

      cy.contains('Submit').should('be.disabled');

      cy.get('[data-cy="user-menu-items"]')
        .find('[aria-label="New Proposal"]')
        .click();

      cy.contains('There are no calls open at this time');
    });

    it('User cannot select inactive call for new proposal', () => {
      let createdCallId: number;
      const createdCallTitle = 'Created call';

      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');

      cy.createCall({
        ...newCall,
        title: createdCallTitle,
        endCall: tomorrow,
        proposalWorkflowId: createdWorkflowId,
      }).then((response) => {
        if (response.createCall) {
          createdCallId = response.createCall.id;
        }

        cy.contains('New Proposal').click();

        cy.contains(createdCallTitle);

        cy.updateCall({
          id: createdCallId,
          ...newCall,
          endCall: yesterday,
          proposalWorkflowId: createdWorkflowId,
        });

        cy.reload();

        cy.contains(createdCallTitle).should('not.exist');
      });
    });

    it('During Proposal creation, User should not lose data when refreshing the page', () => {
      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');

      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]').find('li:first-child').click();

      cy.finishedLoading();

      cy.get('[data-cy=title]').type(title);
      cy.get('[data-cy=abstract]').type(abstract);

      cy.get('[data-cy="save-and-continue-button"]').focus().click();
      cy.finishedLoading();

      cy.url().should('contains', '/ProposalEdit');

      cy.reload();

      cy.finishedLoading();

      cy.contains('Back').click();

      cy.get('[data-cy=title] input').should('have.value', title);
      cy.get('[data-cy=abstract] textarea').should('have.value', abstract);

      cy.get('[data-cy="save-and-continue-button"]').focus().click();
      cy.finishedLoading();

      cy.contains('Submit').click();

      cy.contains('OK').click();

      cy.contains('Dashboard').click();
      cy.contains(title);
      cy.contains('submitted');

      cy.get('[aria-label="View proposal"]').should('exist');
    });

    it('During Proposal creation, User should be receive the successfull submission message as set in the call', () => {
      const customSubmissionMessage = faker.lorem.words(20);
      cy.createCall({
        ...newCall,
        proposalWorkflowId: createdWorkflowId,
        submissionMessage: customSubmissionMessage,
      });

      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');

      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]')
        .should('contain', newCall.shortCode)
        .click();

      cy.finishedLoading();

      cy.get('[data-cy=title]').type(title);
      cy.get('[data-cy=abstract]').type(abstract);

      cy.get('[data-cy="save-and-continue-button"]').focus().click();
      cy.finishedLoading();

      cy.contains('Submit').click();

      cy.contains('OK').click();

      cy.contains(customSubmissionMessage);
    });
  });

  describe('Proposal advanced tests', () => {
    beforeEach(() => {
      // NOTE: Stop the web application and clearly separate the end-to-end tests by visiting the blank about page after each test.
      // This prevents flaky tests with some long-running network requests from one test to finish in the next and unexpectedly update the app.
      cy.window().then((win) => {
        win.location.href = 'about:blank';
      });

      cy.resetDB(true);
      cy.getAndStoreFeaturesEnabled();
    });

    it('User officer should reopen proposal', () => {
      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');
      cy.get('[aria-label="View proposal"]').first().click();
      cy.get('[role="tablist"]').contains('Proposal').click();
      cy.get('[data-cy=button-submit-proposal]').should('be.disabled');

      cy.login('officer');
      cy.visit('/');

      cy.get('[index="0"] input').check();
      cy.get('[data-cy="change-proposal-status"]').click();
      cy.get('#selectedWorkflowStatusId-input').click();
      cy.get('[role="listbox"]')
        .contains(/^EDITABLE_SUBMITTED$/)
        .click();
      cy.get('[data-cy="submit-proposal-status-change"] ').click();

      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');
      cy.get('[aria-label="Edit proposal"]').click();
      cy.get('[role="tablist"]').contains('Proposal').click();
      cy.get('[data-cy=save-and-continue-button]').should('not.be.disabled');

      cy.get('[data-cy=questionary-stepper]').contains('Review').click();

      cy.get('[data-cy=button-submit-proposal]').should('be.disabled');
    });
  });

  describe('Proposal internal and external basic tests', () => {
    beforeEach(() => {
      // NOTE: Stop the web application and clearly separate the end-to-end tests by visiting the blank about page after each test.
      // This prevents flaky tests with some long-running network requests from one test to finish in the next and unexpectedly update the app.
      cy.window().then((win) => {
        win.location.href = 'about:blank';
      });

      cy.getAndStoreFeaturesEnabled();
      cy.resetDB();
      cy.createTemplate({
        name: 'default esi template',
        groupId: TemplateGroupId.PROPOSAL_ESI,
      });

      cy.createWorkflow({
        name: proposalInternalWorkflow.name,
        description: proposalInternalWorkflow.description,
        entityType: WorkflowType.PROPOSAL,
      }).then((result) => {
        if (result.createWorkflow) {
          createdWorkflowId = result.createWorkflow.id;
        }
      });
    });

    it('Internal user should be able to create proposal with active internal call', function () {
      if (featureFlags.getEnabledFeatures().get(FeatureId.OAUTH)) {
        this.skip();
      }
      cy.updateCall({
        id: initialDBData.call.id,
        ...updatedCall,
        endCall: yesterday,
        endCallInternal: faker.date.future(),
        proposalWorkflowId: createdWorkflowId,
      });
      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');
      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]').find('li:first-child').click();

      cy.get('[data-cy=principal-investigator] input').should(
        'contain.value',
        'Carl'
      );

      cy.get('[data-cy=edit-proposer-button]').click();

      cy.finishedLoading();

      cy.get('[data-cy="invite-user-autocomplete"]').click();
      cy.get('[data-cy="invite-user-autocomplete"]')
        .find('.MuiAutocomplete-clearIndicator')
        .click();
      cy.get('[data-cy="invite-user-autocomplete"]').type(
        initialDBData.users.user2.email
      );
      cy.get('[role=presentation]')
        .contains(initialDBData.users.user2.lastName)
        .click();
      cy.get('[data-cy="invite-user-autocomplete"]').type('{enter}');
      cy.get('[data-cy="invite-user-submit-button"]')
        .should('be.enabled')
        .click();

      cy.get('[data-cy="save-and-continue-button"]').focus().click();

      cy.contains('Proposal Title is required');
      cy.contains('Proposal Abstract is required');

      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]').find('li:first-child').click();

      cy.get('[data-cy=title] input').type(title).should('have.value', title);

      cy.get('[data-cy=abstract] textarea')
        .first()
        .type(abstract)
        .should('have.value', abstract);

      cy.get('[data-cy="save-and-continue-button"]').focus().click();

      cy.finishedLoading();

      cy.notification({ variant: 'success', text: 'Saved' });

      cy.contains('Dashboard').click();

      cy.contains(title).parent().contains('draft');

      cy.contains(title)
        .parent()
        .find('[aria-label="Edit proposal"]')
        .should('exist')
        .click();

      cy.contains('Submit').click();

      cy.contains('OK').click();

      cy.contains('Dashboard').click();
      cy.contains(title);
      cy.contains('submitted');

      cy.get('[aria-label="View proposal"]').should('exist');

      cy.visit('/');
      cy.contains('Dashboard').click();
    });

    it('Internal user should be able to clone proposal to an active internal calls', function () {
      if (featureFlags.getEnabledFeatures().get(FeatureId.OAUTH)) {
        this.skip();
      }
      cy.createProposal({ callId: initialDBData.call.id })
        .then((result) => {
          const createdProposal = result.createProposal;
          if (createdProposal) {
            cy.updateProposal({
              proposalPk: createdProposal.primaryKey,
              title: title,
              abstract: abstract,
              proposerId: initialDBData.users.user1.id,
            });
          }
        })
        .then(() => {
          cy.updateCall({
            id: initialDBData.call.id,
            ...updatedCall,
            endCall: yesterday,
            endCallInternal: faker.date.future(),
            proposalWorkflowId: createdWorkflowId,
          });
          cy.createCall({
            ...newCall,
            endCall: yesterday,
            endCallInternal: faker.date.future(),
            proposalWorkflowId: createdWorkflowId,
          });
        });

      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');

      cy.contains('Dashboard').click();

      cy.contains(title).parent().contains('draft');

      cy.contains(title)
        .parent()
        .find('[aria-label="Edit proposal"]')
        .should('exist')
        .click();

      cy.get('[data-cy="save-and-continue-button"]').focus().click();

      cy.contains('Submit').click();

      cy.contains('OK').click();

      cy.contains('Dashboard').click();
      cy.contains(title);
      cy.contains('submitted');

      cy.get('[aria-label="Clone proposal"]').first().click();

      cy.get('[data-cy="call-selection"]').click();
      cy.get('[data-cy="call-selection-options"]')
        .contains(newCall.shortCode)
        .click();

      cy.get('[data-cy="submit"]').click();

      cy.notification({
        variant: 'success',
        text: 'Proposal cloned successfully',
      });

      cy.contains(clonedProposalInternalTitle)
        .parent()
        .should('contain.text', newCall.shortCode);
    });

    it('Internal user should be able to delete draft proposal with active internal call', function () {
      if (featureFlags.getEnabledFeatures().get(FeatureId.OAUTH)) {
        this.skip();
      }
      cy.createProposal({ callId: initialDBData.call.id })
        .then((result) => {
          const createdProposal = result.createProposal;
          if (createdProposal) {
            cy.updateProposal({
              proposalPk: createdProposal.primaryKey,
              title: title,
              abstract: abstract,
              proposerId: initialDBData.users.user1.id,
            });
          }
        })
        .then(() => {
          cy.updateCall({
            id: initialDBData.call.id,
            ...updatedCall,
            endCall: yesterday,
            endCallInternal: faker.date.future(),
            proposalWorkflowId: createdWorkflowId,
          });
          cy.createCall({
            ...newCall,
            endCall: yesterday,
            endCallInternal: faker.date.future(),
            proposalWorkflowId: createdWorkflowId,
          });
        });

      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');

      cy.contains('Dashboard').click();

      cy.contains(title).parent().contains('draft');
      cy.contains(title)
        .parent()
        .find('[aria-label="Delete proposal"]')
        .click();

      cy.contains('OK').click();

      cy.contains(title).should('not.exist');
    });

    it('User should not be able to edit proposal with inactive internal call', function () {
      if (featureFlags.getEnabledFeatures().get(FeatureId.OAUTH)) {
        this.skip();
      }
      cy.createProposal({ callId: initialDBData.call.id })
        .then((result) => {
          const createdProposal = result.createProposal;
          if (createdProposal) {
            cy.updateProposal({
              proposalPk: createdProposal.primaryKey,
              title: title,
              abstract: abstract,
              proposerId: initialDBData.users.user1.id,
            });
          }
        })
        .then(() => {
          cy.updateCall({
            id: initialDBData.call.id,
            ...newCall,
            startCall: twoDaysAgo,
            endCall: yesterday,
            endCallInternal: yesterday,
            proposalWorkflowId: createdWorkflowId,
          });
        });

      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');
      cy.contains('Dashboard').click();

      cy.contains(title).parent().contains('draft');

      cy.contains(title)
        .parent()
        .find('[aria-label="Edit proposal"]')
        .should('not.exist');

      cy.contains(title)
        .parent()
        .find('[aria-label="View proposal"]')
        .should('exist');
    });

    it('User cannot select inactive internal call for new proposal', function () {
      if (featureFlags.getEnabledFeatures().get(FeatureId.OAUTH)) {
        this.skip();
      }
      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');
      let createdCallId: number;
      const createdCallTitle = faker.string.alphanumeric(15);

      cy.createCall({
        ...newCall,
        shortCode: createdCallTitle,
        endCall: yesterday,
        endCallInternal: tomorrow,
        proposalWorkflowId: createdWorkflowId,
      }).then((response) => {
        if (response.createCall) {
          createdCallId = response.createCall.id;
        }

        cy.contains('New Proposal').click();

        cy.get('[data-cy=call-list]').should('contain', createdCallTitle);

        cy.updateCall({
          id: createdCallId,
          ...newCall,
          endCall: yesterday,
          endCallInternal: yesterday,
          proposalWorkflowId: createdWorkflowId,
        });

        cy.reload();

        cy.finishedLoading();

        cy.get('[data-cy=call-list]').should('not.contain', createdCallTitle);
      });
    });

    it('External user should not be able to select an active internal call for a new proposal', function () {
      if (featureFlags.getEnabledFeatures().get(FeatureId.OAUTH)) {
        this.skip();
      }
      let createdCallId: number;
      const createdCallTitle = faker.string.alphanumeric(15);
      cy.createCall({
        ...newCall,
        shortCode: createdCallTitle,
        proposalWorkflowId: createdWorkflowId,
      }).then((response) => {
        if (response.createCall) {
          createdCallId = response.createCall.id;
        }
        cy.login('placeholderUser', initialDBData.roles.user);
        cy.visit('/');

        cy.contains('New Proposal').click();

        cy.finishedLoading();

        cy.get('[data-cy=call-list]').should('contain', createdCallTitle);

        cy.updateCall({
          id: createdCallId,
          ...updatedCall,
          endCall: yesterday,
          endCallInternal: tomorrow,
          proposalWorkflowId: createdWorkflowId,
        });

        cy.reload();

        cy.finishedLoading();
        cy.get('[data-cy=call-list]').should(
          'not.contain',
          updatedCall.shortCode
        );
      });
    });

    it('External user should not be able to submit draft proposal with active internal call', function () {
      if (featureFlags.getEnabledFeatures().get(FeatureId.OAUTH)) {
        this.skip();
      }
      cy.createProposal({ callId: initialDBData.call.id })
        .then((result) => {
          if (result.createProposal) {
            createdProposalPk = result.createProposal.primaryKey;

            cy.updateProposal({
              proposalPk: result.createProposal.primaryKey,
              title: title,
              abstract: abstract,
              proposerId: initialDBData.users.placeholderUser.id,
            });
          }
        })
        .then(() => {
          cy.updateCall({
            id: initialDBData.call.id,
            ...newCall,
            startCall: twoDaysAgo,
            endCall: yesterday,
            endCallInternal: tomorrow,
            proposalWorkflowId: createdWorkflowId,
          });
        });

      cy.login('placeholderUser', initialDBData.roles.user);
      cy.visit('/');

      cy.contains('Dashboard').click();

      cy.contains(title).parent().contains('draft');

      cy.contains(title)
        .parent()
        .find('[aria-label="Edit proposal"]')
        .should('not.exist');

      cy.contains(title)
        .parent()
        .find('[aria-label="View proposal"]')
        .should('exist');
    });
  });

  describe('Automatic Instrument assignment', () => {
    const instrumentPickerQuestion = 'Select your Instrument';
    const instrument = {
      name: 'Instrument 1',
      shortCode: 'Instrument 1',
      description: 'Instrument 1',
      managerUserId: initialDBData.users.user1.id,
    };
    const instrument2 = {
      name: 'Instrument 2',
      shortCode: 'Instrument 2',
      description: 'Instrument 2',
      managerUserId: initialDBData.users.user1.id,
    };
    const instrument3 = {
      name: 'Instrument 3',
      shortCode: 'Instrument 3',
      description: 'Instrument 3',
      managerUserId: initialDBData.users.user1.id,
    };
    let topicId: number;
    let instrumentPickerQuestionId: string;

    beforeEach(() => {
      // NOTE: Stop the web application and clearly separate the end-to-end tests by visiting the blank about page after each test.
      // This prevents flaky tests with some long-running network requests from one test to finish in the next and unexpectedly update the app.
      cy.window().then((win) => {
        win.location.href = 'about:blank';
      });
      cy.resetDB();
      cy.getAndStoreFeaturesEnabled();
      cy.createTemplate({
        name: 'Proposal Template with Instrument Picker',
        groupId: TemplateGroupId.PROPOSAL_ESI,
      });
      cy.createWorkflow({
        name: proposalWorkflow.name,
        description: proposalWorkflow.description,
        entityType: WorkflowType.PROPOSAL,
      }).then((result) => {
        if (result.createWorkflow) {
          createdWorkflowId = result.createWorkflow.id;
        }
      });
      cy.createInstrument(instrument).then((result) => {
        cy.assignInstrumentToCall({
          callId: initialDBData.call.id,
          instrumentFapIds: [{ instrumentId: result.createInstrument.id }],
        });
      });
      cy.createInstrument(instrument2).then((result) => {
        cy.assignInstrumentToCall({
          callId: initialDBData.call.id,
          instrumentFapIds: [{ instrumentId: result.createInstrument.id }],
        });
      });
      cy.createTopic({
        templateId: initialDBData.template.id,
        sortOrder: 1,
      }).then((topicResult) => {
        if (topicResult.createTopic) {
          topicId =
            topicResult.createTopic.steps[
              topicResult.createTopic.steps.length - 1
            ].topic.id;
          cy.createQuestion({
            categoryId: TemplateCategoryId.PROPOSAL_QUESTIONARY,
            dataType: DataType.INSTRUMENT_PICKER,
          }).then((result) => {
            instrumentPickerQuestionId = result.createQuestion.id;
            cy.updateQuestion({
              id: result.createQuestion.id,
              question: instrumentPickerQuestion,
              config: `{"variant":"dropdown","isMultipleSelect":false,"required":true,"requestTime":false,"readPermissions":[]}`,
            });
            cy.createQuestionTemplateRelation({
              questionId: instrumentPickerQuestionId,
              templateId: initialDBData.template.id,
              sortOrder: 0,
              topicId: topicId,
            });
          });
        }
      });
    });
    it('Instrument should be automatically assigned to the proposal', () => {
      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');
      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]').find('li:first-child').click();
      cy.get('[data-cy=principal-investigator] input').should(
        'contain.value',
        'Carl'
      );
      cy.finishedLoading();
      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]').find('li:first-child').click();
      cy.get('[data-cy=title] input').type(title).should('have.value', title);
      cy.get('[data-cy=abstract] textarea')
        .first()
        .type(abstract)
        .should('have.value', abstract);
      cy.get('[data-cy="save-and-continue-button"]').focus().click();
      cy.finishedLoading();
      cy.get('[data-natural-key^="instrument_picker"]').click();
      cy.get('[role="option"]').contains('Instrument 1').click();
      cy.get('[data-cy="save-and-continue-button"]').focus().click();
      cy.finishedLoading();
      cy.notification({ variant: 'success', text: 'Saved' });
      cy.contains('Dashboard').click();
      cy.contains(title).parent().contains('draft');
      cy.contains(title)
        .parent()
        .find('[aria-label="Edit proposal"]')
        .should('exist')
        .click();
      cy.contains('Submit').click();
      cy.contains('OK').click();
      cy.contains('Dashboard').click();
      cy.contains(title);
      cy.contains('submitted');
      cy.get('[aria-label="View proposal"]').should('exist');
      cy.login('officer');
      cy.visit('/');
      cy.contains('Proposals').click();
      cy.contains(title).parent().contains(instrument.name);
      cy.contains(title).parent().find('[aria-label="View proposal"]').click();
      cy.contains('td', instrument.name).should('exist');
    });

    it('Instrument should be automatically un assigned to the proposal when a new instrument is selected', () => {
      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');
      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]').find('li:first-child').click();
      cy.get('[data-cy=principal-investigator] input').should(
        'contain.value',
        'Carl'
      );
      cy.finishedLoading();
      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]').find('li:first-child').click();
      cy.get('[data-cy=title] input').type(title).should('have.value', title);
      cy.get('[data-cy=abstract] textarea')
        .first()
        .type(abstract)
        .should('have.value', abstract);
      cy.get('[data-cy="save-and-continue-button"]').focus().click();
      cy.finishedLoading();
      cy.get('[data-natural-key^="instrument_picker"]').click();
      cy.get('[role="option"]').contains('Instrument 1').click();
      cy.get('[data-cy="save-and-continue-button"]').focus().click();
      cy.finishedLoading();
      cy.notification({ variant: 'success', text: 'Saved' });
      cy.login('officer');
      cy.visit('/');
      cy.contains('Proposals').click();
      cy.contains(title).parent().contains(instrument.name);
      cy.contains(title).parent().find('[aria-label="View proposal"]').click();
      cy.contains('td', instrument.name).should('exist');

      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');
      cy.contains('Dashboard').click();
      cy.contains(title)
        .parent()
        .find('[aria-label="Edit proposal"]')
        .should('exist')
        .click();
      cy.contains('Back').click();
      cy.finishedLoading();
      cy.get('[data-natural-key^="instrument_picker"]').click();
      cy.get('[role="option"]').contains('Instrument 2').click();
      cy.get('[data-cy="save-and-continue-button"]').focus().click();
      cy.finishedLoading();
      cy.notification({ variant: 'success', text: 'Saved' });

      cy.login('officer');
      cy.visit('/');
      cy.contains('Proposals').click();
      cy.contains(title).parent().contains(instrument2.name);
      cy.contains(title).parent().find('[aria-label="View proposal"]').click();
      cy.contains('td', instrument.name).should('not.exist');
      cy.contains('td', instrument2.name).should('exist');
    });

    it('Multiple instruments should be automatically assigned to the proposal', () => {
      const config = JSON.stringify({
        small_label: '',
        required: true,
        tooltip: '',
        readPermissions: [],
        variant: 'dropdown',
        instruments: [],
        isMultipleSelect: true,
        requestTime: false,
      });
      cy.updateQuestionTemplateRelationSettings({
        questionId: instrumentPickerQuestionId,
        templateId: initialDBData.template.id,
        config,
        dependencies: [],
      });

      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');
      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]').find('li:first-child').click();
      cy.get('[data-cy=principal-investigator] input').should(
        'contain.value',
        'Carl'
      );
      cy.finishedLoading();
      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]').find('li:first-child').click();
      cy.get('[data-cy=title] input').type(title).should('have.value', title);
      cy.get('[data-cy=abstract] textarea')
        .first()
        .type(abstract)
        .should('have.value', abstract);
      cy.get('[data-cy="save-and-continue-button"]').focus().click();
      cy.finishedLoading();
      cy.get('[data-natural-key^="instrument_picker"]').click();
      cy.get('[role="option"]').contains('Instrument 1').click();
      cy.get('[role="option"]').contains('Instrument 2').click();
      cy.get('body').type('{esc}');
      cy.get('[data-cy="save-and-continue-button"]').focus().click();
      cy.finishedLoading();
      cy.notification({ variant: 'success', text: 'Saved' });
      cy.contains('Dashboard').click();
      cy.contains(title).parent().contains('draft');
      cy.contains(title)
        .parent()
        .find('[aria-label="Edit proposal"]')
        .should('exist')
        .click();
      cy.contains('Submit').click();
      cy.contains('OK').click();
      cy.contains('Dashboard').click();
      cy.contains(title);
      cy.contains('submitted');
      cy.get('[aria-label="View proposal"]').should('exist');
      cy.login('officer');
      cy.visit('/');
      cy.contains('Proposals').click();
      cy.contains(title).parent().contains(instrument.name);
      cy.contains(title).parent().contains(instrument2.name);
      cy.contains(title).parent().find('[aria-label="View proposal"]').click();
      cy.contains('td', instrument.name).should('exist');
      cy.contains('td', instrument2.name).should('exist');
    });
    it('Capture user time request for single instrument', () => {
      const config = JSON.stringify({
        small_label: '',
        required: true,
        tooltip: '',
        readPermissions: [],
        variant: 'dropdown',
        instruments: [],
        isMultipleSelect: false,
        requestTime: true,
      });
      cy.updateQuestionTemplateRelationSettings({
        questionId: instrumentPickerQuestionId,
        templateId: initialDBData.template.id,
        config,
        dependencies: [],
      });
      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');
      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]').find('li:first-child').click();
      cy.get('[data-cy=principal-investigator] input').should(
        'contain.value',
        'Carl'
      );
      cy.finishedLoading();
      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]').find('li:first-child').click();
      cy.get('[data-cy=title] input').type(title).should('have.value', title);
      cy.get('[data-cy=abstract] textarea')
        .first()
        .type(abstract)
        .should('have.value', abstract);
      cy.get('[data-cy="save-and-continue-button"]').focus().click();
      cy.finishedLoading();
      cy.get('[data-natural-key^="instrument_picker"]').click();
      cy.get('[role="option"]').contains('Instrument 1').click();
      cy.get('[data-time-request$="time-request"] input').type(time);
      cy.get('[data-cy="save-and-continue-button"]').focus().click();
      cy.finishedLoading();
      cy.notification({ variant: 'success', text: 'Saved' });
      cy.contains('Dashboard').click();
      cy.contains(title).parent().contains('draft');
      cy.contains(title)
        .parent()
        .find('[aria-label="Edit proposal"]')
        .should('exist')
        .click();
      cy.contains('Submit').click();
      cy.contains('OK').click();
      cy.contains('Dashboard').click();
      cy.contains(title);
      cy.contains('submitted');
      cy.get('[aria-label="View proposal"]').should('exist');
      cy.login('officer');
      cy.visit('/');
      cy.contains('Proposals').click();
      cy.contains(title).parent().contains(instrument.name);
      cy.contains(title).parent().find('[aria-label="View proposal"]').click();
      cy.contains(
        'td',
        `${instrument.name} (${time} ${AllocationTimeUnits.DAY})`
      ).should('exist');
    });
    it('Capture user time request for multiple instruments', () => {
      const config = JSON.stringify({
        small_label: '',
        required: true,
        tooltip: '',
        readPermissions: [],
        variant: 'dropdown',
        instruments: [],
        isMultipleSelect: true,
        requestTime: true,
      });
      cy.updateQuestionTemplateRelationSettings({
        questionId: instrumentPickerQuestionId,
        templateId: initialDBData.template.id,
        config,
        dependencies: [],
      });
      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');
      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]').find('li:first-child').click();
      cy.get('[data-cy=principal-investigator] input').should(
        'contain.value',
        'Carl'
      );
      cy.finishedLoading();
      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]').find('li:first-child').click();
      cy.get('[data-cy=title] input').type(title).should('have.value', title);
      cy.get('[data-cy=abstract] textarea')
        .first()
        .type(abstract)
        .should('have.value', abstract);
      cy.get('[data-cy="save-and-continue-button"]').focus().click();
      cy.finishedLoading();
      cy.get('[data-natural-key^="instrument_picker"]').click();
      cy.get('[role="option"]').contains('Instrument 1').click();
      cy.get('[role="option"]').contains('Instrument 2').click();
      cy.get('body').type('{esc}');
      cy.get('[data-time-request="1-time-request"] input').type(time);
      cy.get('[data-time-request="2-time-request"] input').type(time);
      cy.get('[data-cy="save-and-continue-button"]').focus().click();
      cy.finishedLoading();
      cy.notification({ variant: 'success', text: 'Saved' });
      cy.contains('Dashboard').click();
      cy.contains(title).parent().contains('draft');
      cy.contains(title)
        .parent()
        .find('[aria-label="Edit proposal"]')
        .should('exist')
        .click();
      cy.contains('Submit').click();
      cy.contains('OK').click();
      cy.contains('Dashboard').click();
      cy.contains(title);
      cy.contains('submitted');
      cy.get('[aria-label="View proposal"]').should('exist');
      cy.login('officer');
      cy.visit('/');
      cy.contains('Proposals').click();
      cy.contains(title).parent().contains(instrument.name);
      cy.contains(title).parent().contains(instrument2.name);
      cy.contains(title).parent().find('[aria-label="View proposal"]').click();
      cy.contains(
        'td',
        `${instrument.name} (${time} ${AllocationTimeUnits.DAY})`
      ).should('exist');
      cy.contains(
        'td',
        `${instrument2.name} (${time} ${AllocationTimeUnits.DAY})`
      ).should('exist');
    });
    it('Cloned proposal must not save if instrument is not available on new call but can be updated to available instrument(s)', () => {
      cy.createCall({
        ...newCall,
        proposalWorkflowId: createdWorkflowId,
      }).then((callResult) => {
        if (callResult.createCall.id) {
          cy.createInstrument(instrument3).then((result) => {
            cy.assignInstrumentToCall({
              callId: callResult.createCall.id,
              instrumentFapIds: [{ instrumentId: result.createInstrument.id }],
            });
          });
        }
      });

      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');
      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]').find('li:first-child').click();
      cy.get('[data-cy=principal-investigator] input').should(
        'contain.value',
        'Carl'
      );
      cy.finishedLoading();
      cy.contains('New Proposal').click();
      cy.get('[data-cy=call-list]').find('li:first-child').click();
      cy.get('[data-cy=title] input').type(title).should('have.value', title);
      cy.get('[data-cy=abstract] textarea')
        .first()
        .type(abstract)
        .should('have.value', abstract);
      cy.get('[data-cy="save-and-continue-button"]').focus().click();
      cy.finishedLoading();
      cy.get('[data-natural-key^="instrument_picker"]').click();
      cy.get('[role="option"]').contains(instrument.name).click();
      cy.get('[data-cy="save-and-continue-button"]').focus().click();
      cy.finishedLoading();
      cy.notification({ variant: 'success', text: 'Saved' });
      cy.contains('Submit').click();
      cy.contains('OK').click();
      cy.contains('Dashboard').click();
      cy.contains(title);
      cy.contains('submitted');
      cy.get('[aria-label="View proposal"]').should('exist');
      cy.get('[aria-label="Clone proposal"]').first().click();
      cy.get('[data-cy="call-selection"]').click();
      cy.get('[data-cy="call-selection-options"]')
        .contains(newCall.shortCode)
        .click();
      cy.get('[data-cy="submit"]').click();
      cy.finishedLoading();
      cy.contains(`Copy of ${title}`)
        .parent()
        .find('[aria-label="Edit proposal"]')
        .should('exist')
        .click();
      cy.get('[data-cy="save-and-continue-button"]').focus().click();
      cy.finishedLoading();
      cy.get('[data-cy="save-and-continue-button"]').focus().click();
      cy.finishedLoading();
      cy.get('[data-cy=save-button]').should('be.disabled');
      cy.get('[data-natural-key^="instrument_picker"]').click();
      cy.get('[role="option"]').contains(instrument3.name).click();
      cy.get('[data-cy=save-button]').should('not.be.disabled');
      cy.get('[data-cy="save-and-continue-button"]').focus().click();
      cy.finishedLoading();
      cy.notification({ variant: 'success', text: 'Saved' });
    });
  });
  describe('Proposal PDF generation with instrument picker question', () => {
    const instrumentPickerQuestion = 'Select your Instrument';
    const instrument = {
      name: 'Instrument 1',
      shortCode: 'Instrument 1',
      description: 'Instrument 1',
      managerUserId: initialDBData.users.user1.id,
    };
    const instrument2 = {
      name: 'Instrument 2',
      shortCode: 'Instrument 2',
      description: 'Instrument 2',
      managerUserId: initialDBData.users.user1.id,
    };
    let topicId: number;
    let instrumentPickerQuestionId: string;

    beforeEach(() => {
      // NOTE: Stop the web application and clearly separate the end-to-end tests by visiting the blank about page after each test.
      // This prevents flaky tests with some long-running network requests from one test to finish in the next and unexpectedly update the app.
      cy.window().then((win) => {
        win.location.href = 'about:blank';
      });
      cy.resetDB();
      cy.getAndStoreFeaturesEnabled();
      cy.createTemplate({
        name: 'Proposal Template with Instrument Picker',
        groupId: TemplateGroupId.PROPOSAL,
      }).then((result) => {
        if (result.createTemplate) {
          createdTemplateId = result.createTemplate.templateId;

          cy.createTopic({
            templateId: createdTemplateId,
            sortOrder: 1,
          }).then((topicResult) => {
            if (!topicResult.createTopic) {
              throw new Error('Can not create topic');
            }

            topicId =
              topicResult.createTopic.steps[
                topicResult.createTopic.steps.length - 1
              ].topic.id;
            cy.createQuestion({
              categoryId: TemplateCategoryId.PROPOSAL_QUESTIONARY,
              dataType: DataType.INSTRUMENT_PICKER,
            }).then((result) => {
              instrumentPickerQuestionId = result.createQuestion.id;
              cy.updateQuestion({
                id: instrumentPickerQuestionId,
                question: instrumentPickerQuestion,
                config: `{"variant":"dropdown","isMultipleSelect":false,"required":true,"requestTime":true,"readPermissions":[]}`,
              });
              cy.createQuestionTemplateRelation({
                questionId: instrumentPickerQuestionId,
                templateId: createdTemplateId,
                sortOrder: 0,
                topicId: topicId,
              });
            });
          });
        }
      });
      cy.createCall({
        ...newCall,
        allocationTimeUnit: AllocationTimeUnits.DAY,
        proposalWorkflowId: initialDBData.workflows.defaultWorkflow.id,
        templateId: createdTemplateId,
      }).then((response) => {
        if (response.createCall) {
          createdCallId = response.createCall.id;
          cy.createInstrument(instrument).then((result) => {
            cy.assignInstrumentToCall({
              callId: createdCallId,
              instrumentFapIds: [{ instrumentId: result.createInstrument.id }],
            });
          });
          cy.createInstrument(instrument2).then((result) => {
            cy.assignInstrumentToCall({
              callId: createdCallId,
              instrumentFapIds: [{ instrumentId: result.createInstrument.id }],
            });
          });
        }
      });
      cy.login('officer');
      cy.visit('/');
    });
    it('Should be able to download proposal pdf for a proposal which contains instrument picker question', function () {
      if (!featureFlags.getEnabledFeatures().get(FeatureId.SCHEDULER)) {
        /*temporarily skipping, there is some issue on github actions which fails 
        when downloading pdfs specifically in stfc enviroment
        (error message - Bad status code : 500)
        This test passes in local environment.
       */
        this.skip();
      }
      cy.createProposal({ callId: createdCallId }).then((result) => {
        if (result.createProposal) {
          createdProposalPk = result.createProposal.primaryKey;
          createdProposalId = result.createProposal.proposalId;
          const proposal = result.createProposal;
          cy.updateProposal({
            proposalPk: result.createProposal.primaryKey,
            proposerId: proposer.id,
            title: title,
            abstract: abstract,
          });
          cy.answerTopic({
            isPartialSave: false,
            questionaryId: proposal.questionaryId,
            topicId: topicId,
            answers: [
              {
                questionId: instrumentPickerQuestionId,
                value: `{"value":{"instrumentId": "1", "timeRequested": "1"}}`,
              },
            ],
          });
          cy.submitProposal({
            proposalPk: result.createProposal.primaryKey,
          });

          const token = window.localStorage.getItem('token');

          if (!token) {
            throw new Error('Token not provided');
          }
          const currentYear = new Date().getFullYear();
          const downloadedFileName = `${createdProposalId}_${initialDBData.users.officer.lastName}_${currentYear}.pdf`;
          const downloadsFolder = Cypress.config('downloadsFolder');
          const downloadFilePath = `${downloadsFolder}/${downloadedFileName}`;

          cy.task('downloadFile', {
            url: `${Cypress.config(
              'baseUrl'
            )}/download/pdf/proposal/${createdProposalPk}`,
            token: token,
            filename: downloadedFileName,
            downloadsFolder: downloadsFolder,
          });

          cy.task('readPdf', downloadFilePath).then((args) => {
            const { text } = args as PdfParse.Result;
            const instrumentPickerAnswer = 'Instrument 1 (1 day)';
            expect(text).to.include(title);
            expect(text).to.include(instrumentPickerAnswer);
          });
        }
      });
    });
  });

  describe('False workflowId error toast', () => {
    beforeEach(() => {
      // NOTE: Stop the web application and clearly separate the end-to-end tests by visiting the blank about page after each test.
      // This prevents flaky tests with some long-running network requests from one test to finish in the next and unexpectedly update the app.
      cy.window().then((win) => {
        win.location.href = 'about:blank';
      });

      cy.resetDB(true);
      cy.getAndStoreFeaturesEnabled();
    });

    it("Doesn't show error toast, when status is successfully edited", () => {
      // Make sure the test doesnt fail on the unhandled exception, but the assertion below
      // Checking the uncaught exception seemed unreliable
      Cypress.on('uncaught:exception', () => {
        return false;
      });

      cy.login('officer');
      cy.visit('/Proposals');

      // Filter for SCHEDULING status
      cy.get('[data-cy="status-filter"]').click();
      cy.get('li[data-value="SCHEDULING"]').click();

      // Change first proposal to DRAFT
      cy.get('td input[type="checkbox"]').first().click();
      cy.get('[data-cy="change-proposal-status"]').click();
      cy.get('[data-cy="status-selection"]').click();
      cy.get('li[data-option-index="0"]').click();

      const getWorkflowStatusesSpy = cy
        .spy()
        .as('graphql.getWorkflowStatuses.spy');

      cy.intercept('POST', 'http://localhost:3000/graphql', (req) => {
        const { body } = req;
        if (body.operationName == 'getWorkflowStatuses') {
          getWorkflowStatusesSpy();
          req.alias = `graphql.${body.operationName}`;
        }
      });

      cy.get('[data-cy="submit-proposal-status-change"]').click();

      // Filter for DRAFT status
      cy.get('[data-cy="status-filter"]').click();
      cy.get('li[data-value="DRAFT"]').click();

      // Check that the proposal has been successfully edited to DRAFT
      cy.get('td input[type="checkbox"]').first().should('exist');

      // The request shouldn't even happen, this is just to check that even if it does, it fails with 400
      cy.then(() => {
        if (getWorkflowStatusesSpy.called) {
          cy.wait('@graphql.getWorkflowStatuses')
            .its('response.statusCode')
            .should('not.equal', 400);
        }
      });

      cy.get('@graphql.getWorkflowStatuses.spy').should('not.have.been.called');
    });
  });

  describe('Optional select dropdown is clearable', () => {
    before(() => {
      cy.resetDB(true);
    });

    beforeEach(() => {
      // NOTE: Stop the web application and clearly separate the end-to-end tests by visiting the blank about page after each test.
      // This prevents flaky tests with some long-running network requests from one test to finish in the next and unexpectedly update the app.
      cy.window().then((win) => {
        win.location.href = 'about:blank';
      });

      cy.getAndStoreFeaturesEnabled();

      cy.login('officer');
      cy.visit('/Proposals?reviewModal=1');
    });

    it('Clear button not shown, as select is empty', () => {
      cy.get('[data-cy="toggle-edit-proposal"]').click();
      cy.contains('Topic title').click();

      cy.get('[data-cy="multiple-choice-clear"]').should('not.exist');
    });

    it('Can select an option', () => {
      cy.get('[data-cy="toggle-edit-proposal"]').click();
      cy.contains('Topic title').click();

      cy.get(
        '[data-natural-key="single_selection_from_options_question"]'
      ).click();
      cy.get('li[role="option"]').first().click();

      cy.get('[data-cy="save-and-continue-button"]').click();
    });

    it('Verifies that option has been set', () => {
      cy.get(
        '[data-cy="answer-single_selection_from_options_question"]'
      ).should('contain.text', 'One');
    });

    it('Clear button only shown for multiple select input', () => {
      cy.get('[data-cy="toggle-edit-proposal"]').click();
      cy.contains('Topic title').click();

      cy.get('[data-cy="multiple-choice-clear"]').should('have.length', 1);
      cy.get('[data-natural-key="single_selection_from_options_question"]')
        .find('[data-cy="multiple-choice-clear"]')
        .should('exist');
    });

    it('Can clear an option', () => {
      cy.get('[data-cy="toggle-edit-proposal"]').click();
      cy.contains('Topic title').click();

      cy.get('[data-natural-key="single_selection_from_options_question"]')
        .find('[data-cy="multiple-choice-clear"]')
        .click();

      cy.get('[data-cy="save-and-continue-button"]').click();
    });

    it('Verifies that option has been cleared', () => {
      cy.get(
        '[data-cy="answer-single_selection_from_options_question"]'
      ).should('contain.text', '');
    });

    it('Clear button not shown, as select is empty', () => {
      cy.get('[data-cy="toggle-edit-proposal"]').click();
      cy.contains('Topic title').click();

      cy.get('[data-cy="multiple-choice-clear"]').should('not.exist');
    });
  });
});
