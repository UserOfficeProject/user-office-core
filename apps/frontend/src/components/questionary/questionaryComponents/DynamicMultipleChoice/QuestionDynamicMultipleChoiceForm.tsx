import Help from '@mui/icons-material/Help';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import FormControl from '@mui/material/FormControl';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import InputLabel from '@mui/material/InputLabel';
import Paper from '@mui/material/Paper';
import { SelectChangeEvent } from '@mui/material/Select';
import { styled } from '@mui/material/styles';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell, { tableCellClasses } from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import { Field } from 'formik';
import React, { useState, useEffect } from 'react';
import * as Yup from 'yup';

import CheckboxWithLabel from 'components/common/FormikUICheckboxWithLabel';
import FormikUICustomTable from 'components/common/FormikUICustomTable';
import Select from 'components/common/FormikUISelect';
import TextField from 'components/common/FormikUITextField';
import TitledContainer from 'components/common/TitledContainer';
import { QuestionFormProps } from 'components/questionary/QuestionaryComponentRegistry';
import {
  ApiCallRequestHeader,
  DynamicMultipleChoiceConfig,
} from 'generated/sdk';
import { useDataApi } from 'hooks/common/useDataApi';
import { urlValidationSchema } from 'utils/helperFunctions';
import { useNaturalKeySchema } from 'utils/userFieldValidationSchema';

import { QuestionFormShell } from '../QuestionFormShell';
const columns = [
  { title: 'Name', field: 'name' },
  { title: 'Value', field: 'value' },
];

const jsonPathFieldsDocRows = [
  {
    operator: '$',
    description: 'The root element to query. This starts all path expressions.',
  },
  {
    operator: '@',
    description: 'The current node being processed by a filter predicate.',
  },
  {
    operator: '*',
    description: 'Wildcard. Available anywhere a name or numeric are required.',
  },
  {
    operator: '..',
    description: 'Deep scan. Available anywhere a name is required.',
  },
  {
    operator: '.<name>',
    description: 'Dot-notated child',
  },
  {
    operator: "['<name>' (, '<name>')]",
    description: 'Bracket-notated child or children',
  },
  {
    operator: '[<number> (, <number>)]',
    description: 'Array index or indexes',
  },
  {
    operator: '[start:end]',
    description: 'Array slice operator',
  },
  {
    operator: '[?(<expression>)]',
    description:
      'Filter expression. Expression must evaluate to a boolean value.',
  },
];

const pathNameValidationSchema = Yup.string()
  .matches(
    /^(?!http|www)/i,
    'Provide a valid pathname, the base domain is already provided'
  )
  .matches(/^(?!\/)/, 'Leading slash should not be included')
  .required('Pathname is required');

const CustomizedTableCell = styled(TableCell)(({ theme }) => ({
  [`&.${tableCellClasses.head}`]: {
    background: theme.palette.common.black,
    color: theme.palette.common.white,
  },
  [`&.${tableCellClasses.body}`]: {
    fontSize: 14,
  },
}));

const CustomizedTableRow = styled(TableRow)(({ theme }) => ({
  '&:nth-of-type(odd)': {
    backgroundColor: theme.palette.action.hover,
  },
  '&:last-child td, &:last-child th': {
    border: 0,
  },
}));

