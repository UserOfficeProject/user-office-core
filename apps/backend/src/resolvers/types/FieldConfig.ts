import {
  createUnionType,
  Ctx,
  Field,
  FieldResolver,
  Float,
  Int,
  ObjectType,
  Resolver,
  Root,
} from 'type-graphql';

import { Unit } from './Unit';
import { ResolverContext } from '../../context';
import { InstrumentOptionClass } from '../../models/questionTypes/InstrumentPicker';
import { TechniqueOptionClass } from '../../models/questionTypes/TechniquePicker';
import { Roles } from '../../models/Role';

@ObjectType()
export class ConfigBase {
  @Field(() => String)
  small_label: string;

  @Field(() => Boolean)
  required: boolean;

  @Field(() => String)
  tooltip: string;

  @Field(() => [String])
  readPermissions: string[];
}

@ObjectType()
export class SampleBasisConfig {
  @Field(() => String)
  titlePlaceholder: string;

  @Field(() => [String])
  readPermissions: string[];
}

@ObjectType()
export class GenericTemplateBasisConfig {
  @Field(() => String)
  titlePlaceholder: string;

  @Field(() => String)
  questionLabel: string;

  @Field(() => [String])
  readPermissions: string[];
}

@ObjectType()
export class VisitBasisConfig extends ConfigBase {}

@ObjectType()
export class ExperimentSafetyReviewBasisConfig extends ConfigBase {}

@ObjectType()
export class FapReviewBasisConfig extends ConfigBase {
  @Field(() => [String])
  nonNumericOptions: string[];

  @Field(() => Int)
  minGrade: number;

  @Field(() => Int)
  maxGrade: number;

  @Field(() => Int)
  decimalPoints: number;
}

@ObjectType()
export class TechnicalReviewBasisConfig extends ConfigBase {}

@ObjectType()
export class PostAwardBasisConfig extends ConfigBase {
  @Field(() => Boolean)
  enablePreferredDates: boolean;

  @Field(() => Boolean)
  enableNonPreferredDates: boolean;
}

@ObjectType()
export class BooleanConfig extends ConfigBase {}

@ObjectType()
export class DateConfig extends ConfigBase {
  @Field(() => String, { nullable: true })
  minDate: string | null;

  @Field(() => String, { nullable: true })
  maxDate: string | null;

  @Field(() => String, { nullable: true })
  defaultDate: string | null;

  @Field(() => Boolean)
  includeTime: boolean;
}

@ObjectType()
export class DateTimeRangeConfig extends ConfigBase {
  @Field(() => String, { nullable: true })
  defaultDate:
    | {
        from: Date | undefined;
        to: Date | undefined;
      }[]
    | null;
}

@ObjectType()
export class EmbellishmentConfig {
  @Field(() => Boolean)
  omitFromPdf: boolean;

  @Field(() => String)
  html: string;

  @Field(() => String)
  plain: string;

  @Field(() => [String])
  readPermissions: string[];
}

@ObjectType()
export class FileUploadConfig extends ConfigBase {
  @Field(() => Boolean)
  omitFromPdf: boolean;

  @Field(() => [String])
  file_type: string[];

  @Field(() => Int)
  max_files: number;

  @Field(() => Int)
  pdf_page_limit: number;
}

@ObjectType()
export class SelectionFromOptionsConfig extends ConfigBase {
  @Field(() => String)
  variant: string;

  @Field(() => [String])
  options: string[];

  @Field(() => Boolean)
  isMultipleSelect: boolean;
}

@ObjectType()
export class ApiCallRequestHeader {
  @Field()
  name: string;

  @Field()
  value: string;
}

@ObjectType()
export class DynamicMultipleChoiceConfig extends ConfigBase {
  @Field(() => String)
  variant: string;

  @Field(() => String)
  url: string;

  @Field(() => String)
  jsonPath: string;

  @Field(() => Boolean)
  useBaseDomain: boolean;

  @Field(() => Boolean)
  isMultipleSelect: boolean;

  @Field(() => Boolean)
  externalApiCall: boolean;

  @Field(() => [ApiCallRequestHeader])
  apiCallRequestHeaders: ApiCallRequestHeader[];
}

@Resolver(() => DynamicMultipleChoiceConfig)
export class DynamicMultipleChoiceConfigResolver {
  @FieldResolver(() => [ApiCallRequestHeader])
  async apiCallRequestHeaders(
    @Ctx() context: ResolverContext,
    @Root() config: DynamicMultipleChoiceConfig
  ): Promise<ApiCallRequestHeader[]> {
    // Only user officer can see the apiCallRequestHeaders
    if (context.user?.currentRole?.shortCode === Roles.USER_OFFICER) {
      return config.apiCallRequestHeaders;
    } else {
      return [];
    }
  }
}

@ObjectType()
export class InstrumentOption implements Partial<InstrumentOptionClass> {
  @Field()
  id: number;

  @Field()
  name: string;
}

@ObjectType()
export class InstrumentPickerConfig extends ConfigBase {
  @Field(() => String)
  variant: string;

  @Field(() => [InstrumentOption])
  instruments: InstrumentOption[];

  @Field(() => Boolean)
  isMultipleSelect: boolean;

  @Field(() => Boolean)
  requestTime: boolean;
}

@ObjectType()
export class TextInputConfig extends ConfigBase {
  @Field(() => Int, { nullable: true })
  min: number | null;

