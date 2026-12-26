import { GraphQLError } from 'graphql';
import * as yup from 'yup';

import { PostAwardBasisConfig } from '../../resolvers/types/FieldConfig';
import { DataType, QuestionTemplateRelation } from '../Template';
import { dateTimeRangeValueSchema } from './DateTimeRange';
import { Question } from './QuestionRegistry';

// Each range is stored the same way as a DATE_TIME_RANGE answer:
// { preferredDates: { dateTimeRanges: [{ from, to }] }, nonPreferredDates: { ... } }
const postAwardBasisValueSchema = yup
  .object({
    preferredDates: dateTimeRangeValueSchema.nullable().default(undefined),
    nonPreferredDates: dateTimeRangeValueSchema.nullable().default(undefined),
  })
  .nullable();

export const postAwardBasisDefinition: Question<DataType.POST_AWARD_BASIS> = {
  dataType: DataType.POST_AWARD_BASIS,
  validate: (field: QuestionTemplateRelation, value: unknown) => {
    if (field.question.dataType !== DataType.POST_AWARD_BASIS) {
      throw new GraphQLError('DataType should be POST_AWARD_BASIS');
    }

    return postAwardBasisValueSchema.isValid(value);
  },
  createBlankConfig: (): PostAwardBasisConfig => {
    const config = new PostAwardBasisConfig();
    config.small_label = '';
    config.required = false;
    config.tooltip = '';
    config.readPermissions = [];
    config.enablePreferredDates = true;
    config.enableNonPreferredDates = true;

    return config;
  },
  getDefaultAnswer: () => null,
};
