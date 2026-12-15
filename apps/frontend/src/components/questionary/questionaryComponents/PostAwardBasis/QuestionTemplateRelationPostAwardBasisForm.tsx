import { Field } from 'formik';
import React from 'react';
import * as Yup from 'yup';

import CheckboxWithLabel from 'components/common/FormikUICheckboxWithLabel';
import { QuestionTemplateRelationFormProps } from 'components/questionary/QuestionaryComponentRegistry';

import { QuestionExcerpt } from '../QuestionExcerpt';
import { QuestionTemplateRelationFormShell } from '../QuestionTemplateRelationFormShell';

export const QuestionTemplateRelationPostAwardBasisForm = (
  props: QuestionTemplateRelationFormProps
) => {
  return (
    <QuestionTemplateRelationFormShell
      {...props}
      validationSchema={Yup.object().shape({
        config: Yup.object({
          enablePreferredDates: Yup.boolean(),
          enableNonPreferredDates: Yup.boolean(),
        }),
      })}
    >
      {() => (
        <>
          <QuestionExcerpt question={props.questionRel.question} />
          <Field
            name="config.enablePreferredDates"
            component={CheckboxWithLabel}
            type="checkbox"
            Label={{
              label: 'Enable preferred dates',
            }}
            data-cy="enable-preferred-dates"
          />
          <Field
            name="config.enableNonPreferredDates"
            component={CheckboxWithLabel}
            type="checkbox"
            Label={{
              label: 'Enable non-preferred dates',
            }}
            data-cy="enable-non-preferred-dates"
          />
        </>
      )}
    </QuestionTemplateRelationFormShell>
  );
};
