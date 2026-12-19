/* eslint-disable @typescript-eslint/no-unused-vars */
import MuiAutocomplete, {
  AutocompleteProps as MuiAutocompleteProps,
  AutocompleteRenderInputParams,
} from '@mui/material/Autocomplete';
import { InputProps } from '@mui/material/Input';
import InputAdornment from '@mui/material/InputAdornment';
import MuiTextField, {
  TextFieldProps as MUITextFieldProps,
} from '@mui/material/TextField';
import { FieldProps, Field } from 'formik';
import React, { useState } from 'react';
import invariant from 'tiny-warning';

import { Option } from 'utils/utilTypes';

import {
  LISTBOX_MAX_HEIGHT,
  ListboxWithLoadMore,
  LoadMoreContext,
} from './LoadMoreListbox';
export type { AutocompleteRenderInputParams } from '@mui/material/Autocomplete';

export interface AutocompleteProps<
  T,
  Multiple extends boolean | undefined,
  DisableClearable extends boolean | undefined,
  FreeSolo extends boolean | undefined,
> extends FieldProps,
    Omit<
      MuiAutocompleteProps<T, Multiple, DisableClearable, FreeSolo>,
      'name' | 'value' | 'defaultValue'
    > {
  type?: string;
}

export function fieldToAutocomplete<
  T,
  Multiple extends boolean | undefined,
  DisableClearable extends boolean | undefined,
  FreeSolo extends boolean | undefined,
>({
  disabled,
  field,
  form: { isSubmitting, setFieldValue },
  type,
  onChange,
  onBlur,
  freeSolo,
  ...props
}: AutocompleteProps<
  T,
  Multiple,
  DisableClearable,
  FreeSolo
>): MuiAutocompleteProps<T, Multiple, DisableClearable, FreeSolo> {
  if (process.env.NODE_ENV !== 'production') {
    if (props.multiple) {
      invariant(
        Array.isArray(field.value),
        `value for ${field.name} is not an array, this can caused unexpected behaviour`
      );
    }
  }

  const {
    onChange: _onChange,
    onBlur: _onBlur,
    multiple: _multiple,
    ...fieldSubselection
  } = field;

  return {
    freeSolo,
    onBlur:
      onBlur ??
      function (event) {
        field.onBlur(event ?? field.name);
      },
    onChange:
      onChange ??
      function (_event, value) {
        setFieldValue(field.name, value);
      },
    disabled: disabled ?? isSubmitting,
    loading: isSubmitting,
    ...fieldSubselection,
    ...props,
  };
}

function Autocomplete<
  T,
  Multiple extends boolean | undefined,
  DisableClearable extends boolean | undefined,
  FreeSolo extends boolean | undefined,
>(props: AutocompleteProps<T, Multiple, DisableClearable, FreeSolo>) {
  return <MuiAutocomplete {...fieldToAutocomplete(props)} />;
}

type FormikUIAutocompleteProps = {
  items: Option[];
  name: string;
  label: string;
  loading?: boolean;
  noOptionsText?: string;
  required?: boolean;
  disabled?: boolean;
  TextFieldProps?: MUITextFieldProps;
  InputProps?: Partial<InputProps> & { 'data-cy'?: string };
  multiple?: boolean;
  'data-cy'?: string;
  onChange?: (_: React.SyntheticEvent<Element, Event>, value: number) => void;
  loadMore?: { hasMore: boolean; loading: boolean; onLoadMore: () => void };
};

const FormikUIAutocomplete = ({
  items,
  name,
  label,
  loading = false,
  noOptionsText,
  required,
  disabled,
  InputProps,
  TextFieldProps,
  multiple = false,
  loadMore,
  ...props
}: FormikUIAutocompleteProps) => {
  const [adornmentVisible, setAdornmentVisible] = useState(false);
  const options = items.map((item) => item.value);

  return (
    <LoadMoreContext.Provider
      value={{
        canLoadMore: !!loadMore?.hasMore,
        isLoadingMore: !!loadMore?.loading,
        onLoadMore: loadMore?.onLoadMore ?? (() => {}),
      }}
    >
      <Field
        id={name + '-input'}
        name={name}
        component={Autocomplete}
        loading={loading}
        // disable the autocomplete itself, not just the text field it renders,
        // so the popup, clear button and keyboard interactions are off too
        disabled={disabled}
        multiple={multiple}
        options={options}
        noOptionsText={noOptionsText}
        getOptionLabel={(option: number | string) => {
          const foundOption = items.find((item) => item.value === option);

          return foundOption?.text || '';
        }}
        renderInput={(params: AutocompleteRenderInputParams) => (
          <MuiTextField
            {...params}
            {...TextFieldProps}
            label={label}
            required={required}
            disabled={disabled}
            slotProps={{
              ...params.slotProps,
              input: {
                ...params.slotProps.input,
                ...InputProps,
                endAdornment: (
                  <InputAdornment position="start">
                    {InputProps?.endAdornment && adornmentVisible
                      ? InputProps.endAdornment
                      : null}{' '}
                    {params.slotProps.input?.endAdornment}
                  </InputAdornment>
                ),
              },
            }}
            onFocus={() => {
              setAdornmentVisible(true);
            }}
            onBlur={() => {
              setAdornmentVisible(false);
            }}
          />
        )}
        slotProps={{
          listbox: {
            'data-cy': props['data-cy'] + '-options',
            ...(loadMore && {
              component: ListboxWithLoadMore,
              style: { maxHeight: LISTBOX_MAX_HEIGHT },
            }),
          },
        }}
        data-cy={props['data-cy']}
        {...(props.onChange && { onChange: props.onChange })}
      />
    </LoadMoreContext.Provider>
  );
};

export default FormikUIAutocomplete;