export const QuestionDynamicMultipleChoiceForm = (props: QuestionFormProps) => {
  const field = props.question;
  const config = field.config as DynamicMultipleChoiceConfig;

  const naturalKeySchema = useNaturalKeySchema(field.naturalKey);
  const urlValidation = urlValidationSchema();
  const [showIsMultipleSelectCheckbox, setShowIsMultipleSelectCheckbox] =
    useState(config.variant === 'dropdown');
  const [useBaseDomain, setUseBaseDomain] = useState(
    config.useBaseDomain ?? false
  );

  const availableVariantOptions = [
    { label: 'Radio', value: 'radio' },
    { label: 'Dropdown', value: 'dropdown' },
  ];

  const [isJsonPathFieldDocPopupOpen, setIsJsonPathFieldDocPopupOpen] =
    useState(false);

  const [isBaseURLCheckBoxPopupOpen, setIsBaseURLCheckBoxPopupOpen] =
    useState(false);

  const api = useDataApi();
  const [serverConfig, setServerConfig] = useState<string | null>(null);

  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const { ServerConfig } = await api().getServerConfig();
        setServerConfig(ServerConfig.baseURL);
      } catch (err) {
        console.error('Failed to fetch server config', err);
      }
    };

    fetchConfig();
  }, [api]);

  return (
    <QuestionFormShell
      {...props}
      validationSchema={Yup.object().shape({
        naturalKey: naturalKeySchema,
        question: Yup.string().required('Question is required'),
        config: Yup.object({
          required: Yup.bool(),
          variant: Yup.string().required('Variant is required'),

          url: Yup.string().when('useBaseDomain', {
            is: true,
            then: (schema) => schema.concat(pathNameValidationSchema),
            otherwise: (schema) => schema.concat(urlValidation),
          }),

          useBaseDomain: Yup.bool(),
          jsonPath: Yup.string(),
          apiRequestHeaders: Yup.array(),
        }),
      })}
    >
      {({ setFieldValue }) => (
        <>
          <Field
            name="naturalKey"
            label="Key"
            id="Key-input"
            type="text"
            component={TextField}
            fullWidth
            slotProps={{
              htmlInput: { 'data-cy': 'natural_key' },
            }}
          />
          <Field
            name="question"
            id="Question-input"
            label="Question"
            type="text"
            component={TextField}
            fullWidth
            slotProps={{
              htmlInput: { 'data-cy': 'question' },
            }}
          />

          <TitledContainer label="Constraints">
            <Field
              name="config.required"
              component={CheckboxWithLabel}
              type="checkbox"
              Label={{
                label: 'Is required',
              }}
              data-cy="required"
            />
          </TitledContainer>

          <TitledContainer label="Options">
            <FormControl fullWidth>
              <InputLabel htmlFor="config.variant" shrink>
                Variant
              </InputLabel>
              <Field
                id="config.variant"
                name="config.variant"
                type="text"
                component={Select}
                data-cy="variant"
                onChange={(e: SelectChangeEvent) => {
                  setShowIsMultipleSelectCheckbox(
                    e.target.value === 'dropdown'
                  );
                }}
                options={availableVariantOptions.map(({ label, value }) => ({
                  text: label,
                  value: value,
                }))}
              />
            </FormControl>

            {showIsMultipleSelectCheckbox && (
              <Field
                name="config.isMultipleSelect"
                component={CheckboxWithLabel}
                type="checkbox"
                Label={{
                  label: 'Is multiple select',
                }}
                data-cy="is-multiple-select"
              />
            )}
          </TitledContainer>

          <TitledContainer label="Dynamic URL">
            <FormControl fullWidth>
              <InputLabel htmlFor="config.url" shrink>
                Link
              </InputLabel>

              <div style={{ display: 'flex', gap: '8px' }}>
                {useBaseDomain && (
                  <span
                    style={{
                      whiteSpace: 'nowrap',
                      color: 'grey',
                      paddingTop: '20px',
                    }}
                  >
                    {`${serverConfig}/`}
                  </span>
                )}

                <Field
                  name="config.url"
                  id="config.url"
                  type="text"
                  component={TextField}
                  fullWidth
                  slotProps={{
                    htmlInput: { 'data-cy': 'dynamic-url' },
                  }}
                />
              </div>
              <div style={{ display: 'flex' }}>
                <Field
                  name="config.useBaseDomain"
                  id="config.useBaseDomain"
                  type="checkbox"
                  component={CheckboxWithLabel}
                  Label={{ label: 'Use base domain for dynamic URL' }}
                  data-cy="use-base-domain"
                  checked={useBaseDomain}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                    const checked = e.target.checked;
                    setUseBaseDomain(checked);
                    setFieldValue('config.useBaseDomain', checked);
                  }}
                />
                <InputAdornment
                  position="start"
                  style={{
                    paddingTop: '20px',
                  }}
                >
                  <IconButton
                    onClick={() => setIsBaseURLCheckBoxPopupOpen(true)}
                  >
                    <Help />
                  </IconButton>
                  <Dialog
                    open={isBaseURLCheckBoxPopupOpen}
                    onClose={() => setIsBaseURLCheckBoxPopupOpen(false)}
                    aria-labelledby="customized-dialog-title"
                  >
                    <DialogContent>
                      <div>
                        Instead of providing a full URL to retrieve a list for
                        your question, this option allows you to use the current
                        server&#39;s domain and specify only the relative path.
                      </div>
                      <div>
                        This is particularly useful for GraphQL queries that
                        access the database. Please note that while the domain
                        displayed in the UI reflects the current deployment, it
                        is not stored. At runtime, the system will automatically
                        resolve and apply the current servers domain.
                      </div>
                    </DialogContent>
                    <DialogActions>
                      <Button
                        variant="text"
                        onClick={() => setIsBaseURLCheckBoxPopupOpen(false)}
                      >
                        CLOSE
                      </Button>
                    </DialogActions>
                  </Dialog>
                </InputAdornment>
              </div>
            </FormControl>
            <FormControl fullWidth style={{ paddingTop: '30px' }}>
              <InputLabel
                htmlFor="config.jsonPath"
                shrink
                style={{ paddingTop: '40px' }}
              >
                JsonPath
              </InputLabel>
              <Field
                name="config.jsonPath"
                id="config.jsonPath"
                type="text"
                component={TextField}
                fullWidth
                slotProps={{
                  input: {
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton
                          onClick={() => setIsJsonPathFieldDocPopupOpen(true)}
                        >
                          <Help />
                        </IconButton>
                        <Dialog
                          open={isJsonPathFieldDocPopupOpen}
                          onClose={() => setIsJsonPathFieldDocPopupOpen(false)}
                          aria-labelledby="customized-dialog-title"
                        >
                          <DialogContent>
                            <div>
                              JsonPath expressions always refer to a JSON
                              structure in the same way as XPath expression are
                              used in combination with an XML document. The
                              &quot;root member object&quot; in JsonPath is
                              always referred to as $ regardless if it is an
                              object or array.
                              <br />
                              <br />
                              JsonPath expressions can use the dot–notation
                              <br />
                              <Box
                                component="div"
                                sx={{
                                  display: 'block',
                                  p: 2,
                                  my: 1,
                                  bgcolor: 'grey.300',
                                  color: 'grey.800',
                                  border: '1px solid',
                                  borderColor: (theme) =>
                                    theme.palette.mode === 'dark'
                                      ? 'grey.800'
                                      : 'grey.300',
                                  borderRadius: 2,
                                  fontSize: '0.875rem',
                                }}
                              >
                                <code>$.store.book[0].title</code>
                              </Box>
                              or the bracket–notation
                              <br />
                              <Box
                                component="div"
                                sx={{
                                  display: 'block',
                                  p: 2,
                                  my: 1,
                                  bgcolor: 'grey.300',
                                  color: 'grey.800',
                                  border: '1px solid',
                                  borderColor: (theme) =>
                                    theme.palette.mode === 'dark'
                                      ? 'grey.800'
                                      : 'grey.300',
                                  borderRadius: 2,
                                  fontSize: '0.875rem',
                                }}
                              >
                                <code>
                                  $[&apos;store&apos;][&apos;book&apos;][0][&apos;title&apos;]
                                </code>
                              </Box>
                              <h3>Operators</h3>
                              <TableContainer component={Paper}>
                                <Table aria-label="customized table">
                                  <TableHead
                                    sx={{
                                      background: 'background.default',
                                    }}
                                  >
                                    <TableRow>
                                      <CustomizedTableCell width={'45%'}>
                                        <strong>Operator</strong>
                                      </CustomizedTableCell>
                                      <CustomizedTableCell width={'55%'}>
                                        <strong>Description</strong>
                                      </CustomizedTableCell>
                                    </TableRow>
                                  </TableHead>
                                  <TableBody>
                                    {jsonPathFieldsDocRows.map((row) => (
                                      <CustomizedTableRow key={row.operator}>
                                        <CustomizedTableCell
                                          component="th"
                                          scope="row"
                                        >
                                          <code>{row.operator}</code>
                                        </CustomizedTableCell>
                                        <CustomizedTableCell>
                                          {row.description}
                                        </CustomizedTableCell>
                                      </CustomizedTableRow>
                                    ))}
                                  </TableBody>
                                </Table>
                              </TableContainer>
                            </div>
                          </DialogContent>
                          <DialogActions>
                            <Button
                              variant="text"
                              onClick={() =>
                                setIsJsonPathFieldDocPopupOpen(false)
                              }
                            >
                              CLOSE
                            </Button>
                          </DialogActions>
                        </Dialog>
                      </InputAdornment>
                    ),
                  },

                  htmlInput: { 'data-cy': 'dynamic-url-jsonPath' },
                }}
              />
            </FormControl>
            <FormControl fullWidth>
              <TitledContainer
                label="Api request headers"
                data-cy="api-headers-container"
              >
                <Field
                  title=""
                  name="config.apiCallRequestHeaders"
                  component={FormikUICustomTable}
                  columns={columns}
                  dataTransforms={{
                    toTable: (options: ApiCallRequestHeader[]) => options,
                    fromTable: (rows: Record<string, unknown>[]) => rows,
                  }}
                  fullWidth
                  data-cy="options"
                />
              </TitledContainer>
            </FormControl>
          </TitledContainer>
        </>
      )}
    </QuestionFormShell>
  );
};
