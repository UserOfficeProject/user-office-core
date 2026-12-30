import { logger } from '@user-office-software/duo-logger';
import { GraphQLError } from 'graphql';
import * as _ from 'lodash';
import { container, inject, injectable } from 'tsyringe';

import { QuestionaryAuthorization } from '../auth/QuestionaryAuthorization';
import { UserAuthorization } from '../auth/UserAuthorization';
import { Tokens } from '../config/Tokens';
import { GenericTemplateDataSource } from '../datasources/GenericTemplateDataSource';
import { ProposalDataSource } from '../datasources/ProposalDataSource';
import { QuestionaryDataSource } from '../datasources/QuestionaryDataSource';
import { TemplateDataSource } from '../datasources/TemplateDataSource';
import { Authorized, EventBus } from '../decorators';
import { Event } from '../events/event.enum';
import {
  isMatchingConstraints,
  transformAnswerValueIfNeeded,
} from '../models/ProposalModelFunctions';
import { AnswerBasic } from '../models/Questionary';
import { getQuestionDefinition } from '../models/questionTypes/QuestionRegistry';
import { rejection } from '../models/Rejection';
import { DataType } from '../models/Template';
import { UserJWT, UserWithRole } from '../models/User';
import {
  AnswerInput,
  AnswerTopicArgs,
} from '../resolvers/mutations/AnswerTopicMutation';
import { CreateQuestionaryArgs } from '../resolvers/mutations/CreateQuestionaryMutation';
import { UpdateAnswerArgs } from '../resolvers/mutations/UpdateAnswerMutation';
import { SubTemplateConfig } from '../resolvers/types/FieldConfig';

@injectable()
export default class QuestionaryMutations {
  private questionaryAuth = container.resolve(QuestionaryAuthorization);

  constructor(
    @inject(Tokens.QuestionaryDataSource)
    private dataSource: QuestionaryDataSource,
    @inject(Tokens.TemplateDataSource)
    private templateDataSource: TemplateDataSource,
    @inject(Tokens.GenericTemplateDataSource)
    private genericTemplateDataSource: GenericTemplateDataSource,
    @inject(Tokens.ProposalDataSource)
    private proposalDataSource: ProposalDataSource,
    @inject(Tokens.UserAuthorization) private userAuth: UserAuthorization
  ) {}

  async cleanUpAnswers(
    templateId: number,
    questionaryId: number,
    topicId: number,
    allTopicAnswers: AnswerInput[],
    questionsToDelete: string[],
    agent: UserWithRole | null
  ) {
    const templateSteps =
      await this.templateDataSource.getTemplateSteps(templateId);
    const stepQuestions = templateSteps.find(
      (step) => step.topic.id === topicId
    )?.fields;
    if (stepQuestions === undefined) {
      logger.logError('Expected to find step, but was not found', {
        templateId,
        questionaryId,
        topicId,
      });
      throw new GraphQLError('Expected to find step, but was not found');
    }

    const genericTemplateQuestions = stepQuestions.filter(
      (step) => step.question.dataType == DataType.GENERIC_TEMPLATE
    );

    if (genericTemplateQuestions.length > 0) {
      // Confirm dependency with dependency condition
      const unsatisfiedDependencyQues = genericTemplateQuestions.filter(
        (genericTemplateQues) => {
          const notSatisfiedQuestions = genericTemplateQues.dependencies.filter(
            (dependency) => {
              const answer = allTopicAnswers.find(
                (answer) => answer.questionId === dependency.dependencyId
              );

              if (answer) {
                const { value } = JSON.parse(answer.value);
                if (value[0] !== dependency.condition.params) {
                  return true;
                }
              }
            }
          );

          if (notSatisfiedQuestions.length !== 0) {
            return true;
          }
        }
      );

      for (const subTemplateQues of unsatisfiedDependencyQues) {
        const config = subTemplateQues.config as SubTemplateConfig;
        await this.deleteSubTemplatesAnswers(
          subTemplateQues.question.id,
          config.templateId,
          questionaryId,
          agent
        );
      }
    }

    await this.dataSource.deleteAnswers(questionaryId, questionsToDelete);
  }

