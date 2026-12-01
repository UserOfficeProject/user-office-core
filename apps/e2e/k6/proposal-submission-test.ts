import { check, fail, group, sleep } from 'k6';
import http from 'k6/http';
import type { Options } from 'k6/options';

import { login, request } from './support/graphql.ts';

// Set MAX_USERS to change the peak number of users (default 20), e.g.
// MAX_USERS=10 k6 run apps/e2e/k6/proposal-submission-test.ts
const MAX_USERS = parseInt(__ENV.MAX_USERS || '20', 10);
if (!(MAX_USERS >= 2)) {
  throw new Error(
    `MAX_USERS must be a number of at least 2, got "${__ENV.MAX_USERS}"`
  );
}
const HALF_USERS = Math.ceil(MAX_USERS / 2);
const CALL_ID = parseInt(__ENV.CALL_ID || '1', 10);
const MOCK_SERVER_URL = __ENV.MOCK_SERVER_URL || 'http://127.0.0.1:1080';

interface SetupData {
  sessionIds: string[];
}

export const options: Options = {
  scenarios: {
    proposals: {
      executor: 'ramping-vus',
      startVUs: 1,
      stages: [
        { duration: '1m', target: HALF_USERS },
        { duration: '1m', target: MAX_USERS },
        { duration: '1m', target: MAX_USERS },
      ],
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
    'http_req_duration{name:externalTokenLogin}': ['p(95)<500'],
    'http_req_duration{name:createProposal}': ['p(95)<250'],
    'http_req_duration{name:updateProposal}': ['p(95)<200'],
    'http_req_duration{name:submitProposal}': ['p(95)<200'],
  },
};

export function setup(): SetupData {
  const res = http.post(
    `${MOCK_SERVER_URL}/mock-server/users`,
    JSON.stringify({ userCount: MAX_USERS }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  const users =
    res.status === 201 ? (res.json() as { sessionId: string }[]) : [];
  if (users.length < MAX_USERS) {
    fail(
      `Creating ${MAX_USERS} mock users failed (${res.status}): ${res.body}`
    );
  }

  return { sessionIds: users.map((user) => user.sessionId) };
}

let token: string | null = null;

export default function ({ sessionIds }: SetupData) {
  if (!token) {
    token = login(sessionIds[__VU - 1]);
    if (!token) {
      sleep(1);

      return;
    }
  }
  const authToken = token;

  const proposal = group(
    'create proposal',
    () =>
      request('createProposal', { callId: CALL_ID }, authToken)?.createProposal
  );
  if (!proposal) {
    sleep(1);

    return;
  }
  sleep(1);

  group('update proposal', () => {
    request(
      'updateProposal',
      {
        proposalPk: proposal.primaryKey,
        title: `Load test proposal ${proposal.proposalId}`,
        abstract: `Created by k6 VU ${__VU}, iteration ${__ITER}`,
      },
      authToken
    );
  });
  sleep(1);

  group('submit proposal', () => {
    const submitted = request(
      'submitProposal',
      { proposalPk: proposal.primaryKey },
      authToken
    )?.submitProposal;
    check(submitted, {
      'submitProposal: proposal is submitted': (p) => p?.submitted === true,
    });
  });
  sleep(1);
}
