/* eslint-disable quotes */

import { logger } from '@user-office-software/duo-logger';
import { intervalQuestionValidationSchema } from '@user-office-software/duo-validation';
import { GraphQLError } from 'graphql';

import {
  IntervalConfig,
  NumberValueConstraint,
} from '../../resolvers/types/FieldConfig';
import { isSiConversionFormulaValid } from '../../utils/isSiConversionFormulaValid';
import { QuestionFilterCompareOperator } from '../Questionary';
import { DataType, QuestionTemplateRelation } from '../Template';
import { Unit } from '../Unit';
import { Question } from './QuestionRegistry';

export const intervalDefinition: Question<DataType.INTERVAL> = {
  dataType: DataType.INTERVAL,
  getAnswerAsText: async ({ value }) => {
    const isMinAnswered = typeof value?.min === 'number';
    const isMaxAnswered = typeof value?.max === 'number';
    if (!isMinAnswered && !isMaxAnswered) {
      return null;
    }

    const min = isMinAnswered ? value.min : 'unspecified';
    const max = isMaxAnswered ? value.max : 'unspecified';
    const symbol = (value.unit as Unit | null)?.symbol ?? '';

    return `${min} – ${max} ${symbol}`.trim();
  },
  getDefaultAnswer: (field) => {
    return {
      min: '',
      max: '',
      unit: (field.config as IntervalConfig).units?.[0] || null,
    };
  },
  validate: (
    field: QuestionTemplateRelation,
    value: { min: number; max: number; unit: string | null }
  ) => {
    if (field.question.dataType !== DataType.INTERVAL) {
      throw new GraphQLError('DataType should be INTERVAL');
    }

    return intervalQuestionValidationSchema(
      field,
      NumberValueConstraint
    ).isValid(value);
  },
  createBlankConfig: (): IntervalConfig => {
    const config = new IntervalConfig();
    config.small_label = '';
    config.required = false;
    config.tooltip = '';
    config.units = [];
    config.readPermissions = [];

    return config;
  },
  filterQuery: (queryBuilder, filter) => {
    const value = JSON.parse(filter.value).value;
    switch (filter.compareOperator) {
      case QuestionFilterCompareOperator.LESS_THAN:
        return queryBuilder.andWhereRaw(
          "(answers.answer->'value'->>'siMax')::float < ?",
          value
        );
      case QuestionFilterCompareOperator.GREATER_THAN:
        return queryBuilder.andWhereRaw(
          "(answers.answer->'value'->>'siMin')::float > ?",
          value
        );
      default:
        throw new GraphQLError(
          `Unsupported comparator for Interval ${filter.compareOperator}`
        );
    }
  },
  transform: (
    field: QuestionTemplateRelation,
    answer: { value: number; unit: Unit | null }
  ) => {
    const { unit } = answer;

    if (unit && unit.siConversionFormula) {
      const isValid = isSiConversionFormulaValid(unit.siConversionFormula);
      if (isValid === false) {
        logger.logError('Conversion formula is not valid', answer);
        throw new GraphQLError('Error while processing conversion formula');
      }
    }

    return answer;
  },
};
