import {
  Field,
  FieldResolver,
  Int,
  ObjectType,
  Resolver,
  Root,
} from 'type-graphql';

import { Answer as AnswerOrigin } from '../../models/Questionary';
import { getAnswerAsText } from '../../models/questionTypes/QuestionRegistry';
import { IntStringDateBoolArray, AnswerType } from '../CustomScalars';
import { QuestionTemplateRelation } from './QuestionTemplateRelation';

@ObjectType()
export class Answer
  extends QuestionTemplateRelation
  implements Partial<AnswerOrigin>
{
  @Field(() => Int, { nullable: true })
  public answerId: number | null;

  @Field(() => IntStringDateBoolArray, { nullable: true })
  public value?: AnswerType;
}

@Resolver(() => Answer)
export class AnswerResolver {
  @FieldResolver(() => String, { nullable: true })
  async valueAsText(@Root() answer: AnswerOrigin): Promise<string | null> {
    return getAnswerAsText(answer);
  }
}
