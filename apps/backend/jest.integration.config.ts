import type { Config } from 'jest';

import unitConfig from './jest.unit.config';

const config: Config = {
  ...unitConfig,
  testRegex: '(/__tests__/.*|(\\.|/)(test))\\.[jt]sx?$',
};

export default config;
