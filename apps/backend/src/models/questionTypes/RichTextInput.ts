import { richTextInputQuestionValidationSchema } from '@user-office-software/duo-validation';
import { GraphQLError } from 'graphql';
import sanitizeHtml, { IOptions } from 'sanitize-html';

import {
  ConfigBase,
  RichTextInputConfig,
} from '../../resolvers/types/FieldConfig';
import { stripHtml } from '../../utils/stringStripHtml';
import { DataType, QuestionTemplateRelation } from '../Template';
import { Question } from './QuestionRegistry';

// explicitly limit the accepted elements, attributes, styles
export const sanitizerConfig: IOptions = {
  allowedTags: [
    'a',
    'p',
    'span',
    'strong',
    'em',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'sub',
    'sup',
    'pre',
    'ul',
    'ol',
    'li',
    'div',
    'br',
  ],
  disallowedTagsMode: 'discard',
  allowedAttributes: {
    a: ['href', 'title'],
    span: ['style'],
    p: ['style'],
    div: ['style'],
  },
  selfClosing: [],
  allowedSchemes: [],
  allowedSchemesByTag: {},
  allowedSchemesAppliedToAttributes: [],
};

export const sanitizerConfigWithImages: IOptions = {
  ...sanitizerConfig,
  allowedTags: [
    'a',
    'p',
    'span',
    'strong',
    'em',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'sub',
    'sup',
    'pre',
    'ul',
    'ol',
    'li',
    'div',
    'br',
    'img',
  ],
  allowedAttributes: {
    a: ['href', 'title'],
    span: ['style', 'class'],
    p: ['style'],
    div: ['style'],
    img: ['src', 'alt', 'data-mce-src', 'width', 'height'],
  },
};

export const richTextInputDefinition: Question<DataType.RICH_TEXT_INPUT> = {
  dataType: DataType.RICH_TEXT_INPUT,
  getAnswerAsText: async ({ value }) => {
    if (!value) {
      return null;
    }

    const text = stripHtml(String(value)).trim();

    return text === '' ? null : text;
  },
  validate: (field: QuestionTemplateRelation, value: any) => {
    if (field.question.dataType !== DataType.RICH_TEXT_INPUT) {
      throw new GraphQLError('DataType should be RICH_TEXT_INPUT');
    }

    return richTextInputQuestionValidationSchema(field).isValid(value);
  },
  transform: (field: QuestionTemplateRelation, value: any) => {
    const config = field.config as RichTextInputConfig;

    return sanitizeHtml(
      value,
      config.allowImages ? sanitizerConfigWithImages : sanitizerConfig
    );
  },
  createBlankConfig: (): ConfigBase => {
    const config = new RichTextInputConfig();
    config.required = false;
    config.small_label = '';
    config.tooltip = '';
    config.max = null;
    config.maxWords = null;
    config.allowImages = false;
    config.readPermissions = [];

    return config;
  },
  getDefaultAnswer: () => '',
};
