import { GraphQLError } from 'graphql';
import * as yup from 'yup';

import { PostAwardBasisConfig } from '../../resolvers/types/FieldConfig';
import { DataType, QuestionTemplateRelation } from '../Template';
import { Question } from './QuestionRegistry';

const dateRangeSchema = yup
  .object({ from: yup.date(), to: yup.date() })
  .nullable()
  .default(undefined);

const postAwardBasisValueSchema = yup
  .object({
    preferredDates: dateRangeSchema,
    nonPreferredDates: dateRangeSchema,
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
