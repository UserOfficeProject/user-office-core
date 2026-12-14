import { GraphQLError } from 'graphql';
import * as yup from 'yup';

import { DateTimeRangeConfig } from '../../resolvers/types/FieldConfig';
import { SettingsId } from '../Settings';
import { DataType, QuestionTemplateRelation } from '../Template';
import { Question } from './QuestionRegistry';
import { formatAnswerDate } from './utils/formatAnswerDate';

export const dateTimeRangeDefinition: Question<DataType.DATE_TIME_RANGE> = {
  dataType: DataType.DATE_TIME_RANGE,
  getAnswerAsText: async ({ value }) => {
    const range = value?.dateTimeRanges?.[0];
    if (!range?.from || !range?.to) {
      return null;
    }

    const [from, to] = await Promise.all([
      formatAnswerDate(range.from, SettingsId.DATE_TIME_FORMAT),
      formatAnswerDate(range.to, SettingsId.DATE_TIME_FORMAT),
    ]);

    return `${from} - ${to}`;
  },
  validate: (field: QuestionTemplateRelation, value: Date | null) => {
    if (field.question.dataType !== DataType.DATE_TIME_RANGE) {
      throw new GraphQLError('DataType should be of DATE RANGE type');
    }
    const DateTimeRangeValidationSchema = yup.object({
      dateTimeRanges: yup
        .array()
        .of(yup.object({ to: yup.date(), from: yup.date() })),
    });

    return DateTimeRangeValidationSchema.isValid(value);
  },
  createBlankConfig: (): DateTimeRangeConfig => {
    const config = new DateTimeRangeConfig();
    config.small_label = '';
    config.required = false;
    config.tooltip = '';
    config.readPermissions = [];

    return config;
  },
  getDefaultAnswer: (relation: QuestionTemplateRelation) => null,
  filterQuery: (queryBuilder, filter) => {
    throw new GraphQLError(`Unsupported comparator ${filter.compareOperator}`);
  },
};
