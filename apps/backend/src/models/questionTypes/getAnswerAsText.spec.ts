import 'reflect-metadata';
import { container } from 'tsyringe';

import { Tokens } from '../../config/Tokens';
import { AdminDataSource } from '../../datasources/AdminDataSource';
import { dummyQuestionTemplateRelationFactory } from '../../datasources/mockups/QuestionaryDataSource';
import { Answer } from '../Questionary';
import { Settings, SettingsId } from '../Settings';
import { DataType, QuestionTemplateRelation } from '../Template';
import { Unit } from '../Unit';
import { createConfig, getAnswerAsText } from './QuestionRegistry';

const createAnswer = (
  dataType: DataType,
  value: unknown,
  config: Record<string, unknown> = {},
  answerId: number | null = 1
) =>
  new Answer(
    answerId,
    dummyQuestionTemplateRelationFactory({
      question: { dataType },
      config: createConfig<QuestionTemplateRelation['config']>(
        dataType,
        config
      ),
    }),
    value
  );

const meter = new Unit('meter', 'meter', 'length', 'm', 'x');

beforeEach(() => {
  const adminDataSource = container.resolve<AdminDataSource>(
    Tokens.AdminDataSource
  );
  jest
    .spyOn(adminDataSource, 'getSetting')
    .mockImplementation(async (id: SettingsId) => {
      const formats: Partial<Record<SettingsId, string>> = {
        [SettingsId.DATE_FORMAT]: 'dd-MM-yyyy',
        [SettingsId.DATE_TIME_FORMAT]: 'dd-MM-yyyy HH:mm',
      };
      const format = formats[id];

      return format ? new Settings(id, format, '') : null;
    });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('getAnswerAsText', () => {
  it.each([
    [true, 'Yes'],
    [false, 'No'],
    [null, null],
  ])('Boolean %p -> %p', async (value, expected) => {
    await expect(
      getAnswerAsText(createAnswer(DataType.BOOLEAN, value))
    ).resolves.toBe(expected);
  });

  it.each([
    ['hello', 'hello'],
    ['', null],
    [null, null],
  ])('TextInput %p -> %p', async (value, expected) => {
    await expect(
      getAnswerAsText(createAnswer(DataType.TEXT_INPUT, value))
    ).resolves.toBe(expected);
  });

  it.each([
    [
      '<p>Hello <strong>world</strong> &amp; you</p><p>Line 2</p>',
      'Hello world & you Line 2',
    ],
    ['<p></p>', null],
    ['', null],
  ])('RichTextInput %p -> %p', async (value, expected) => {
    await expect(
      getAnswerAsText(createAnswer(DataType.RICH_TEXT_INPUT, value))
    ).resolves.toBe(expected);
  });

  it.each([
    [{ value: 5, unit: meter }, '5 m'],
    [{ value: 0, unit: meter }, '0 m'],
    [{ value: 5, unit: null }, '5'],
    [{ value: '', unit: meter }, null],
  ])('NumberInput %p -> %p', async (value, expected) => {
    await expect(
      getAnswerAsText(createAnswer(DataType.NUMBER_INPUT, value))
    ).resolves.toBe(expected);
  });

  it.each([
    [{ min: 1, max: 2, unit: meter }, '1 – 2 m'],
    [{ min: 1, max: null, unit: null }, '1 – unspecified'],
    [{ min: null, max: null, unit: meter }, null],
  ])('Interval %p -> %p', async (value, expected) => {
    await expect(
      getAnswerAsText(createAnswer(DataType.INTERVAL, value))
    ).resolves.toBe(expected);
  });

  it.each([DataType.SELECTION_FROM_OPTIONS, DataType.DYNAMIC_MULTIPLE_CHOICE])(
    '%s joins selected options',
    async (dataType) => {
      await expect(
        getAnswerAsText(createAnswer(dataType, ['A', 'B']))
      ).resolves.toBe('A, B');
      await expect(getAnswerAsText(createAnswer(dataType, []))).resolves.toBe(
        null
      );
    }
  );

  it('Date uses the date format setting', async () => {
    await expect(
      getAnswerAsText(createAnswer(DataType.DATE, '2026-12-14T10:30:00'))
    ).resolves.toBe('14-12-2026');
    await expect(
      getAnswerAsText(
        createAnswer(DataType.DATE, '2026-12-14T10:30:00', {
          includeTime: true,
        })
      )
    ).resolves.toBe('14-12-2026 10:30');
    await expect(
      getAnswerAsText(createAnswer(DataType.DATE, null))
    ).resolves.toBe(null);
  });

  it('DateTimeRange formats both ends', async () => {
    await expect(
      getAnswerAsText(
        createAnswer(DataType.DATE_TIME_RANGE, {
          dateTimeRanges: [
            { from: '2026-12-14T10:00:00', to: '2026-12-15T12:00:00' },
          ],
        })
      )
    ).resolves.toBe('14-12-2026 10:00 - 15-12-2026 12:00');
    await expect(
      getAnswerAsText(
        createAnswer(DataType.DATE_TIME_RANGE, { dateTimeRanges: [] })
      )
    ).resolves.toBe(null);
  });

  it('FileUpload returns file names', async () => {
    await expect(
      getAnswerAsText(
        createAnswer(DataType.FILE_UPLOAD, [{ id: 'a' }, { id: 'b' }])
      )
    ).resolves.toBe('name, name');
    await expect(
      getAnswerAsText(createAnswer(DataType.FILE_UPLOAD, []))
    ).resolves.toBe(null);
  });

  it('InstrumentPicker returns instrument names', async () => {
    await expect(
      getAnswerAsText(
        createAnswer(DataType.INSTRUMENT_PICKER, [{ instrumentId: '1' }])
      )
    ).resolves.toBe('Dummy instrument 1');
    await expect(
      getAnswerAsText(createAnswer(DataType.INSTRUMENT_PICKER, null))
    ).resolves.toBe(null);
  });

  it('InstrumentPicker includes requested time when configured', async () => {
    await expect(
      getAnswerAsText(
        createAnswer(
          DataType.INSTRUMENT_PICKER,
          [{ instrumentId: '1', timeRequested: 3 }],
          { requestTime: true }
        )
      )
    ).resolves.toBe('Dummy instrument 1 (3 day)');
  });

  it('TechniquePicker returns technique names', async () => {
    await expect(
      getAnswerAsText(createAnswer(DataType.TECHNIQUE_PICKER, [1, 2]))
    ).resolves.toBe('Dummy technique 1, Dummy technique 2');
    await expect(
      getAnswerAsText(createAnswer(DataType.TECHNIQUE_PICKER, null))
    ).resolves.toBe(null);
  });

  it.each([
    DataType.EMBELLISHMENT,
    DataType.GENERIC_TEMPLATE,
    DataType.SAMPLE_DECLARATION,
    DataType.PROPOSAL_BASIS,
    DataType.SAMPLE_BASIS,
    DataType.VISIT_BASIS,
  ])('%s returns null', async (dataType) => {
    await expect(
      getAnswerAsText(createAnswer(dataType, 'anything'))
    ).resolves.toBe(null);
  });
});
