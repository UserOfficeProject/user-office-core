/* eslint-disable @typescript-eslint/no-explicit-any */
import { logger } from '@user-office-software/duo-logger';
import sanitizeHtml from 'sanitize-html';
import { container } from 'tsyringe';

import { Tokens } from '../config/Tokens';
import { EventLogsDataSource } from '../datasources/EventLogsDataSource';
import { FapDataSource } from '../datasources/FapDataSource';
import { InstrumentDataSource } from '../datasources/InstrumentDataSource';
import { ProposalDataSource } from '../datasources/ProposalDataSource';
import { StatusDataSource } from '../datasources/StatusDataSource';
import { TechniqueDataSource } from '../datasources/TechniqueDataSource';
import { ApplicationEvent } from '../events/applicationEvents';
import { Event } from '../events/event.enum';
import { Fap } from '../models/Fap';

export default function createLoggingHandler() {
  const eventLogsDataSource = container.resolve<EventLogsDataSource>(
    Tokens.EventLogsDataSource
  );

  const statusDataSource = container.resolve<StatusDataSource>(
    Tokens.StatusDataSource
  );
  const instrumentDataSource = container.resolve<InstrumentDataSource>(
    Tokens.InstrumentDataSource
  );
  const fapDataSource = container.resolve<FapDataSource>(Tokens.FapDataSource);

  const techniqueDataSource = container.resolve<TechniqueDataSource>(
    Tokens.TechniqueDataSource
  );

  const proposalDataSource = container.resolve<ProposalDataSource>(
    Tokens.ProposalDataSource
  );

  // Handler that logs every mutation wrapped with the event bus event to logger and event_logs table.
  return async function loggingHandler(event: ApplicationEvent) {
    // remove base64 encoded img tags from event to prevent message flood in event_logs table and standard output
    const json =
      event.type == Event.TOPIC_ANSWERED
        ? sanitizeHtml(JSON.stringify(event), {
            allowedTags: sanitizeHtml.defaults.allowedTags.filter(
              (tag: string) => tag !== 'img'
            ),
          })
        : JSON.stringify(event);

    logger.logInfo('An event was triggered', { json });

    // NOTE: If the event is rejection than log that in the database as well. Later we will be able to see all errors that happened.
    if (event.isRejection) {
      await eventLogsDataSource.set(
        event.loggedInUserId,
        event.type,
        json,
        'error'
      );

      return;
    }

    // NOTE: We need to have custom checks for events where response is not standard one.
    try {
      switch (event.type) {
        case Event.PROPOSAL_CO_PROPOSER_INVITE_ACCEPTED: {
          const { invite, proposalPKey } = event;

          await eventLogsDataSource.set(
            event.loggedInUserId,
            event.type,
            json,
            proposalPKey.toString(),
            `Co-proposer invite issued to ${invite.email} accepted by userId ${event.loggedInUserId}`,
            event.impersonatingUserId
          );

          break;
        }
        case Event.PROPOSAL_CO_PROPOSER_INVITE_SENT: {
          const { invite, proposalPKey } = event;

          eventLogsDataSource.set(
            event.loggedInUserId,
            event.type,
            json,
            proposalPKey.toString(),
            `Co-proposer invite issued to ${invite.email} by userId ${event.loggedInUserId}`,
            event.impersonatingUserId
          );

          break;
        }
        case Event.PROPOSAL_DATA_ACCESS_INVITE_SENT: {
          const { invite, proposalPKey } = event;

          eventLogsDataSource.set(
            event.loggedInUserId,
            event.type,
            json,
            proposalPKey.toString(),
            `Data access invite issued to ${invite.email} by userId ${event.loggedInUserId}`,
            event.impersonatingUserId
          );

          break;
        }
        case Event.PROPOSAL_DATA_ACCESS_INVITE_ACCEPTED: {
          const { invite, proposalPKey } = event;

          await eventLogsDataSource.set(
            event.loggedInUserId,
            event.type,
            json,
            proposalPKey.toString(),
            `Data access invite issued to ${invite.email} accepted by userId ${event.loggedInUserId}`,
            event.impersonatingUserId
          );

          break;
        }
        case Event.PROPOSAL_VISIT_REGISTRATION_INVITE_SENT: {
          const { invite, proposalPKey: proposalPk } = event;

          eventLogsDataSource.set(
            event.loggedInUserId,
            event.type,
            json,
            proposalPk.toString(),
            `Visit invite issued to ${invite.email} by userId ${event.loggedInUserId}`,
            event.impersonatingUserId
          );

          break;
        }
        case Event.PROPOSAL_VISIT_REGISTRATION_INVITE_ACCEPTED: {
          const { invite, proposalPKey } = event;

          await eventLogsDataSource.set(
            event.loggedInUserId,
            event.type,
            json,
            proposalPKey.toString(),
            `Visit invite sent to ${invite.email} accepted by userId ${event.loggedInUserId}`,
            event.impersonatingUserId
          );

          break;
        }

        case Event.PROPOSAL_INSTRUMENTS_SELECTED: {
          await Promise.all(
            event.instrumentshasproposals.proposalPks.map(
              async (proposalPk: number) => {
                const instruments =
                  await instrumentDataSource.getInstrumentsByProposalPk(
                    proposalPk
                  );

                const description = `Selected instruments: ${instruments
                  ?.map((instrument) => instrument.name)
                  .join(', ')}`;

                return eventLogsDataSource.set(
                  event.loggedInUserId,
                  event.type,
                  json,
                  proposalPk.toString(),
                  description,
                  event.impersonatingUserId
                );
              }
            )
          );
          break;
        }
        case Event.PROPOSAL_FAPS_SELECTED: {
          await Promise.all(
            event.proposalpks.proposalPks.map(async (proposalPk: number) => {
              const faps = await fapDataSource.getFapsByProposalPk(proposalPk);

              const description = `Selected FAPs: ${faps
                ?.map((fap) => fap.code)
                .join(', ')}`;

              return eventLogsDataSource.set(
                event.loggedInUserId,
                event.type,
                json,
                proposalPk.toString(),
                description,
                event.impersonatingUserId
              );
            })
          );
          break;
        }
        case Event.PROPOSAL_FAPS_REMOVED: {
          const removedFapIdsByProposal = new Map<number, number[]>();

          event.array.forEach((fapProposal) => {
            if (!fapProposal.fapId) {
              return;
            }

            const removedFapIds =
              removedFapIdsByProposal.get(fapProposal.proposalPk) || [];

            if (!removedFapIds.includes(fapProposal.fapId)) {
              removedFapIds.push(fapProposal.fapId);
            }

            removedFapIdsByProposal.set(fapProposal.proposalPk, removedFapIds);
          });

          await Promise.all(
            [...removedFapIdsByProposal.entries()].map(
              async ([proposalPk, removedFapIds]) => {
                const fapCodes = (
                  await Promise.all(
                    removedFapIds.map((fapId) => fapDataSource.getFap(fapId))
                  )
                )
                  .filter((fap): fap is Fap => !!fap)
                  .map((fap) => fap.code);

                const description = fapCodes.length
                  ? `Removed from ${fapCodes.join(', ')}`
                  : 'Removed from FAP';

                return eventLogsDataSource.set(
                  event.loggedInUserId,
                  event.type,
                  json,
                  proposalPk.toString(),
                  description,
                  event.impersonatingUserId
                );
              }
            )
          );
          break;
        }
        case Event.PROPOSAL_STATUS_CHANGED_BY_USER:
          await Promise.all(
            event.proposals.proposals.map(async (proposal) => {
              const proposalStatus =
                await statusDataSource.getStatusByWorkflowStatusId(
                  proposal.workflowStatusId
                );

              const description = `Status changed to: ${proposalStatus?.name}`;

              return eventLogsDataSource.set(
                event.loggedInUserId,
                event.type,
                json,
                proposal.primaryKey.toString(),
                description,
                event.impersonatingUserId
              );
            })
          );
          break;
        case Event.EXPERIMENT_SAFETY_STATUS_CHANGED_BY_USER:
          await Promise.all(
            event.array.map(async (experimentSafety) => {
              const experimentStatus =
                await statusDataSource.getStatusByWorkflowStatusId(
                  experimentSafety.workflowStatusId
                );

              const description = `Status changed to: ${experimentStatus?.name}`;

              return eventLogsDataSource.set(
                event.loggedInUserId,
                event.type,
                json,
                experimentSafety.experimentPk.toString(),
                description,
                event.impersonatingUserId
              );
            })
          );
          break;
        case Event.PROPOSAL_FAP_MEETING_INSTRUMENT_SUBMITTED:
        case Event.PROPOSAL_FAP_MEETING_INSTRUMENT_UNSUBMITTED:
          const [instrumentId] = event.instrumentshasproposals.instrumentIds;
          const instrument =
            await instrumentDataSource.getInstrument(instrumentId);

          let description = `Submitted instrument: ${instrument?.name}`;
          if (
            event.type === Event.PROPOSAL_FAP_MEETING_INSTRUMENT_UNSUBMITTED
          ) {
            description = `Unsubmitted instrument: ${instrument?.name}`;
          }

          await Promise.all(
            event.instrumentshasproposals.proposalPks.map(
              async (proposalPk) => {
                return eventLogsDataSource.set(
                  event.loggedInUserId,
                  event.type,
                  json,
                  proposalPk.toString(),
                  description,
                  event.impersonatingUserId
                );
              }
            )
          );

          break;
        case Event.PROPOSAL_ALL_FAP_MEETING_INSTRUMENT_SUBMITTED: {
          const instrumentIds = event.instrumentshasproposals.instrumentIds;
          const instruments =
            await instrumentDataSource.getInstrumentsByIds(instrumentIds);

          const description = `Submitted instrument${instruments.length > 1 ? 's' : ''}: ${instruments?.map((i) => i.name).join(', ')}`;

          await Promise.all(
            event.instrumentshasproposals.proposalPks.map(
              async (proposalPk) => {
                return eventLogsDataSource.set(
                  event.loggedInUserId,
                  event.type,
                  json,
                  proposalPk.toString(),
                  description,
                  event.impersonatingUserId
                );
              }
            )
          );

          break;
        }
        case Event.PROPOSAL_FAP_MEETING_SAVED:
        case Event.PROPOSAL_FAP_MEETING_RANKING_OVERWRITTEN:
        case Event.PROPOSAL_FAP_MEETING_REORDER:
          await eventLogsDataSource.set(
            event.loggedInUserId,
            event.type,
            json,
            event.fapmeetingdecision.proposalPk.toString()
          );
          break;
        case Event.TOPIC_ANSWERED:
          await eventLogsDataSource.set(
            event.loggedInUserId,
            event.type,
            json,
            event.array.at(0)?.questionaryId.toString() ??
              'Questionary ID not found'
          );
          break;
        case Event.INSTRUMENTS_REMOVED_FROM_TECHNIQUE:
          {
            let description = '';
            if (event.boolean && event.inputArgs) {
              const obj = JSON.parse(event.inputArgs);
              const instruments =
                await instrumentDataSource.getInstrumentsByIds(
                  obj[0].instrumentIds
                );

              const technique = await techniqueDataSource.getTechnique(
                obj[0].techniqueId
              );

              description = `Selected instruments: ${instruments?.map((instrument) => instrument.name).join(', ')} is removed from technique: ${technique?.name}`;

              await eventLogsDataSource.set(
                event.loggedInUserId,
                event.type,
                json,
                obj[0].techniqueId,
                description,
                event.impersonatingUserId
              );
            }
          }
          break;
        case Event.INSTRUMENTS_ASSIGNED_TO_TECHNIQUE:
          {
            let description = '';
            if (event.boolean && event.inputArgs) {
              const obj = JSON.parse(event.inputArgs);
              const instruments =
                await instrumentDataSource.getInstrumentsByIds(
                  obj[0].instrumentIds
                );

              const technique = await techniqueDataSource.getTechnique(
                obj[0].techniqueId
              );

              description = `Selected instruments: ${instruments?.map((instrument) => instrument.name).join(', ')} is attached to technique: ${technique?.name}`;

              await eventLogsDataSource.set(
                event.loggedInUserId,
                event.type,
                json,
                obj[0].techniqueId,
                description,
                event.impersonatingUserId
              );
            }
          }
          break;
        case Event.PROPOSAL_ASSIGNED_TO_TECHNIQUES:
          {
            let description = '';
            if (event.boolean && event.inputArgs) {
              const obj = JSON.parse(event.inputArgs);
              const techniques = await techniqueDataSource.getTechniquesByIds(
                obj[0].techniqueIds
              );

              const proposal = await proposalDataSource.get(obj[0].proposalPk);

              description = `Selected techniques: ${techniques?.map((technique) => technique.name).join(', ')} is attached to proposal: ${proposal?.proposalId}`;

              await eventLogsDataSource.set(
                event.loggedInUserId,
                event.type,
                json,
                obj[0].proposalPk,
                description,
                event.impersonatingUserId
              );
            }
          }
          break;

        case Event.VISIT_REGISTRATION_APPROVED:
          {
            if (event.visitregistration) {
              const description = 'Visit registration approved';
              await eventLogsDataSource.set(
                event.loggedInUserId,
                event.type,
                json,
                event.visitregistration.visitId.toString(),
                description,
                event.impersonatingUserId
              );
            }
          }
          break;
        case Event.VISIT_REGISTRATION_CANCELLED:
          {
            if (event.visitregistration) {
              const description = 'Visit registration cancelled';
              await eventLogsDataSource.set(
                event.loggedInUserId,
                event.type,
                json,
                event.visitregistration.visitId.toString(),
                description,
                event.impersonatingUserId
              );
            }
          }
          break;
        case Event.DATA_ACCESS_USERS_UPDATED:
          {
            const description = 'Data access users updated';
            await eventLogsDataSource.set(
              event.loggedInUserId,
              event.type,
              json,
              event.proposalPKey.toString(),
              description,
              event.impersonatingUserId
            );
          }
          break;
        default: {
          let changedObjectId: number;
          if (typeof (event as any)[event.key]?.primaryKey === 'number') {
            changedObjectId = (event as any)[event.key].primaryKey;
          } else if (
            typeof (event as any)[event.key]?.proposalPk === 'number'
          ) {
            changedObjectId = (event as any)[event.key].proposalPk;
          } else if (
            typeof (event as any)[event.key]?.experimentPk === 'number'
          ) {
            changedObjectId = (event as any)[event.key].experimentPk;
          } else {
            changedObjectId = (event as any)[event.key]?.id;
          }

          if (!changedObjectId) {
            logger.logWarn(
              `Unable to determine changed object ID for event ${event.type}`,
              { event }
            );

            return;
          }
          const description = event.description || '';

          await eventLogsDataSource.set(
            event.loggedInUserId,
            event.type,
            json,
            changedObjectId.toString(),
            description,
            event.impersonatingUserId
          );
          break;
        }
      }
    } catch (error) {
      logger.logException(`Error handling logs for event ${event.type}`, error);
    }
  };
}

export const createSkipLoggingHandler = () => {
  return async function skipLoggingHandler(event: ApplicationEvent) {
    logger.logInfo('Skip logging event', { type: event.type });
  };
};
