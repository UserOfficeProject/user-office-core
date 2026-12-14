/* eslint-disable quotes */
import { dateQuestionValidationSchema } from '@user-office-software/duo-validation';
import { GraphQLError } from 'graphql';
import { DateTime } from 'luxon';

import { DateConfig } from '../../resolvers/types/FieldConfig';
import { QuestionFilterCompareOperator } from '../Questionary';
import { SettingsId } from '../Settings';
import { DataType, QuestionTemplateRelation } from '../Template';
import { Question } from './QuestionRegistry';
import { formatAnswerDate } from './utils/formatAnswerDate';

export const dateDefinition: Question<DataType.DATE> = {
  dataType: DataType.DATE,
  getAnswerAsText: async ({ value, config }) => {
    if (!value) {
      return null;
    }

    return formatAnswerDate(
      value,
      (config as DateConfig).includeTime
        ? SettingsId.DATE_TIME_FORMAT
        : SettingsId.DATE_FORMAT
    );
  },
  validate: (field: QuestionTemplateRelation, value: Date | null) => {
    if (field.question.dataType !== DataType.DATE) {
      throw new GraphQLError('DataType should be DATE');
    }

    return dateQuestionValidationSchema(field).isValid(value);
  },
  createBlankConfig: (): DateConfig => {
    const config = new DateConfig();
    config.small_label = '';
    config.required = false;
    config.tooltip = '';
    config.includeTime = false;
    config.readPermissions = [];

    return config;
  },
  getDefaultAnswer: (relation: QuestionTemplateRelation) =>
    (relation.config as DateConfig).defaultDate || null,
  filterQuery: (queryBuilder, filter) => {
    const value = JSON.parse(filter.value).value;
    // NOTE: For exact comparison we need to use like interval of whole day because for now filter works only with date without time.
    const valuePlusOneDay = DateTime.fromISO(value, { zone: 'utc' })
      .plus({ day: 1 })
      .toISO();

    switch (filter.compareOperator) {
      case QuestionFilterCompareOperator.EQUALS:
        return queryBuilder
          .andWhereRaw("(answer->>'value')::timestamp >= (?)::timestamp", value)
          .andWhereRaw(
            "(answer->>'value')::timestamp < (?)::timestamp",
            valuePlusOneDay
          );
      case QuestionFilterCompareOperator.GREATER_THAN:
        return queryBuilder.andWhereRaw(
          "(answer->>'value')::timestamp > (?)::timestamp",
          value
        );
      case QuestionFilterCompareOperator.LESS_THAN:
        return queryBuilder.andWhereRaw(
          "(answer->>'value')::timestamp < (?)::timestamp",
          value
        );
      default:
        throw new GraphQLError(
          `Unsupported comparator for TextInput ${filter.compareOperator}`
        );
    }
  },
};