  async deleteSubTemplatesAnswers(
    questionId: string,
    genericTemplateId: number | null,
    questionaryId: number,
    agent: UserWithRole | null
  ): Promise<void> {
    if (!genericTemplateId) {
      return;
    }

    const proposal = (
      await this.proposalDataSource.getProposals({
        questionaryIds: [questionaryId],
      })
    ).proposals[0];

    const genericTemplates =
      await this.genericTemplateDataSource.getGenericTemplates({
        filter: {
          questionId: questionId,
          proposalPk: proposal?.primaryKey,
        },
      });

    if (!genericTemplates) {
      return;
    }

    const templateSteps =
      await this.templateDataSource.getTemplateSteps(genericTemplateId);
    const genericTemplateStepQuestions = templateSteps.flatMap(
      (step) => step.fields
    );

    if (!genericTemplateStepQuestions) {
      return;
    }

    const genericTemplateQuestionIds = genericTemplateStepQuestions.map(
      (question) => question.question.id
    );

    if (!genericTemplateQuestionIds) {
      return;
    }

    for (const genericTemplate of genericTemplates) {
      await this.dataSource.deleteAnswers(
        genericTemplate.questionaryId,
        genericTemplateQuestionIds
      );
      await this.genericTemplateDataSource.delete(genericTemplate.id);
    }
  }

