import Clear from '@mui/icons-material/Clear';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Select, { SelectChangeEvent } from '@mui/material/Select';
import { getIn } from 'formik';
import React, { useEffect, useState } from 'react';

import MultiMenuItem from 'components/common/MultiMenuItem';
import { BasicComponentProps } from 'components/proposal/IBasicComponentProps';
import { SelectionFromOptionsConfig } from 'generated/sdk';
import { toArray } from 'utils/helperFunctions';

export function QuestionaryComponentMultipleChoice(props: BasicComponentProps) {
  const {
    answer,
    onComplete,
    formikProps: { errors, touched },
  } = props;
  const {
    question: { id, question, naturalKey },
    value,
  } = answer;
  const [stateValue, setStateValue] = useState<Array<string>>(value);
  const fieldError = getIn(errors, id);
  const isError = getIn(touched, id) && !!fieldError;
  const config = answer.config as SelectionFromOptionsConfig;

  useEffect(() => {
    setStateValue(answer.value);
  }, [answer]);

  const handleOnChange = (event: SelectChangeEvent<string | string[]>) => {
    const newValue = toArray(event.target.value);
    onComplete(newValue);
  };

  const label = (
    <>
      {question}
      {config.small_label && (
        <>
          <br />
          <small>{config.small_label}</small>
        </>
      )}
    </>
  );

  const SelectMenuItem = config.isMultipleSelect ? MultiMenuItem : MenuItem;

  switch (config.variant) {
    case 'dropdown':
      return (
        <FormControl
          fullWidth
          required={config.required}
          error={isError}
          margin="dense"
        >
          <InputLabel id={`questionary-${id}`}>{label}</InputLabel>
          <Select
            id={id}
            value={
              config.isMultipleSelect
                ? stateValue
                : stateValue.length > 0
                  ? stateValue[0]
                  : ''
            }
            onChange={handleOnChange}
            multiple={config.isMultipleSelect}
            labelId={`questionary-${id}`}
            required={config.required}
            renderValue={(item) =>
              config.isMultipleSelect
                ? (item as string[]).join(', ')
                : (item as string)
            }
            MenuProps={{
              variant: 'menu',
            }}
            endAdornment={
              !config.required &&
              !config.isMultipleSelect &&
              stateValue?.length > 0 && (
                <InputAdornment
                  sx={{ position: 'absolute', right: 28 }}
                  position="end"
                >
                  <IconButton
                    onClick={() => {
                      onComplete([]);
                    }}
                    size="small"
                    data-cy="multiple-choice-clear"
                  >
                    <Clear />
                  </IconButton>
                </InputAdornment>
              )
            }
            data-natural-key={naturalKey}
          >
            {config.options.map((option) => {
              return (
                <SelectMenuItem value={option} key={option}>
                  {option}
                </SelectMenuItem>
              );
            })}
          </Select>
          {isError && <FormHelperText>{fieldError}</FormHelperText>}
        </FormControl>
      );

    default:
      return (
        <FormControl required={config.required} error={isError} margin="dense">
          <FormLabel>{label}</FormLabel>
          <RadioGroup
            id={id}
            name={id}
            value={stateValue[0] || ''}
            onChange={handleOnChange}
            sx={{ flexDirection: config.options.length < 3 ? 'row' : 'column' }}
          >
            {config.options.map((option) => {
              return (
                <FormControlLabel
                  value={option}
                  key={option}
                  control={<Radio />}
                  label={option}
                />
              );
            })}
          </RadioGroup>
          {isError && <FormHelperText>{fieldError}</FormHelperText>}
        </FormControl>
      );
  }
}
