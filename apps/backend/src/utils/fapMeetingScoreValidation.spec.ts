import { validateMeetingScore } from './fapMeetingScoreValidation';

const numericConfig = {
  minGrade: 1,
  maxGrade: 10,
  decimalPoints: 2,
  nonNumericOptions: [],
};

const classificationConfig = {
  minGrade: 1,
  maxGrade: 10,
  decimalPoints: 0,
  nonNumericOptions: ['excellent', 'good', 'fair', 'poor'],
};

describe('validateMeetingScore', () => {
  it('accepts in-range numeric scores within the allowed decimals', () => {
    expect(validateMeetingScore('1', numericConfig)).toBeNull();
    expect(validateMeetingScore('10', numericConfig)).toBeNull();
    expect(validateMeetingScore('4.5', numericConfig)).toBeNull();
    expect(validateMeetingScore('4.56', numericConfig)).toBeNull();
    expect(validateMeetingScore(' 4.5 ', numericConfig)).toBeNull();
  });

  it('rejects numeric scores outside the configured range', () => {
    const below = validateMeetingScore('0', numericConfig);
    expect(below).toEqual(expect.stringContaining('between 1 and 10'));
    expect(below).not.toBeNull();
    expect(validateMeetingScore('10.1', numericConfig)).not.toBeNull();
    expect(validateMeetingScore('-1', numericConfig)).not.toBeNull();
  });

  it('rejects numeric scores with too many decimals', () => {
    expect(validateMeetingScore('4.567', numericConfig)).toEqual(
      expect.stringContaining('at most 2 decimal points')
    );
    expect(validateMeetingScore('4.5', classificationConfig)).toEqual(
      expect.stringContaining('at most 0 decimal points')
    );
  });

  it('accepts configured classification options and rejects anything else', () => {
    expect(validateMeetingScore('excellent', classificationConfig)).toBeNull();
    expect(validateMeetingScore('poor', classificationConfig)).toBeNull();

    const invalid = validateMeetingScore('banana', classificationConfig);
    expect(invalid).toEqual(
      expect.stringContaining('one of: excellent, good, fair, poor')
    );

    // case-sensitive: the UI offers the exact configured strings
    expect(
      validateMeetingScore('Excellent', classificationConfig)
    ).not.toBeNull();
  });

  it('rejects classification labels when the call is purely numeric', () => {
    expect(validateMeetingScore('excellent', numericConfig)).toEqual(
      expect.stringContaining('a number between 1 and 10')
    );
  });

  it('accepts numeric scores on a mixed (numeric + classification) call', () => {
    expect(validateMeetingScore('7', classificationConfig)).toBeNull();
    expect(validateMeetingScore('7.5', classificationConfig)).not.toBeNull();
  });
});