  @Authorized()
  @EventBus(Event.TOPIC_ANSWERED)
  async answerTopic(agent: UserWithRole | null, args: AnswerTopicArgs) {
    const { questionaryId, topicId, answers, isPartialSave } = args;

    const questionary = await this.dataSource.getQuestionary(questionaryId);
    if (!questionary) {
      return rejection(
        'Can not answer topic because questionary does not exist',
        { questionaryId }
      );
    }
    const template = await this.templateDataSource.getTemplate(
      questionary.templateId
    );
    if (!template) {
      return rejection(
        'Can not answer questionary because the template is missing',
        { questionary }
      );
    }

    const hasRights =
      this.userAuth.isApiToken(agent) ||
      (await this.questionaryAuth.hasWriteRights(agent, questionaryId));
    if (!hasRights) {
      return rejection(
        'Can not answer topic because of insufficient permissions',
        { agent, args }
      );
    }

    const currentAnswers = (
      await this.dataSource.getQuestionarySteps(questionaryId)
    ).find((step) => step.topic.id === topicId)?.fields;

    const hasQuestionReadPermission = (questionField: {
      config: { readPermissions: string[] };
    }) =>
      this.userAuth.isApiToken(agent) ||
      questionField.config.readPermissions.length === 0 ||
      questionField.config.readPermissions.includes(
        agent?.currentRole?.shortCode ?? ''
      );

    const unauthorizedSubmittedAnswer = answers.find((submittedAnswer) => {
      const currentAnswer = currentAnswers?.find(
        (answer) => answer.question.id === submittedAnswer.questionId
      );

      return currentAnswer == null || !hasQuestionReadPermission(currentAnswer);
    });

    if (unauthorizedSubmittedAnswer) {
      return rejection(
        'Can not answer topic because the question is not part of the topic or permissions are insufficient',
        { agent, answer: unauthorizedSubmittedAnswer }
      );
    }

    const missingReadableAnswers = currentAnswers?.filter(
      (currentAnswer) =>
        hasQuestionReadPermission(currentAnswer) &&
        !answers.some(
          (submittedAnswer) =>
            submittedAnswer.questionId === currentAnswer.question.id
        )
    );

    const answersToUpdate = answers.filter((answer) => {
      const oldAnswer = currentAnswers?.find(
        (old) => old.question.id === answer.questionId
      );

      return !_.isEqual(oldAnswer?.value, JSON.parse(answer.value).value);
    });

    if (args.editStartTime !== undefined) {
      const oldEditedAnswers = currentAnswers?.filter((oldAnswer) => {
        const newAnswer = answers.find(
          (answer) => answer.questionId === oldAnswer.question.id
        );

        if (!newAnswer) {
          return false;
        }

        return (
          oldAnswer.lastEdited &&
          (args.editStartTime as Date) < oldAnswer.lastEdited &&
          !_.isEqual(oldAnswer?.value, JSON.parse(newAnswer.value).value)
        );
      });

      if (oldEditedAnswers && oldEditedAnswers.length > 0) {
        return rejection(
          'Can not answer topic because the answers have been edited by another user',
          {
            questionaryId,
            topicId,
            answers,
            conflictingAnswers: oldEditedAnswers,
          }
        );
      }
    }

    await this.cleanUpAnswers(
      template.templateId,
      questionaryId,
      topicId,
      answers,
      answersToUpdate
        .map((a) => a.questionId)
        .concat(missingReadableAnswers?.map((a) => a.question.id) || []),
      agent
    );

    const updatedAnswers: AnswerBasic[] = [];
    for (const answer of answers) {
      if (answer.value !== undefined) {
        const questionTemplateRelation =
          await this.templateDataSource.getQuestionTemplateRelation(
            answer.questionId,
            questionary.templateId
          );
        if (!questionTemplateRelation) {
          return rejection(
            'Can not answer topic because could not find QuestionTemplateRelation',
            {
              questionId: answer.questionId,
              templateId: questionary.templateId,
            }
          );
        }

        if (!hasQuestionReadPermission(questionTemplateRelation)) {
          return rejection(
            'Can not answer topic because of insufficient question permissions',
            { agent, answer }
          );
        }
        const { value, ...parsedAnswerRest } = JSON.parse(answer.value);
        if (
          (!isPartialSave ||
            (questionTemplateRelation.question.dataType ===
              DataType.FILE_UPLOAD &&
              value != null &&
              value.length > 0)) &&
          !(await isMatchingConstraints(questionTemplateRelation, value))
        ) {
          return rejection(
            'The input to "' +
              questionTemplateRelation.question.question +
              '" is not satisfying a constraint. Please enter a valid input.',
            { answer, questionTemplateRelation }
          );
        }

        const transformedValue = transformAnswerValueIfNeeded(
          questionTemplateRelation,
          value
        );
        if (transformedValue !== undefined) {
          answer.value = JSON.stringify({
            value: transformedValue,
            ...parsedAnswerRest,
          });
        }

        const definition = getQuestionDefinition(
          questionTemplateRelation.question.dataType
        );

        if (definition.onBeforeSave) {
          definition.onBeforeSave(
            questionaryId,
            questionTemplateRelation,
            answer
          );
        }

        const updatedAnswer = await this.dataSource.updateAnswer(
          questionaryId,
          answer.questionId,
          answer.value
        );

        if (updatedAnswer) {
          updatedAnswers.push(updatedAnswer);
        }
      }
    }
    if (!isPartialSave) {
      await this.dataSource.updateTopicCompleteness(
        questionaryId,
        topicId,
        true
      );
    }

    return updatedAnswers;
  }

  @Authorized()
  async updateAnswer(agent: UserWithRole | null, args: UpdateAnswerArgs) {
    const hasRights = await this.questionaryAuth.hasWriteRights(
      agent,
      args.questionaryId
    );
    if (!hasRights) {
      return rejection(
        'Can not update answer because of insufficient permissions',
        { args, agent }
      );
    }

    return this.dataSource
      .updateAnswer(
        args.questionaryId,
        args.answer.questionId,
        args.answer.value
      )
      .catch((error) => {
        return rejection('Failed to update answer', { args }, error);
      });
  }

  @Authorized()
  async create(agent: UserJWT | null, args: CreateQuestionaryArgs) {
    return this.dataSource.create(agent!.id, args.templateId).catch((error) => {
      return rejection('Failed to create questionary', { args }, error);
    });
  }
}
