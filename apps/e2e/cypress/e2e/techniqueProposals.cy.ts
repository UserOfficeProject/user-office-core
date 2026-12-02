import { faker } from '@faker-js/faker';
import {
  AllocationTimeUnits,
  FeatureId,
  TemplateGroupId,
  WorkflowType,
} from '@user-office-software-libs/shared-types';
import { DateTime } from 'luxon';

import featureFlags from '../support/featureFlags';
import initialDBData from '../support/initialDBData';

context('Technique Proposal tests', () => {
  let createdInstrumentId1: number;
  let createdInstrumentId2: number;
  let createdInstrumentId3: number;
  let createdInstrumentId4: number;
  let createdInstrumentId5: number;

  let createdProposalPk1: number;
  let createdProposalPk2: number;
  let createdProposalPk3: number;
  let createdProposalPk4: number;
  let createdProposalPk5: number;

  let createdProposalId1: string;
  let createdProposalId2: string;
  let createdProposalId3: string;
  let createdProposalId4: string;
  let createdProposalId5: string;

  let createdTechniquePk1: number;
  let createdTechniquePk2: number;
  let createdTechniquePk3: number;
  // Technique 4 has no proposals assigned
  let createdTechniquePk5: number;

  let callWorkflowId: number; // Workflow with QUICK_REVIEW status

  faker.seed(1); // sometimes faker generates the same value twice in a row. This seed is safe to use
  const proposalWorkflow = {
    name: faker.lorem.words(2),
    description: faker.lorem.words(5),
    entityType: WorkflowType.PROPOSAL,
  };

  const draftStatus: {
    workflowStatusId?: number;
    name: string;
    shortCode: string;
    description: string;
  } = {
    workflowStatusId:
      initialDBData.workflows.defaultWorkflow.workflowStatuses.draft.id,
    name: 'DRAFT',
    shortCode: 'DRAFT',
    description: '-',
  };

  const submittedStatus: {
    workflowStatusId?: number;
    name: string;
    statusId: string;
    description: string;
  } = {
    name: 'Submitted (locked)',
    statusId: 'SUBMITTED_LOCKED',
    description: '-',
  };

  const underReviewStatus: {
    workflowStatusId?: number;
    name: string;
    statusId: string;
    description: string;
  } = {
    workflowStatusId:
      initialDBData.workflows.defaultWorkflow.workflowStatuses.underReview.id,
    name: 'Under review',
    statusId: 'UNDER_REVIEW',
    description: '-',
  };

  const approvedStatus: {
    workflowStatusId?: number;
    name: string;
    statusId: string;
    description: string;
  } = {
    workflowStatusId:
      initialDBData.workflows.defaultWorkflow.workflowStatuses.approved.id,
    name: 'Approved',
    statusId: 'APPROVED',
    description: '-',
  };

  const unsuccessfulStatus: {
    workflowStatusId?: number;
    name: string;
    statusId: string;
    description: string;
  } = {
    workflowStatusId:
      initialDBData.workflows.defaultWorkflow.workflowStatuses.unsuccessful.id,
    name: 'Unsuccessful',
    statusId: 'UNSUCCESSFUL',
    description: '-',
  };

  const finishedStatus: {
    workflowStatusId?: number;
    name: string;
    statusId: string;
    description: string;
  } = {
    workflowStatusId:
      initialDBData.workflows.defaultWorkflow.workflowStatuses.finished.id,
    name: 'Finished',
    statusId: 'FINISHED',
    description: '-',
  };

  const expiredStatus: {
    workflowStatusId?: number;
    name: string;
    statusId: string;
    description: string;
  } = {
    workflowStatusId:
      initialDBData.workflows.defaultWorkflow.workflowStatuses.expired.id,
    name: 'EXPIRED',
    statusId: 'EXPIRED',
    description: '-',
  };

  const quickReviewStatus: {
    workflowStatusId?: number;
    name: string;
    statusId: string;
    description: string;
  } = {
    workflowStatusId:
      initialDBData.workflows.defaultWorkflow.workflowStatuses.quickReview.id,
    name: 'Quick review',
    statusId: 'QUICK_REVIEW',
    description: '-',
  };

  const technique1 = {
    name: faker.word.words(1),
    shortCode: faker.string.alphanumeric(15),
    description: faker.word.words(5),
  };

  const technique2 = {
    name: faker.word.words(1),
    shortCode: faker.string.alphanumeric(15),
    description: faker.word.words(5),
  };

  const technique3 = {
    name: faker.word.words(1),
    shortCode: faker.string.alphanumeric(15),
    description: faker.word.words(5),
  };

  const technique4 = {
    name: faker.word.words(1),
    shortCode: faker.string.alphanumeric(15),
    description: faker.word.words(5),
  };

  const technique5 = {
    name: faker.word.words(1),
    shortCode: faker.string.alphanumeric(15),
    description: faker.word.words(5),
  };

  const scientist1 = initialDBData.users.user1;
  const scientist2 = initialDBData.users.user2;
  const scientist3 = initialDBData.users.user3;
  const scientist4 = initialDBData.users.placeholderUser;

  const instrument1 = {
    name: faker.word.words(1),
    shortCode: faker.string.alphanumeric(15),
    description: faker.word.words(5),
    managerUserId: scientist1.id,
  };

  const instrument2 = {
    name: faker.word.words(1),
    shortCode: faker.string.alphanumeric(15),
    description: faker.word.words(5),
    managerUserId: scientist2.id,
  };

  const instrument3 = {
    name: faker.word.words(1),
    shortCode: faker.string.alphanumeric(15),
    description: faker.word.words(5),
    managerUserId: scientist3.id,
  };

  const instrument4 = {
    name: faker.word.words(1),
    shortCode: faker.string.alphanumeric(15),
    description: faker.word.words(5),
    managerUserId: scientist4.id,
  };

  const instrument5 = {
    name: faker.word.words(1),
    shortCode: faker.string.alphanumeric(15),
    description: faker.word.words(5),
    managerUserId: scientist2.id,
  };

  const proposal1 = {
    title: faker.word.words(4),
    abstract: faker.word.words(5),
  };

  const proposal2 = {
    title: faker.word.words(4),
    abstract: faker.word.words(5),
  };

  const proposal3 = {
    title: faker.word.words(4),
    abstract: faker.word.words(5),
  };

  const proposal4 = {
    title: faker.word.words(4),
    abstract: faker.word.words(5),
  };

  const proposal5 = {
    title: faker.word.words(4),
    abstract: faker.word.words(5),
  };

  let derivedUserOfficerRoleId: number;

  beforeEach(function () {
    cy.resetDB();

    cy.createStatus({
      id: submittedStatus.statusId,
      name: submittedStatus.name,
      description: submittedStatus.description,
      entityType: WorkflowType.PROPOSAL,
    }).then((result) => {
      if (result.createStatus) {
        submittedStatus.statusId = result.createStatus.id;
      }
    });

    /*
    Create the workflow with the QUICK_REVIEW status needed for technique proposal calls
    */
    cy.createWorkflow(proposalWorkflow).then((result) => {
      const workflow = result.createWorkflow;
      callWorkflowId = workflow.id;

      if (result.createWorkflow) {
        cy.addStatusToWorkflow({
          statusId: quickReviewStatus.statusId,
          workflowId: callWorkflowId,
          posX: 0,
          posY: 200,
        }).then((result) => {
          quickReviewStatus.workflowStatusId =
            result.addStatusToWorkflow.workflowStatusId;
        });

        cy.addStatusToWorkflow({
          statusId: expiredStatus.statusId,
          workflowId: callWorkflowId,
          posX: 0,
          posY: 200,
        }).then((result) => {
          expiredStatus.workflowStatusId =
            result.addStatusToWorkflow.workflowStatusId;
        });

        cy.addStatusToWorkflow({
          statusId: submittedStatus.statusId,
          workflowId: callWorkflowId,
          posX: 0,
          posY: 200,
        }).then((result) => {
          submittedStatus.workflowStatusId =
            result.addStatusToWorkflow.workflowStatusId;
        });

        cy.addStatusToWorkflow({
          statusId: underReviewStatus.statusId,
          workflowId: callWorkflowId,
          posX: 0,
          posY: 200,
        }).then((result) => {
          underReviewStatus.workflowStatusId =
            result.addStatusToWorkflow.workflowStatusId;
        });

        cy.addStatusToWorkflow({
          statusId: approvedStatus.statusId,
          workflowId: callWorkflowId,
          posX: 0,
          posY: 200,
        }).then((result) => {
          approvedStatus.workflowStatusId =
            result.addStatusToWorkflow.workflowStatusId;
        });

        cy.addStatusToWorkflow({
          statusId: unsuccessfulStatus.statusId,
          workflowId: callWorkflowId,
          posX: 0,
          posY: 200,
        }).then((result) => {
          unsuccessfulStatus.workflowStatusId =
            result.addStatusToWorkflow.workflowStatusId;
        });

        cy.addStatusToWorkflow({
          statusId: finishedStatus.statusId,
          workflowId: callWorkflowId,
          posX: 0,
          posY: 200,
        }).then((result) => {
          finishedStatus.workflowStatusId =
            result.addStatusToWorkflow.workflowStatusId;
        });
      }

      /*
      Update the default call with a workflow that includes QUICK_REVIEW
      */
      cy.updateCall({
        id: initialDBData.call.id,
        proposalWorkflowId: callWorkflowId,
      });
    });

    /*
      Create instruments and assign them to the call
      */
    cy.createInstrument(instrument1)
      .then((result) => {
        if (result.createInstrument) {
          createdInstrumentId1 = result.createInstrument.id;
        }
      })
      .then(() => {
        cy.createInstrument(instrument2)
          .then((result) => {
            if (result.createInstrument) {
              createdInstrumentId2 = result.createInstrument.id;
            }
          })
          .then(() => {
            cy.createInstrument(instrument3)
              .then((result) => {
                if (result.createInstrument) {
                  createdInstrumentId3 = result.createInstrument.id;
                }
              })
              .then(() => {
                cy.createInstrument(instrument4)
                  .then((result) => {
                    if (result.createInstrument) {
                      createdInstrumentId4 = result.createInstrument.id;
                    }
                  })
                  .then(() => {
                    cy.createInstrument(instrument5)
                      .then((result) => {
                        if (result.createInstrument) {
                          createdInstrumentId5 = result.createInstrument.id;
                        }
                      })
                      .then(() => {
                        cy.assignInstrumentToCall({
                          callId: initialDBData.call.id,
                          instrumentFapIds: [
                            { instrumentId: createdInstrumentId1 },
                            { instrumentId: createdInstrumentId2 },
                            { instrumentId: createdInstrumentId3 },
                            { instrumentId: createdInstrumentId4 },
                            { instrumentId: createdInstrumentId5 },
                          ],
                        });
                      });
                  });
              });
          });
      });

    /*
      Create techniques and assign scientists to them
      */
    cy.createTechnique(technique1).then((result) => {
      createdTechniquePk1 = result.createTechnique.id;
      cy.assignScientistsToTechnique({
        scientistIds: [scientist1.id, scientist2.id],
        techniqueId: result.createTechnique.id,
      }).then(() => {
        cy.assignInstrumentsToTechnique({
          instrumentIds: [createdInstrumentId1, createdInstrumentId2],
          techniqueId: result.createTechnique.id,
        });
      });
    });

    cy.createTechnique(technique2).then((result) => {
      createdTechniquePk2 = result.createTechnique.id;
      cy.assignScientistsToTechnique({
        scientistIds: [scientist2.id],
        techniqueId: result.createTechnique.id,
      }).then(() => {
        cy.assignInstrumentsToTechnique({
          instrumentIds: [createdInstrumentId2],
          techniqueId: result.createTechnique.id,
        });
      });
    });

    cy.createTechnique(technique3).then((result) => {
      createdTechniquePk3 = result.createTechnique.id;
      cy.assignScientistsToTechnique({
        scientistIds: [scientist3.id],
        techniqueId: result.createTechnique.id,
      }).then(() => {
        cy.assignInstrumentsToTechnique({
          instrumentIds: [createdInstrumentId3],
          techniqueId: result.createTechnique.id,
        });
      });
    });

    cy.createTechnique(technique4).then((result) => {
      cy.assignInstrumentsToTechnique({
        instrumentIds: [createdInstrumentId4],
        techniqueId: result.createTechnique.id,
      });
    });

    cy.createTechnique(technique5).then((result) => {
      createdTechniquePk5 = result.createTechnique.id;
      cy.assignScientistsToTechnique({
        scientistIds: [scientist2.id],
        techniqueId: result.createTechnique.id,
      }).then(() => {
        cy.assignInstrumentsToTechnique({
          instrumentIds: [createdInstrumentId5],
          techniqueId: result.createTechnique.id,
        });
      });
    });

    /*
    Create proposals and assign techniques to them
    */
    cy.createProposal({ callId: initialDBData.call.id }).then((result) => {
      if (result.createProposal) {
        createdProposalPk1 = result.createProposal.primaryKey;
        createdProposalId1 = result.createProposal.proposalId;

        cy.updateProposal({
          proposalPk: createdProposalPk1,
          title: proposal1.title,
          abstract: proposal1.abstract,
        }).then(() => {
          cy.assignProposalToTechniques({
            proposalPk: createdProposalPk1,
            techniqueIds: [createdTechniquePk1],
          });
        });
      }
    });

    cy.createProposal({ callId: initialDBData.call.id }).then((result) => {
      if (result.createProposal) {
        createdProposalPk2 = result.createProposal.primaryKey;

        cy.updateProposal({
          proposalPk: createdProposalPk2,
          title: proposal2.title,
          abstract: proposal2.abstract,
        }).then(() => {
          cy.submitProposal({ proposalPk: createdProposalPk2 })
            .then((result) => {
              createdProposalId2 = result.submitProposal.proposalId;
            })
            .then(() => {
              cy.assignProposalToTechniques({
                proposalPk: createdProposalPk2,
                techniqueIds: [createdTechniquePk2],
              });
            });
        });
      }
    });

    cy.createProposal({ callId: initialDBData.call.id }).then((result) => {
      if (result.createProposal) {
        createdProposalPk3 = result.createProposal.primaryKey;

        cy.updateProposal({
          proposalPk: createdProposalPk3,
          title: proposal3.title,
          abstract: proposal3.abstract,
        }).then(() => {
          cy.submitProposal({ proposalPk: createdProposalPk3 })
            .then((result) => {
              createdProposalId3 = result.submitProposal.proposalId;
            })
            .then(() => {
              cy.changeProposalsStatus({
                workflowStatusId: submittedStatus.workflowStatusId as number,
                proposalPks: [createdProposalPk3],
              }).then(() => {
                cy.assignProposalToTechniques({
                  proposalPk: createdProposalPk3,
                  techniqueIds: [createdTechniquePk3],
                });
              });
            });
        });
      }
    });

    cy.createProposal({ callId: initialDBData.call.id }).then((result) => {
      if (result.createProposal) {
        createdProposalPk4 = result.createProposal.primaryKey;

        cy.updateProposal({
          proposalPk: createdProposalPk4,
          title: proposal4.title,
          abstract: proposal4.abstract,
        }).then(() => {
          cy.submitProposal({ proposalPk: createdProposalPk4 })
            .then((result) => {
              createdProposalId4 = result.submitProposal.proposalId;
            })
            .then(() => {
              cy.changeProposalsStatus({
                workflowStatusId: submittedStatus.workflowStatusId as number,
                proposalPks: [createdProposalPk4],
              });
            });
        });
      }
    });

    cy.createProposal({ callId: initialDBData.call.id }).then((result) => {
      if (result.createProposal) {
        createdProposalPk5 = result.createProposal.primaryKey;
        createdProposalId5 = result.createProposal.proposalId;

        cy.updateProposal({
          proposalPk: createdProposalPk5,
          title: proposal5.title,
          abstract: proposal5.abstract,
        }).then(() => {
          cy.changeProposalsStatus({
            workflowStatusId: expiredStatus.workflowStatusId as number,
            proposalPks: [createdProposalPk5],
          }).then(() => {
            cy.assignProposalToTechniques({
              proposalPk: createdProposalPk5,
              techniqueIds: [createdTechniquePk5],
            });
          });
        });
      }
    });

    cy.createTag({ name: 'Tag', shortCode: 'tag' }).then((tagResult) => {
      cy.assignCallsToTag({
        callIds: initialDBData.call.id,
        tagId: tagResult.createTag.id,
      });
      cy.addInstrumentToTag({
        instrumentIds: createdInstrumentId1,
        tagId: tagResult.createTag.id,
      });
      cy.createRole({
        args: {
          title: 'Derived User Officer',
          shortCode: 'user_officer',
          description: '',
        },
      }).then((roleResult) => {
        derivedUserOfficerRoleId = roleResult.createRole.id;
        cy.updateRoleTags({
          roleId: roleResult.createRole.id,
          tagIds: tagResult.createTag.id,
        });
        cy.updateUserRoles({
          id: initialDBData.users.officer.id,
          roles: [roleResult.createRole.id],
        });
      });
    });
  });

  describe('Technique proposal basic tests', () => {
    beforeEach(function () {
      cy.getAndStoreFeaturesEnabled().then(() => {
        if (
          !featureFlags.getEnabledFeatures().get(FeatureId.TECHNIQUE_PROPOSALS)
        ) {
          this.skip();
        }
      });
    });

    it('User should not be able to see Technique Proposal page', function () {
      cy.login('user1', initialDBData.roles.user);
      cy.visit('/');

      cy.get('[data-cy="profile-page-btn"]').should('exist');

      cy.get('[data-cy="user-menu-items"]').should(
        'not.contain',
        'Technique Proposals'
      );
    });

    it('Technique proposals can be filtered by technique', function () {
      cy.login('officer');
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();

      cy.get('[data-cy="technique-filter"]').click();
      cy.get('[role="listbox"]').contains(technique1.name).click();
      cy.finishedLoading();

      cy.contains(proposal1.title);

      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal2.title
      );

      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal3.title
      );

      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal4.title
      );

      cy.get('[data-cy="technique-filter"]').click();
      cy.get('[role="listbox"]').contains(technique2.name).click();
      cy.finishedLoading();

      cy.contains(proposal2.title);

      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal1.title
      );

      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal4.title
      );

      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal3.title
      );

      cy.get('[data-cy="technique-filter"]').click();
      cy.get('[role="listbox"]').contains('All').click();
      cy.finishedLoading();

      cy.contains(proposal1.title);
      cy.contains(proposal2.title);
      cy.contains(proposal3.title);
    });

    it('Technique proposals can be filtered by instrument', function () {
      cy.assignProposalsToInstruments({
        proposalPks: [createdProposalPk1, createdProposalPk2],
        instrumentIds: createdInstrumentId1,
      }).then(() => {
        cy.assignProposalsToInstruments({
          proposalPks: [createdProposalPk3, createdProposalPk4],
          instrumentIds: createdInstrumentId2,
        });
      });

      cy.login('officer');
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();

      cy.finishedLoading();

      cy.get('[data-cy="technique-filter"]').click();
      cy.get('[role="listbox"]', { timeout: 5000 }).should(
        'contain',
        technique1.name
      );

      cy.get('body').click(0, 0);

      cy.finishedLoading();

      cy.get('[data-cy="instrument-filter"]').click();

      // Wait for instruments to load
      cy.get('ul[role="listbox"]')
        .should('be.visible')
        .then(() => {
          cy.get('ul[role="listbox"] li')
            .filter('[data-value]:not([data-value="all"])')
            .should('have.length.greaterThan', 0);
        });

      cy.get('[role="listbox"]').contains(instrument1.name).click();
      cy.get('body').type('{esc}');
      cy.finishedLoading();

      cy.contains(proposal1.title);

      cy.contains(proposal2.title);

      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal3.title
      );

      cy.get('[data-cy="instrument-filter"]').click();
      cy.get('[role="listbox"]').contains('All').click();
      cy.get('body').type('{esc}');
      cy.finishedLoading();

      cy.get('[data-cy="instrument-filter"]').click();

      // Wait for instruments to load
      cy.get('ul[role="listbox"]')
        .should('be.visible')
        .then(() => {
          cy.get('ul[role="listbox"] li')
            .filter('[data-value]:not([data-value="all"])')
            .should('have.length.greaterThan', 0);
        });

      cy.get('[role="listbox"]').contains(instrument2.name).click();
      cy.get('body').type('{esc}');
      cy.finishedLoading();

      cy.contains(proposal3.title);

      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal1.title
      );

      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal2.title
      );

      cy.get('[data-cy="instrument-filter"]').click();
      cy.get('[role="listbox"]').contains('All').click();
      cy.get('body').type('{esc}');
      cy.finishedLoading();

      cy.contains(proposal1.title);
      cy.contains(proposal2.title);
      cy.contains(proposal3.title);
    });

    it('Technique proposals can be filtered by call', function () {
      let esiTemplateId: number;
      const esiTemplateName = faker.lorem.words(2);
      const currentDayStart = DateTime.now().startOf('day');

      const newCall = {
        shortCode: 'call 2',
        startCall: DateTime.fromJSDate(faker.date.past()),
        endCall: DateTime.fromJSDate(faker.date.future()),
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
        allocationTimeUnit: AllocationTimeUnits.DAY,
        cycleComment: faker.lorem.word(10),
        esiTemplateName: esiTemplateName,
      };

      cy.createTemplate({
        groupId: TemplateGroupId.PROPOSAL_ESI,
        name: esiTemplateName,
      }).then((result) => {
        if (result.createTemplate) {
          esiTemplateId = result.createTemplate.templateId;

          cy.createCall({
            ...newCall,
            esiTemplateId: esiTemplateId,
            proposalWorkflowId: callWorkflowId,
          });
        }
      });

      cy.login('officer');
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();

      cy.get('[data-cy="call-filter"]').click();
      cy.get('[role="listbox"]').contains('call 1').click();
      cy.finishedLoading();

      cy.contains(proposal1.title);
      cy.contains(proposal2.title);
      cy.contains(proposal3.title);

      cy.get('[data-cy="call-filter"]').click();
      cy.get('[role="listbox"]').contains('call 2').click();
      cy.finishedLoading();

      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal1.title
      );

      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal2.title
      );

      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal3.title
      );

      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal4.title
      );

      cy.get('[data-cy="call-filter"]').click();
      cy.get('[role="listbox"]').contains('All').click();
      cy.finishedLoading();

      cy.contains(proposal1.title);
      cy.contains(proposal2.title);
      cy.contains(proposal3.title);
    });

    it('Technique proposals management page should default to most recent active call in call filter', function () {
      const esiTemplateName = faker.lorem.words(2);
      const currentDayStart = DateTime.now().startOf('day');

      const newCall = {
        shortCode: 'call 2',
        startCall: DateTime.fromJSDate(faker.date.past()),
        endCall: DateTime.fromJSDate(faker.date.future()),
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
        allocationTimeUnit: AllocationTimeUnits.DAY,
        cycleComment: faker.lorem.word(10),
        esiTemplateName: esiTemplateName,
      };

      cy.createCall({
        ...newCall,
        proposalWorkflowId: callWorkflowId,
      }).then((results) => {
        cy.login('officer');
        cy.visit('/');
        cy.finishedLoading();

        cy.contains('Technique Proposals').click();

        cy.get('[data-cy="call-filter"]').click();

        cy.finishedLoading();

        cy.get('[role="listbox"]', { timeout: 5000 }).should(
          'contain',
          results.createCall.shortCode
        );
      });
    });

    it('Technique proposals can be filtered by status', function () {
      cy.login('officer');
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();

      cy.get('[data-cy="status-filter"]').click();

      // Ensure the dropdown only contains technique proposal statuses
      cy.get('[role="listbox"] [data-value]').then((options) => {
        const actualStatuses = [...options].map((option) =>
          option.innerText.trim()
        );
        const expectedStatuses = [
          'All',
          draftStatus.name,
          submittedStatus.name,
          underReviewStatus.name,
          approvedStatus.name,
          unsuccessfulStatus.name,
          finishedStatus.name,
          expiredStatus.name,
        ];

        // Expect the correct order and exact amount of items
        expect(actualStatuses).to.deep.equal(expectedStatuses);
      });

      cy.get('[role="listbox"]').contains(submittedStatus.name).click();

      cy.finishedLoading();

      cy.contains(proposal3.title);

      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal1.title
      );

      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal2.title
      );

      cy.get('[data-cy="status-filter"]').click();
      cy.get('[role="listbox"]').contains(draftStatus.name).click();

      cy.finishedLoading();

      cy.contains(proposal1.title);
      cy.contains(proposal2.title);

      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal3.title
      );

      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal4.title
      );

      cy.get('[data-cy="status-filter"]').click();
      cy.get('[role="listbox"]').contains('All').click();
      cy.finishedLoading();

      cy.contains(proposal1.title);
      cy.contains(proposal2.title);
      cy.contains(proposal3.title);
    });

    it('Technique proposals can be filtered by multiple filters', function () {
      cy.assignProposalsToInstruments({
        proposalPks: [createdProposalPk2, createdProposalPk3],
        instrumentIds: createdInstrumentId2,
      });

      cy.login('officer');
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();

      cy.get('[data-cy="call-filter"]').click();
      cy.get('[role="listbox"]').contains(initialDBData.call.shortCode).click();
      cy.finishedLoading();

      cy.contains(proposal1.title);
      cy.contains(proposal2.title);
      cy.contains(proposal3.title);

      cy.get('[data-cy="instrument-filter"]').click();

      // Wait for instruments to load
      cy.get('ul[role="listbox"]')
        .should('be.visible')
        .then(() => {
          cy.get('ul[role="listbox"] li')
            .filter('[data-value]:not([data-value="all"])')
            .should('have.length.greaterThan', 0);
        });

      cy.get('[role="listbox"]').contains(instrument2.name).click();
      cy.get('body').type('{esc}');
      cy.finishedLoading();

      cy.contains(proposal2.title);
      cy.contains(proposal3.title);

      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal1.title
      );

      cy.get('[data-cy="status-filter"]').click();
      cy.get('[role="listbox"]').contains(submittedStatus.name).click();

      cy.finishedLoading();

      cy.contains(proposal3.title);

      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal1.title
      );

      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal2.title
      );

      cy.get('[data-cy="technique-filter"]').click();
      cy.get('[role="listbox"]').contains(technique3.name).click();
      cy.finishedLoading();

      cy.contains(proposal3.title);

      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal1.title
      );

      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal2.title
      );
    });

    it('Technique proposals can be searched for by title and proposal ID', function () {
      cy.login('officer');
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();

      // Test with proposal title
      cy.get('input[aria-label="Search"]').focus().type(proposal1.title);
      cy.contains(proposal1.title);
      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal2.title
      );
      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal3.title
      );
      cy.get('input[aria-label="Search"]').focus().clear();

      // Test with proposal id
      cy.get('input[aria-label="Search"]').focus().type(createdProposalId2);
      cy.contains(proposal2.title);
      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal1.title
      );
      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        proposal3.title
      );
    });

    it('Officer should be able to export the proposals into excel', function () {
      cy.login('officer');
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();

      cy.contains(proposal1.title)
        .parent()
        .find('input[type="checkbox"]')
        .check();

      cy.get("[aria-label='Export proposals in Excel']").first().click();

      const downloadsFolder = Cypress.config('downloadsFolder');
      const currentYear = new Date().getFullYear();
      const downloadedFileName = `proposal_${currentYear}_${createdProposalId1}.xlsx`;

      cy.readFile(`${downloadsFolder}/${downloadedFileName}`).should('exist');
    });

    it('Scientist should be able to export the proposals into excel', function () {
      cy.login(scientist1);
      cy.changeActiveRole(initialDBData.roles.instrumentScientist);
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();

      cy.contains(proposal1.title)
        .parent()
        .find('input[type="checkbox"]')
        .check();

      cy.get("[aria-label='Export proposals in Excel']").first().click();

      const downloadsFolder = Cypress.config('downloadsFolder');
      const currentYear = new Date().getFullYear();
      const downloadedFileName = `proposal_${currentYear}_${createdProposalId1}.xlsx`;

      cy.readFile(`${downloadsFolder}/${downloadedFileName}`).should('exist');
    });

    it('Officer should be able to use the view proposal option', function () {
      cy.login('officer');
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();

      cy.contains(proposal1.title)
        .parent()
        .find('[aria-label="View proposal"]')
        .click();

      cy.finishedLoading();

      cy.contains(proposal1.title);
      cy.contains(proposal1.abstract);
      cy.contains(createdProposalId1);
      cy.contains(technique1.name);
    });

    it('Scientist should be able to use the view proposal option', function () {
      cy.login(scientist1);
      cy.changeActiveRole(initialDBData.roles.instrumentScientist);
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();

      cy.contains(proposal1.title)
        .parent()
        .find('[aria-label="View proposal"]')
        .click();

      cy.contains(proposal1.title);
      cy.contains(proposal1.abstract);
      cy.contains(createdProposalId1);
      cy.contains(technique1.name);
    });

    it('Scientist should not see expired proposals', function () {
      cy.changeProposalsStatus({
        proposalPks: createdProposalPk1,
        workflowStatusId: expiredStatus.workflowStatusId as number,
      }).then(() => {
        cy.login(scientist2);
        cy.visit('/');
        cy.finishedLoading();

        cy.contains('Technique Proposals').click();
        cy.finishedLoading();

        cy.contains(proposal1.title).should('not.exist');
        cy.contains(proposal2.title).should('exist');
      });
    });

    it('Scientist cannot filter by expired status', function () {
      cy.login(scientist1);
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();

      cy.get('[data-cy="status-filter"]').click();

      // Ensure the dropdown only contains technique proposal statuses
      cy.get('[role="listbox"] [data-value]').then((options) => {
        const actualStatuses = [...options].map((option) =>
          option.innerText.trim()
        );
        const expectedStatuses = [
          'All',
          draftStatus.name,
          submittedStatus.name,
          underReviewStatus.name,
          approvedStatus.name,
          unsuccessfulStatus.name,
          finishedStatus.name,
        ];

        // Expect the correct order and exact amount of items
        expect(actualStatuses).to.deep.equal(expectedStatuses);
      });
    });
  });

  describe('Techniques advanced tests', () => {
    beforeEach(function () {
      cy.getAndStoreFeaturesEnabled().then(() => {
        if (
          !featureFlags.getEnabledFeatures().get(FeatureId.TECHNIQUE_PROPOSALS)
        ) {
          this.skip();
        }
      });
    });

    it('User officer can see all submitted and unsubmitted technique proposals', function () {
      cy.login('officer');
      cy.changeActiveRole(initialDBData.roles.userOfficer);
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();
      cy.finishedLoading();

      cy.contains(proposal1.title);
      cy.contains(createdProposalId1);
      cy.contains(technique1.name);

      cy.contains(proposal2.title);
      cy.contains(createdProposalId2);
      cy.contains(technique2.name);

      cy.contains(proposal3.title);
      cy.contains(createdProposalId3);
      cy.contains(technique3.name);

      cy.contains(proposal5.title);
      cy.contains(createdProposalId5);
      cy.contains(technique5.name);
    });

    it('Instrument scientist can only see submitted and unsubmitted technique proposals for their techniques', function () {
      /*
      Scientist 1 belongs to technique 1, which only has proposal 1
      */
      cy.login(scientist1);
      cy.changeActiveRole(initialDBData.roles.instrumentScientist);
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();
      cy.finishedLoading();

      cy.contains(proposal1.title);
      cy.contains(createdProposalId1);
      cy.contains(technique1.name);

      cy.should('not.contain', proposal2.title);
      cy.should('not.contain', createdProposalId2);
      cy.should('not.contain', technique2.name);

      cy.should('not.contain', proposal3.title);
      cy.should('not.contain', createdProposalId3);
      cy.should('not.contain', technique3.name);

      cy.should('not.contain', proposal4.title);
      cy.should('not.contain', createdProposalId4);
      cy.should('not.contain', technique4.name);

      cy.should('not.contain', proposal5.title);
      cy.should('not.contain', createdProposalId5);

      /*
      Scientist 2 belongs to technique 2, which has proposals 1 and 2
      */
      cy.login(scientist2);
      cy.changeActiveRole(initialDBData.roles.instrumentScientist);
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();
      cy.finishedLoading();

      cy.contains(proposal1.title);
      cy.contains(createdProposalId1);
      cy.contains(technique1.name);

      cy.contains(proposal2.title);
      cy.contains(createdProposalId2);
      cy.contains(technique2.name);

      cy.should('not.contain', proposal3.title);
      cy.should('not.contain', createdProposalId3);
      cy.should('not.contain', technique3.name);

      cy.should('not.contain', proposal4.title);
      cy.should('not.contain', createdProposalId4);
      cy.should('not.contain', technique4.name);

      cy.should('not.contain', proposal5.title);
      cy.should('not.contain', createdProposalId5);
      cy.should('not.contain', technique5.name);
    });

    it('User officer able to select and assign an instrument for a proposal', function () {
      cy.login('officer');
      cy.changeActiveRole(initialDBData.roles.userOfficer);
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();
      cy.finishedLoading();

      // Check if only instrument 1 and 2 is available to be selected for proposal 1
      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="instrument-dropdown"]')
        .click();
      cy.get('[role="listbox"]').contains(instrument1.name);
      cy.get('[role="listbox"]').contains(instrument2.name);
      cy.get('[role="listbox"]').should('not.contain', instrument3.name);
      cy.get('[role="listbox"]').should('not.contain', instrument4.name);

      // Assign instrument 1 to proposal 1
      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        instrument1.name
      );
      cy.get('[role="listbox"]').contains(instrument1.name).click();
      cy.get('[data-cy="confirm-ok"]').click();
      cy.notification({ variant: 'success', text: 'successfully' });
      cy.finishedLoading();
      cy.contains(instrument1.name);
    });

    it('Instrument scientist able to select and assign an instrument for a proposal', function () {
      cy.changeProposalsStatus({
        proposalPks: createdProposalPk1,
        workflowStatusId: underReviewStatus.workflowStatusId as number,
      });

      /*
      Scientist 1 belongs to technique 1, which only has proposal 1
      */
      cy.login(scientist1);
      cy.changeActiveRole(initialDBData.roles.instrumentScientist);
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();
      cy.finishedLoading();

      // Check if only instrument 1 and 2 is available to be selected for proposal 1
      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="instrument-dropdown"]')
        .click();
      cy.get('[role="listbox"]').contains(instrument1.name);
      cy.get('[role="listbox"]').contains(instrument2.name);
      cy.get('[role="listbox"]').should('not.contain', instrument3.name);
      cy.get('[role="listbox"]').should('not.contain', instrument4.name);

      // Assign instrument 1 to proposal 1
      cy.get('table.MuiTable-root tbody tr').should(
        'not.contain',
        instrument1.name
      );
      cy.get('[role="listbox"]').contains(instrument1.name).click();
      cy.finishedLoading();
      cy.contains(instrument1.name);
    });

    it('Instrument scientist must be able to add update and remove comment on a technique proposal', function () {
      cy.login(scientist1);
      cy.changeActiveRole(initialDBData.roles.instrumentScientist);
      cy.visit('/');
      cy.finishedLoading();
      cy.contains('Technique Proposals').click();
      cy.finishedLoading();
      cy.contains(proposal1.title)
        .parent()
        .find('[aria-label="Detail panel visibility toggle"]')
        .click();
      cy.setTinyMceContent(
        `${createdProposalPk1}-scientist-comment`,
        faker.lorem.words(10)
      );
      cy.get('[data-cy="submit-proposal-scientist-comment"]').click();
      cy.notification({
        variant: 'success',
        text: 'Proposal scientist comment successfully created',
      });
      cy.finishedLoading();
      cy.contains(proposal1.title)
        .parent()
        .find('[aria-label="Detail panel visibility toggle"]')
        .click();
      cy.finishedLoading();
      cy.contains(proposal1.title)
        .parent()
        .find('[aria-label="Detail panel visibility toggle"]')
        .click();
      cy.setTinyMceContent(
        `${createdProposalPk1}-scientist-comment`,
        faker.lorem.words(10)
      );
      cy.get('[data-cy="submit-proposal-scientist-comment"]').click();
      cy.notification({
        variant: 'success',
        text: 'Proposal scientist comment successfully updated',
      });
      cy.finishedLoading();
      cy.contains(proposal1.title)
        .parent()
        .find('[aria-label="Detail panel visibility toggle"]')
        .click();
      cy.finishedLoading();
      cy.contains(proposal1.title)
        .parent()
        .find('[aria-label="Detail panel visibility toggle"]')
        .click();
      cy.get('[data-cy="delete-proposal-scientist-comment"]').click();
      cy.get('[data-cy="confirm-ok"]').click();
      cy.notification({
        variant: 'success',
        text: 'Proposal scientist comment successfully deleted',
      });
    });
  });

  describe('Technique proposal statuses tests', () => {
    beforeEach(function () {
      cy.getAndStoreFeaturesEnabled().then(() => {
        if (
          !featureFlags.getEnabledFeatures().get(FeatureId.TECHNIQUE_PROPOSALS)
        ) {
          this.skip();
        }
      });
    });

    it('User officer can change to/from any technique proposal status', function () {
      cy.login('officer');
      cy.changeActiveRole(initialDBData.roles.userOfficer);
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();
      cy.finishedLoading();

      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="status-dropdown"]')
        .click();

      /*
      Check all statuses are visible and not disabled
      */
      cy.get('[role="listbox"]')
        .contains(draftStatus.name)
        .should('not.be.disabled');
      cy.get('[role="listbox"]')
        .contains(submittedStatus.name)
        .should('not.be.disabled');
      cy.get('[role="listbox"]')
        .contains(underReviewStatus.name)
        .should('not.be.disabled');
      cy.get('[role="listbox"]')
        .contains(approvedStatus.name)
        .should('not.be.disabled');
      cy.get('[role="listbox"]')
        .contains(unsuccessfulStatus.name)
        .should('not.be.disabled');
      cy.get('[role="listbox"]')
        .contains(finishedStatus.name)
        .should('not.be.disabled');
      cy.get('[role="listbox"]')
        .contains(expiredStatus.name)
        .should('not.be.disabled');

      /*
      Check the dropdown has the exact amount of items in the correct order
      */
      cy.get('[role="listbox"] [data-value]').then((options) => {
        const actualStatuses = [...options].map((option) =>
          option.innerText.trim()
        );
        const expectedOrder = [
          draftStatus.name,
          submittedStatus.name,
          underReviewStatus.name,
          approvedStatus.name,
          unsuccessfulStatus.name,
          finishedStatus.name,
          expiredStatus.name,
        ];

        expect(actualStatuses).to.deep.equal(expectedOrder);
      });

      /*
      Change the status of proposal 1 from draft -> finished
      */
      cy.get('[role="listbox"]')
        .contains(draftStatus.name)
        .should('have.class', 'Mui-selected');
      cy.get('[role="listbox"]').contains(finishedStatus.name).click();

      cy.get('[data-cy="confirm-ok"]').click();
      cy.notification({ variant: 'success', text: 'successfully' });

      cy.finishedLoading();
      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="status-dropdown"]')
        .should('have.text', finishedStatus.name);

      /*
      Change the status of proposal 1 from finished -> submitted
      */
      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="status-dropdown"]')
        .click();

      cy.get('[role="listbox"]')
        .contains(finishedStatus.name)
        .should('have.class', 'Mui-selected');
      cy.get('[role="listbox"]').contains(submittedStatus.name).click();

      cy.get('[data-cy="confirm-ok"]').click();
      cy.notification({ variant: 'success', text: 'successfully' });

      cy.finishedLoading();
      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="status-dropdown"]')
        .should('have.text', submittedStatus.name);
    });

    it('Scientist cannot change status or instrument when the status is draft', function () {
      /*
      Status and instrument are uneditable when there is an instrument
      */
      cy.changeProposalsStatus({
        proposalPks: createdProposalPk1,
        workflowStatusId: draftStatus.workflowStatusId as number,
      }).then(() => {
        cy.assignProposalsToInstruments({
          proposalPks: createdProposalPk1,
          instrumentIds: createdInstrumentId1,
        });
      });

      cy.login(scientist1);
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();
      cy.finishedLoading();

      cy.contains(proposal1.title)
        .parent()
        .should('contain', draftStatus.name)
        .find('[data-cy="status-dropdown"]')
        .should('not.exist');

      cy.contains(proposal1.title)
        .parent()
        .should('contain', instrument1.name)
        .find('[data-cy="instrument-dropdown"]')
        .should('not.exist');

      /*
      Status and instrument are uneditable when there is no instrument
      */
      cy.removeProposalsFromInstrument({
        proposalPks: createdProposalPk1,
      });

      cy.contains(proposal1.title)
        .parent()
        .should('contain', draftStatus.name)
        .find('[data-cy="status-dropdown"]')
        .should('not.exist');

      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="instrument-dropdown"]')
        .should('not.exist');
    });

    it('Scientist cannot change status or instrument when the status is finished', function () {
      /*
      Status and instrument are uneditable when there is an instrument
      */
      cy.changeProposalsStatus({
        proposalPks: createdProposalPk1,
        workflowStatusId: finishedStatus.workflowStatusId as number,
      }).then(() => {
        cy.assignProposalsToInstruments({
          proposalPks: createdProposalPk1,
          instrumentIds: createdInstrumentId1,
        });
      });

      cy.login(scientist1);
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();
      cy.finishedLoading();

      cy.contains(proposal1.title)
        .parent()
        .should('contain', finishedStatus.name)
        .find('[data-cy="status-dropdown"]')
        .should('not.exist');

      /*
      Status and instrument are uneditable when there is no instrument
      */
      cy.removeProposalsFromInstrument({
        proposalPks: createdProposalPk1,
      });

      cy.contains(proposal1.title)
        .parent()
        .should('contain', finishedStatus.name)
        .find('[data-cy="status-dropdown"]')
        .should('not.exist');

      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="instrument-dropdown"]')
        .should('not.exist');
    });

    it('Scientist cannot change status or instrument when the status is unsuccessful', function () {
      /*
      Status and instrument are uneditable when there is an instrument
      */
      cy.changeProposalsStatus({
        proposalPks: createdProposalPk1,
        workflowStatusId: unsuccessfulStatus.workflowStatusId as number,
      }).then(() => {
        cy.assignProposalsToInstruments({
          proposalPks: createdProposalPk1,
          instrumentIds: createdInstrumentId1,
        });
      });

      cy.login(scientist1);
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();
      cy.finishedLoading();

      cy.contains(proposal1.title)
        .parent()
        .should('contain', unsuccessfulStatus.name)
        .find('[data-cy="status-dropdown"]')
        .should('not.exist');

      cy.contains(proposal1.title)
        .parent()
        .should('contain', instrument1.name)
        .find('[data-cy="instrument-dropdown"]')
        .should('not.exist');

      /*
      Status and instrument are uneditable when there is no instrument
      */
      cy.removeProposalsFromInstrument({
        proposalPks: createdProposalPk1,
      });

      cy.contains(proposal1.title)
        .parent()
        .should('contain', unsuccessfulStatus.name)
        .find('[data-cy="status-dropdown"]')
        .should('not.exist');

      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="instrument-dropdown"]')
        .should('not.exist');
    });

    it('Scientist should be able to add a rejection comment when changing status to unsuccessful', function () {
      cy.changeProposalsStatus({
        proposalPks: createdProposalPk1,
        workflowStatusId: underReviewStatus.workflowStatusId as number,
      });
      cy.login(scientist1);
      cy.visit('/TechniqueProposals');
      cy.finishedLoading();

      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="status-dropdown"]')
        .click();

      cy.get('[role="listbox"]').contains(unsuccessfulStatus.name).click();

      cy.setTinyMceContent(
        `${createdProposalPk1}-rejection-comment`,
        faker.lorem.words(10)
      );

      cy.get('[data-cy="submit-proposal-rejection-comment"]').click();
      cy.get('[data-cy="confirm-ok"]').click();
      cy.contains(proposal1.title)
        .parent()
        .should('contain', unsuccessfulStatus.name)
        .find('[data-cy="status-dropdown"]')
        .should('not.exist');
    });

    it('Scientist should be able to not add a rejection comment when changing status to unsuccessful', function () {
      cy.changeProposalsStatus({
        proposalPks: createdProposalPk1,
        workflowStatusId: underReviewStatus.workflowStatusId as number,
      });
      cy.login(scientist1);
      cy.visit('/');
      cy.visit('/TechniqueProposals');
      cy.finishedLoading();

      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="status-dropdown"]')
        .click();

      cy.get('[role="listbox"]').contains(unsuccessfulStatus.name).click();
      cy.get('[data-cy="submit-no-proposal-rejection-comment"]').click();
      cy.get('[data-cy="confirm-ok"]').click();

      cy.contains(proposal1.title)
        .parent()
        .should('contain', unsuccessfulStatus.name)
        .find('[data-cy="status-dropdown"]')
        .should('not.exist');
    });

    it('User Officer should be able to add a rejection comment when changing status to unsuccessful', function () {
      cy.login('officer');
      cy.visit('/TechniqueProposals');
      cy.finishedLoading();
      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="status-dropdown"]')
        .click();

      cy.get('[role="listbox"]').contains(unsuccessfulStatus.name).click();

      cy.setTinyMceContent(
        `${createdProposalPk1}-rejection-comment`,
        faker.lorem.words(10)
      );
      cy.get('[data-cy="submit-proposal-rejection-comment"]').click();
      cy.get('[data-cy="confirm-ok"]').click();
    });

    it('User Officer should be able to not add a rejection comment when changing status to unsuccessful', function () {
      cy.login('officer');
      cy.visit('/TechniqueProposals');
      cy.finishedLoading();

      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="status-dropdown"]')
        .click();

      cy.get('[role="listbox"]').contains(unsuccessfulStatus.name).click();
      cy.get('[data-cy="submit-no-proposal-rejection-comment"]').click();
      cy.get('[data-cy="confirm-ok"]').click();
    });

    it('Scientist can only change to specific statuses and cannot assign an instrument when the current status is submitted', function () {
      cy.changeProposalsStatus({
        proposalPks: createdProposalPk1,
        workflowStatusId: submittedStatus.workflowStatusId as number,
      });

      cy.login(scientist1);
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();
      cy.finishedLoading();

      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="status-dropdown"]')
        .click();

      cy.get('[role="listbox"]')
        .contains(submittedStatus.name)
        .should('have.class', 'Mui-selected');

      cy.get('[role="listbox"]').contains(draftStatus.name).should('not.exist');

      cy.get('[role="listbox"]')
        .contains(underReviewStatus.name)
        .should('not.be.disabled');

      cy.get('[role="listbox"]')
        .contains(approvedStatus.name)
        .should('have.attr', 'aria-disabled', 'true');

      cy.get('[role="listbox"]')
        .contains(finishedStatus.name)
        .should('have.attr', 'aria-disabled', 'true');

      cy.get('[role="listbox"]')
        .contains(unsuccessfulStatus.name)
        .should('have.attr', 'aria-disabled', 'true');

      cy.get('[role="listbox"]')
        .contains(expiredStatus.name)
        .should('not.exist');

      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="instrument-dropdown"]')
        .should('not.exist');
    });

    it('Scientist can only change to specific statuses when the current status is under review', function () {
      cy.changeProposalsStatus({
        proposalPks: createdProposalPk1,
        workflowStatusId: underReviewStatus.workflowStatusId as number,
      });

      cy.login(scientist1);
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();
      cy.finishedLoading();

      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="status-dropdown"]')
        .click();

      cy.get('[role="listbox"]')
        .contains(underReviewStatus.name)
        .should('have.class', 'Mui-selected');

      /*
      Without instrument assigned
      */
      cy.get('[role="listbox"]').contains(draftStatus.name).should('not.exist');

      // There is no instrument so approved is disabled
      cy.get('[role="listbox"]')
        .contains(approvedStatus.name)
        .should('have.attr', 'aria-disabled', 'true');

      cy.get('[role="listbox"]')
        .contains(finishedStatus.name)
        .should('have.attr', 'aria-disabled', 'true');

      cy.get('[role="listbox"]')
        .contains(unsuccessfulStatus.name)
        .should('not.be.disabled');

      cy.get('[role="listbox"]')
        .contains(expiredStatus.name)
        .should('not.exist');

      /*
      With instrument assigned
      */
      cy.assignProposalsToInstruments({
        proposalPks: createdProposalPk1,
        instrumentIds: createdInstrumentId1,
      });

      cy.reload();

      // Instrument can be changed
      cy.contains(proposal1.title)
        .parent()
        .should('contain', instrument1.name)
        .find('[data-cy="instrument-dropdown"]')
        .should('exist');

      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="status-dropdown"]')
        .click();

      cy.get('[role="listbox"]').contains(draftStatus.name).should('not.exist');

      // Approved is no longer disabled
      cy.get('[role="listbox"]')
        .contains(approvedStatus.name)
        .should('not.be.disabled');

      cy.get('[role="listbox"]')
        .contains(finishedStatus.name)
        .should('have.attr', 'aria-disabled', 'true');

      cy.get('[role="listbox"]')
        .contains(unsuccessfulStatus.name)
        .should('not.be.disabled');

      cy.get('[role="listbox"]')
        .contains(expiredStatus.name)
        .should('not.exist');
    });

    it('Scientist can only change to specific statuses when the current status is approved', function () {
      cy.changeProposalsStatus({
        proposalPks: createdProposalPk1,
        workflowStatusId: approvedStatus.workflowStatusId as number,
      }).then(() => {
        cy.assignProposalsToInstruments({
          proposalPks: createdProposalPk1,
          instrumentIds: createdInstrumentId1,
        });
      });

      cy.login(scientist1);
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();
      cy.finishedLoading();

      cy.contains(proposal1.title)
        .parent()
        .should('contain', instrument1.name)
        .find('[data-cy="instrument-dropdown"]')
        .should('not.exist');

      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="status-dropdown"]')
        .click();

      cy.get('[role="listbox"]')
        .contains(approvedStatus.name)
        .should('have.class', 'Mui-selected');

      cy.get('[role="listbox"]').contains(draftStatus.name).should('not.exist');

      cy.get('[role="listbox"]')
        .contains(underReviewStatus.name)
        .should('have.attr', 'aria-disabled', 'true');

      cy.get('[role="listbox"]')
        .contains(finishedStatus.name)
        .should('not.be.disabled');

      cy.get('[role="listbox"]')
        .contains(unsuccessfulStatus.name)
        .should('not.be.disabled');

      cy.get('[role="listbox"]')
        .contains(expiredStatus.name)
        .should('not.exist');
    });

    it('Instrument scientist is not able to select a retired instrument for a proposal', function () {
      cy.changeProposalsStatus({
        proposalPks: createdProposalPk1,
        workflowStatusId: underReviewStatus.workflowStatusId as number,
      });

      // Proposal 1 is assigned to instrument 1
      cy.assignProposalsToInstruments({
        proposalPks: createdProposalPk1,
        instrumentIds: createdInstrumentId1,
      });

      // Scientist 1 belongs to technique 1, which only has proposal 1
      cy.login(scientist1);
      cy.changeActiveRole(initialDBData.roles.instrumentScientist);
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();
      cy.finishedLoading();

      // Initially, instrument 1 and instrument 2 are displayed
      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="instrument-dropdown"]')
        .click();
      cy.get('[role="listbox"]').contains(instrument1.name);
      cy.get('[role="listbox"]').contains(instrument2.name);
      cy.get('[role="listbox"]').should('not.contain', instrument3.name);
      cy.get('[role="listbox"]').should('not.contain', instrument4.name);

      // Instrument 1 is removed from technique 1 (e.g. retired)
      cy.removeInstrumentsFromTechnique({
        instrumentIds: createdInstrumentId1,
        techniqueId: createdTechniquePk1,
      });

      cy.reload();
      cy.finishedLoading();

      // Instrument 1 is still displayed because it is the assigned instrument
      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="instrument-dropdown"]')
        .click();
      cy.get('[role="listbox"]').contains(instrument1.name);
      cy.get('[role="listbox"]').contains(instrument2.name);
      cy.get('[role="listbox"]').should('not.contain', instrument3.name);
      cy.get('[role="listbox"]').should('not.contain', instrument4.name);

      // Proposal 1 is assigned to instrument 2
      cy.assignProposalsToInstruments({
        proposalPks: createdProposalPk1,
        instrumentIds: createdInstrumentId2,
      });

      cy.reload();
      cy.finishedLoading();

      // Instrument no longer shows as available for selection
      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="instrument-dropdown"]')
        .click();
      cy.get('[role="listbox"]').contains(instrument2.name);
      cy.get('[role="listbox"]').should('not.contain', instrument1.name);
      cy.get('[role="listbox"]').should('not.contain', instrument3.name);
      cy.get('[role="listbox"]').should('not.contain', instrument4.name);
    });
  });

  describe('Technique proposal experiment creation tests', () => {
    beforeEach(function () {
      cy.getAndStoreFeaturesEnabled().then(() => {
        if (
          !featureFlags.getEnabledFeatures().get(FeatureId.TECHNIQUE_PROPOSALS)
        ) {
          this.skip();
        }
      });
    });

    it('An experiment is created when a scientist approves a technique proposal', function () {
      /*
      Proposal 1 starts in DRAFT, so it must first move to UNDER_REVIEW.
      Then an instrument is assigned and the scientist (who belongs to the
      proposal's technique) approves it.
      */
      cy.changeProposalsStatus({
        proposalPks: createdProposalPk1,
        workflowStatusId: underReviewStatus.workflowStatusId as number,
      }).then(() => {
        cy.assignProposalsToInstruments({
          proposalPks: createdProposalPk1,
          instrumentIds: createdInstrumentId1,
        });
      });

      cy.login(scientist1);
      cy.changeActiveRole(initialDBData.roles.instrumentScientist);
      cy.visit('/TechniqueProposals');
      cy.finishedLoading();

      /*
      Select the APPROVED status for proposal 1 and confirm the change.
      */
      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="status-dropdown"]')
        .click();

      cy.get('[role="listbox"]').contains(approvedStatus.name).click();

      cy.get('[data-cy="confirm-ok"]').click();
      cy.notification({ variant: 'success', text: 'successfully' });
      cy.finishedLoading();

      // The proposal is now shown as approved
      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="status-dropdown"]')
        .should('have.text', approvedStatus.name);

      /*
      An experiment should have been created for the approved proposal.
      Its scheduledEventId is null, so it is identified by the proposal it
      references (the only experiment for this proposal).
      */
      cy.getExperiments().then(({ allExperiments }) => {
        const experiments = allExperiments?.experiments ?? [];

        const proposalExperiments = experiments.filter(
          (experiment) => experiment.proposalPk === createdProposalPk1
        );

        expect(proposalExperiments).to.have.lengthOf(1);

        const experiment = proposalExperiments[0];

        expect(experiment.scheduledEventId).to.eq(null);
        expect(experiment.instrumentId).to.eq(createdInstrumentId1);
        expect(experiment.localContactId).to.eq(null);
        expect(experiment.status).to.eq('DRAFT');

        // startsAt should be the current date and endsAt one year later
        const startsAt = new Date(experiment.startsAt);
        const endsAt = new Date(experiment.endsAt);
        const now = new Date();

        // Allow a small margin so the test is not flaky across second boundaries
        expect(startsAt.getTime()).to.be.at.least(now.getTime() - 60000);
        expect(startsAt.getTime()).to.be.at.most(now.getTime() + 60000);

        // endsAt should be exactly one year after startsAt
        const oneYearLater = new Date(startsAt);
        oneYearLater.setFullYear(startsAt.getFullYear() + 1);
        expect(
          Math.abs(endsAt.getTime() - oneYearLater.getTime())
        ).to.be.lessThan(60000);
      });
    });

    it('No experiment is created when a scientist rejects a technique proposal', function () {
      /*
      Proposal 1 must move to UNDER_REVIEW first, then an instrument is
      assigned. The scientist marks it unsuccessful instead of approving it,
      so no experiment should be created.
      */
      cy.changeProposalsStatus({
        proposalPks: createdProposalPk1,
        workflowStatusId: underReviewStatus.workflowStatusId as number,
      }).then(() => {
        cy.assignProposalsToInstruments({
          proposalPks: createdProposalPk1,
          instrumentIds: createdInstrumentId1,
        });
      });

      cy.login(scientist1);
      cy.changeActiveRole(initialDBData.roles.instrumentScientist);
      cy.visit('/TechniqueProposals');
      cy.finishedLoading();

      /*
      Select the UNSUCCESSFUL status, which opens a rejection comment modal.
      Submit without adding a comment.
      */
      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="status-dropdown"]')
        .click();

      cy.get('[role="listbox"]').contains(unsuccessfulStatus.name).click();

      cy.get('[data-cy="submit-no-proposal-rejection-comment"]').click();
      cy.get('[data-cy="confirm-ok"]').click();
      cy.finishedLoading();

      cy.contains(proposal1.title)
        .parent()
        .should('contain', unsuccessfulStatus.name);

      /*
      No experiment should exist for the unsuccessful proposal.
      */
      cy.getExperiments().then(({ allExperiments }) => {
        const experiments = allExperiments?.experiments ?? [];

        const proposalExperiments = experiments.filter(
          (experiment) => experiment.proposalPk === createdProposalPk1
        );

        expect(proposalExperiments).to.have.lengthOf(0);
      });
    });

    it('No duplicate experiment is created when a scientist re-approves a technique proposal that already has an experiment', function () {
      /*
      The scientist approves proposal 1 from UNDER_REVIEW, which creates a
      DRAFT experiment. For testing purpose we use the user officer role to move the proposal to
      UNSUCCESSFUL and back to UNDER_REVIEW (the officer path does not
      create experiments), so the scientist can approve it again. Because an
      experiment already exists, the second approval must not create a
      duplicate experiment.
      */
      cy.changeProposalsStatus({
        proposalPks: createdProposalPk1,
        workflowStatusId: underReviewStatus.workflowStatusId as number,
      }).then(() => {
        cy.assignProposalsToInstruments({
          proposalPks: createdProposalPk1,
          instrumentIds: createdInstrumentId1,
        });
      });

      /*
      First approval: creates a DRAFT experiment for the proposal.
      */
      cy.login(scientist1);
      cy.changeActiveRole(initialDBData.roles.instrumentScientist);
      cy.visit('/TechniqueProposals');
      cy.finishedLoading();

      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="status-dropdown"]')
        .click();

      cy.get('[role="listbox"]').contains(approvedStatus.name).click();

      cy.get('[data-cy="confirm-ok"]').click();
      cy.notification({ variant: 'success', text: 'successfully' });
      cy.finishedLoading();

      // The proposal is now shown as approved
      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="status-dropdown"]')
        .should('have.text', approvedStatus.name);

      cy.getExperiments().then(({ allExperiments }) => {
        const experiments = allExperiments?.experiments ?? [];

        const proposalExperiments = experiments.filter(
          (experiment) => experiment.proposalPk === createdProposalPk1
        );

        expect(proposalExperiments).to.have.lengthOf(1);

        const experiment = proposalExperiments[0];

        expect(experiment.scheduledEventId).to.eq(null);
        expect(experiment.instrumentId).to.eq(createdInstrumentId1);
        expect(experiment.status).to.eq('DRAFT');
      });

      /*
      The user officer moves the proposal to UNSUCCESSFUL and back to
      UNDER_REVIEW so the scientist can approve it a second time. The
      instrument stays assigned, so both transitions are allowed.
      */
      cy.changeProposalsStatus({
        proposalPks: createdProposalPk1,
        workflowStatusId: unsuccessfulStatus.workflowStatusId as number,
      }).then(() => {
        cy.changeProposalsStatus({
          proposalPks: createdProposalPk1,
          workflowStatusId: underReviewStatus.workflowStatusId as number,
        });
      });

      /*
      Second approval: the proposal already has an experiment, so no
      duplicate experiment may be created.
      */
      cy.login(scientist1);
      cy.changeActiveRole(initialDBData.roles.instrumentScientist);
      cy.visit('/TechniqueProposals');
      cy.finishedLoading();

      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="status-dropdown"]')
        .click();

      cy.get('[role="listbox"]').contains(approvedStatus.name).click();

      cy.get('[data-cy="confirm-ok"]').click();
      cy.notification({ variant: 'success', text: 'successfully' });
      cy.finishedLoading();

      // The proposal is now shown as approved again
      cy.contains(proposal1.title)
        .parent()
        .find('[data-cy="status-dropdown"]')
        .should('have.text', approvedStatus.name);

      /*
      Only the experiment created by the first approval should exist.
      */
      cy.getExperiments().then(({ allExperiments }) => {
        const experiments = allExperiments?.experiments ?? [];

        const proposalExperiments = experiments.filter(
          (experiment) => experiment.proposalPk === createdProposalPk1
        );

        expect(proposalExperiments).to.have.lengthOf(1);

        const experiment = proposalExperiments[0];

        expect(experiment.scheduledEventId).to.eq(null);
        expect(experiment.instrumentId).to.eq(createdInstrumentId1);
        expect(experiment.status).to.eq('DRAFT');
      });
    });
  });

  describe('Technique proposal PDF download tests', () => {
    /*
    These tests run in e2e dependency config despite being technique 
    proposal feature specific, because of an existing issue with STFC 
    mode cannot communicate with the factory.
    */
    beforeEach(function () {
      cy.getAndStoreFeaturesEnabled().then(() => {
        if (!featureFlags.getEnabledFeatures().get(FeatureId.SCHEDULER)) {
          this.skip();
        }
      });
    });

    it('User officer can download any technique proposal', function () {
      cy.login('officer');
      cy.visit('/');
      cy.finishedLoading();

      cy.window().then((win) => {
        const token = win.localStorage.getItem('token');

        if (!token) {
          throw new Error('Token not provided');
        }

        cy.request({
          method: 'GET',
          url: `/download/pdf/proposal/${createdProposalPk4}`,
          headers: {
            authorization: `Bearer ${token}`,
          },
        }).then((response) => {
          expect(response.status).to.eq(200);
        });
      });
    });

    it("Scientist can download technique proposals when they are in one of the proposal's technique", function () {
      cy.updateUserRoles({
        id: scientist1.id,

        roles: [initialDBData.roles.instrumentScientist],
      });

      cy.assignProposalToTechniques({
        proposalPk: createdProposalPk3,
        techniqueIds: [createdTechniquePk3, createdTechniquePk1],
      }).then(() => {
        if (featureFlags.getEnabledFeatures().get(FeatureId.USER_MANAGEMENT)) {
          cy.updateUserRoles({
            id: scientist1.id,
            roles: [initialDBData.roles.instrumentScientist],
          });
        }

        cy.login(scientist1);
        cy.visit('/');
        cy.finishedLoading();

        cy.window().then((win) => {
          const token = win.localStorage.getItem('token');

          if (!token) {
            throw new Error('Token not provided');
          }

          cy.request({
            method: 'GET',
            url: `/download/pdf/proposal/${createdProposalPk3}`,
            headers: {
              authorization: `Bearer ${token}`,
            },
          }).then((response) => {
            expect(response.status).to.eq(200);
          });
        });
      });
    });

    it("Scientist cannot download technique proposals when they are not in the proposal's technique", function () {
      cy.updateUserRoles({
        id: scientist1.id,

        roles: [initialDBData.roles.instrumentScientist],
      });

      cy.login(scientist1);
      cy.visit('/');
      cy.finishedLoading();

      cy.window().then((win) => {
        const token = win.localStorage.getItem('token');

        if (!token) {
          throw new Error('Token not provided');
        }

        cy.request({
          method: 'GET',
          url: `/download/pdf/proposal/${createdProposalPk3}`,
          headers: {
            authorization: `Bearer ${token}`,
          },
          failOnStatusCode: false,
        }).then((response) => {
          expect(response.status).to.eq(500);
        });
      });
    });
  });

  describe('Technique proposal tags tests', () => {
    beforeEach(function () {
      cy.getAndStoreFeaturesEnabled().then(() => {
        if (
          !featureFlags.getEnabledFeatures().get(FeatureId.TECHNIQUE_PROPOSALS)
        ) {
          this.skip();
        }
      });
    });

    it('Base User Officer role can see all call filter options', () => {
      cy.createCall({
        shortCode: 'untagged call',
        cycleComment: 'This is cycle comment',
        allocationTimeUnit: AllocationTimeUnits.DAY,
        endCall: DateTime.fromJSDate(faker.date.future()),
        endCycle: DateTime.fromJSDate(faker.date.future()),
        endNotify: DateTime.fromJSDate(faker.date.future()),
        endReview: DateTime.fromJSDate(faker.date.future()),
        proposalWorkflowId: initialDBData.workflows.defaultWorkflow.id,
        startCall: DateTime.fromJSDate(faker.date.past()),
        startCycle: DateTime.fromJSDate(faker.date.past()),
        startNotify: DateTime.fromJSDate(faker.date.past()),
        startReview: DateTime.fromJSDate(faker.date.past()),
        templateId: initialDBData.template.id,
      }).then((result) =>
        cy.updateCall({
          id: result.createCall.id,
          proposalWorkflowId: callWorkflowId,
        })
      );

      cy.login('officer');
      cy.changeActiveRole(initialDBData.roles.userOfficer);
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();

      cy.get('[data-cy="call-filter"]').click();
      cy.get('[role="listbox"]').contains('untagged call');
      cy.get('[role="listbox"]').contains('call 1');
    });

    it('Base User Officer role can see all technique filter options', () => {
      cy.login('officer');
      cy.changeActiveRole(initialDBData.roles.userOfficer);
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();

      cy.get('[data-cy="technique-filter"]').click();
      cy.get('[role="listbox"]').contains(technique1.name);
      cy.get('[role="listbox"]').contains(technique2.name);
      cy.get('[role="listbox"]').contains(technique3.name);
      cy.get('[role="listbox"]').contains(technique4.name);
      cy.get('[role="listbox"]').contains(technique5.name);
    });

    it('Base User Officer role can see all instrument filter options', () => {
      cy.login('officer');
      cy.changeActiveRole(initialDBData.roles.userOfficer);
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();

      //the call dropdown will default to a call with no proposals
      cy.get('[data-cy="call-filter"]').click();
      cy.get('[role="listbox"]').contains('All').click();
      cy.finishedLoading();

      cy.get('[data-cy="instrument-filter"]').click();
      cy.get('[role="listbox"]').contains(instrument1.name);
      cy.get('[role="listbox"]').contains(instrument2.name);
      cy.get('[role="listbox"]').contains(instrument3.name);
      cy.get('[role="listbox"]').contains(instrument4.name);
      cy.get('[role="listbox"]').contains(instrument5.name);
    });

    it('Base User Officer role can see all proposals', () => {
      cy.login('officer');
      cy.changeActiveRole(initialDBData.roles.userOfficer);
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();

      //the call dropdown will default to a call with no proposals
      cy.get('[data-cy="call-filter"]').click();
      cy.get('[role="listbox"]').contains('All').click();
      cy.finishedLoading();

      cy.contains(proposal1.title);
      cy.contains(proposal2.title);
      cy.contains(proposal3.title);
      cy.should('not.contain', proposal4.title);
      cy.contains(proposal5.title);
    });

    it('Derived User Officer role can only see appropriately tagged call filter options', () => {
      cy.createCall({
        shortCode: 'untagged call',
        cycleComment: 'This is cycle comment',
        allocationTimeUnit: AllocationTimeUnits.DAY,
        endCall: DateTime.fromJSDate(faker.date.future()),
        endCycle: DateTime.fromJSDate(faker.date.future()),
        endNotify: DateTime.fromJSDate(faker.date.future()),
        endReview: DateTime.fromJSDate(faker.date.future()),
        proposalWorkflowId: initialDBData.workflows.defaultWorkflow.id,
        startCall: DateTime.fromJSDate(faker.date.past()),
        startCycle: DateTime.fromJSDate(faker.date.past()),
        startNotify: DateTime.fromJSDate(faker.date.past()),
        startReview: DateTime.fromJSDate(faker.date.past()),
        templateId: initialDBData.template.id,
      }).then((result) =>
        cy.updateCall({
          id: result.createCall.id,
          proposalWorkflowId: callWorkflowId,
        })
      );

      cy.login('officer');
      cy.changeActiveRole(derivedUserOfficerRoleId);
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();

      cy.get('[data-cy="call-filter"]').click();
      cy.get('[role="listbox"]').contains('untagged call').should('not.exist');
      cy.get('[role="listbox"]').contains('call 1');
    });

    it('Derived User Officer role can only see appropriate technique filter options', () => {
      cy.login('officer');
      cy.changeActiveRole(derivedUserOfficerRoleId);
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();

      cy.get('[data-cy="technique-filter"]').click();
      cy.get('[role="listbox"]').contains(technique1.name);
      cy.get('[role="listbox"]').contains(technique2.name).should('not.exist');
      cy.get('[role="listbox"]').contains(technique3.name).should('not.exist');
      cy.get('[role="listbox"]').contains(technique4.name).should('not.exist');
      cy.get('[role="listbox"]').contains(technique5.name).should('not.exist');
    });

    it('Derived User Officer role can only see appropriately tagged instrument filter options', () => {
      cy.login('officer');
      cy.changeActiveRole(derivedUserOfficerRoleId);
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();

      cy.get('[data-cy="call-filter"]').click();
      cy.get('[role="listbox"]').contains('All').click();
      cy.finishedLoading();

      cy.get('[data-cy="instrument-filter"]').click();
      cy.get('[role="listbox"]').contains(instrument1.name);
      cy.get('[role="listbox"]').contains(instrument2.name).should('not.exist');
      cy.get('[role="listbox"]').contains(instrument3.name).should('not.exist');
      cy.get('[role="listbox"]').contains(instrument4.name).should('not.exist');
      cy.get('[role="listbox"]').contains(instrument5.name).should('not.exist');
    });

    it('Derived User Officer role can only see appropriate tagged proposals', () => {
      cy.login('officer');
      cy.changeActiveRole(derivedUserOfficerRoleId);
      cy.visit('/');
      cy.finishedLoading();

      cy.contains('Technique Proposals').click();

      cy.contains(proposal1.title);
      cy.should('not.contain', proposal2.title);
      cy.should('not.contain', proposal3.title);
      cy.should('not.contain', proposal4.title);
      cy.should('not.contain', proposal5.title);
    });
  });
});