  @Field(() => Int, { nullable: true })
  max: number | null;

  @Field(() => Boolean)
  multiline: boolean;

  @Field(() => String)
  placeholder: string;

  @Field(() => String, { nullable: true })
  htmlQuestion: string;

  @Field(() => Boolean)
  isHtmlQuestion: boolean;

  @Field(() => Boolean)
  isCounterHidden: boolean;
}

@ObjectType()
export class ShipmentBasisConfig extends ConfigBase {}

@ObjectType()
export class FeedbackBasisConfig extends ConfigBase {
  @Field(() => [String])
  readPermissions: string[];
}

@ObjectType()
export class SubTemplateBaseConfig {
  @Field(() => Int, { nullable: true })
  minEntries: number | null;

  @Field(() => Int, { nullable: true })
  maxEntries: number | null;

  @Field(() => Int, { nullable: true })
  templateId: number | null;

  @Field(() => String)
  templateCategory: string;

  @Field(() => String)
  addEntryButtonLabel: string;

  @Field(() => String)
  small_label: string;

  @Field(() => Boolean)
  required: boolean;

  @Field(() => [String])
  readPermissions: string[];
}

@ObjectType()
export class SubTemplateConfig extends SubTemplateBaseConfig {
  @Field(() => Boolean)
  canCopy: boolean;

  @Field(() => String, { nullable: true })
  copyButtonLabel: string;

  @Field(() => Boolean, { nullable: true })
  isMultipleCopySelect: boolean | null;

  @Field(() => Boolean, { nullable: true })
  isCompleteOnCopy: boolean | null;
}

@ObjectType()
export class SampleDeclarationConfig extends SubTemplateBaseConfig {
  @Field(() => Int, { nullable: true })
  esiTemplateId: number | null;
}
@ObjectType()
export class IntervalConfig extends ConfigBase {
  @Field(() => [Unit])
  units: Unit[];

  @Field(() => NumberValueConstraint, { nullable: true })
  numberValueConstraint: NumberValueConstraint | null;
}

export enum NumberValueConstraint {
  NONE = 'NONE',
  ONLY_POSITIVE = 'ONLY_POSITIVE',
  ONLY_NEGATIVE = 'ONLY_NEGATIVE',
  ONLY_POSITIVE_INTEGER = 'ONLY_POSITIVE_INTEGER',
  ONLY_NEGATIVE_INTEGER = 'ONLY_NEGATIVE_INTEGER',
}

@ObjectType()
export class NumberInputConfig extends ConfigBase {
  @Field(() => [Unit])
  units: Unit[];

  @Field(() => NumberValueConstraint, { nullable: true })
  numberValueConstraint: NumberValueConstraint | null;

  @Field(() => Float, { nullable: true })
  numberMin: number | null;

  @Field(() => Boolean, { nullable: true })
  numberMinInclusive: boolean | null;

  @Field(() => Float, { nullable: true })
  numberMax: number | null;

  @Field(() => Boolean, { nullable: true })
  numberMaxInclusive: boolean | null;
}

@ObjectType()
export class ProposalBasisConfig {
  @Field(() => String)
  tooltip: string;

  @Field(() => [String])
  readPermissions: string[];
}

@ObjectType()
export class ProposalEsiBasisConfig {
  @Field(() => String)
  tooltip: string;

  @Field(() => [String])
  readPermissions: string[];
}

@ObjectType()
export class SampleEsiBasisConfig {
  @Field(() => String)
  tooltip: string;

  @Field(() => [String])
  readPermissions: string[];
}

@ObjectType()
export class RichTextInputConfig extends ConfigBase {
  @Field(() => Int, { nullable: true })
  max: number | null;

  @Field(() => Int, { nullable: true })
  maxWords: number | null;

  @Field(() => Boolean)
  allowImages: boolean;
}

@ObjectType()
export class TechniqueOption implements Partial<TechniqueOptionClass> {
  @Field()
  id: number;

  @Field()
  name: string;
}

@ObjectType()
export class TechniquePickerConfig extends ConfigBase {
  @Field(() => String)
  variant: string;

  @Field(() => [TechniqueOption])
  techniques: TechniqueOption[];

  @Field(() => Boolean)
  isMultipleSelect: boolean;
}

export const FieldConfigType = createUnionType({
  name: 'FieldConfig', // the name of the GraphQL union
  types: () => [
    BooleanConfig,
    DateConfig,
    DateTimeRangeConfig,
    EmbellishmentConfig,
    FileUploadConfig,
    SelectionFromOptionsConfig,
    DynamicMultipleChoiceConfig,
    TextInputConfig,
    SampleBasisConfig,
    SampleDeclarationConfig,
    SampleEsiBasisConfig,
    SubTemplateConfig,
    ProposalBasisConfig,
    ProposalEsiBasisConfig,
    IntervalConfig,
    NumberInputConfig,
    ShipmentBasisConfig,
    RichTextInputConfig,
    VisitBasisConfig,
    FapReviewBasisConfig,
    TechnicalReviewBasisConfig,
    PostAwardBasisConfig,
    GenericTemplateBasisConfig,
    FeedbackBasisConfig,
    ExperimentSafetyReviewBasisConfig,
    InstrumentPickerConfig,
    TechniquePickerConfig,
  ], // function that returns array of object types classes
});
