import type {
  CreateProposalMutation,
  CreateProposalMutationVariables,
  ExternalTokenLoginMutation,
  ExternalTokenLoginMutationVariables,
  SubmitProposalMutation,
  SubmitProposalMutationVariables,
  UpdateProposalMutation,
  UpdateProposalMutationVariables,
} from '@user-office-software-libs/shared-types';
import { check } from 'k6';
import http from 'k6/http';

const GRAPHQL_URL = __ENV.GRAPHQL_URL || 'http://127.0.0.1:4000/graphql';
const LOGIN_REDIRECT_URI =
  __ENV.LOGIN_REDIRECT_URI || 'http://localhost:3000/external-auth';
const SDK_PATH = __ENV.SDK_PATH || '../../../frontend/src/generated/sdk.ts';

interface Operations {
  externalTokenLogin: [
    ExternalTokenLoginMutation,
    ExternalTokenLoginMutationVariables,
  ];
  createProposal: [CreateProposalMutation, CreateProposalMutationVariables];
  updateProposal: [UpdateProposalMutation, UpdateProposalMutationVariables];
  submitProposal: [SubmitProposalMutation, SubmitProposalMutationVariables];
}

const DOCUMENTS = loadDocuments();

function loadDocuments(): Record<keyof Operations, string> {
  const sdk = open(SDK_PATH);
  const blocks = new Map(
    Array.from(sdk.matchAll(/export const (\w+) = gql`([\s\S]*?)`;/g), (m) => [
      m[1],
      m[2],
    ])
  );
  const build = (name: string) => {
    const names = new Set([name]);
    for (const n of names) {
      for (const [, ref] of blocks.get(n)!.matchAll(/\$\{(\w+)\}/g)) {
        names.add(ref);
      }
    }

    return [...names]
      .map((n) => blocks.get(n)!.replace(/\$\{\w+\}/g, ''))
      .join('\n');
  };

  return {
    externalTokenLogin: build('ExternalTokenLoginDocument'),
    createProposal: build('CreateProposalDocument'),
    updateProposal: build('UpdateProposalDocument'),
    submitProposal: build('SubmitProposalDocument'),
  };
}

export function request<T extends keyof Operations>(
  operation: T,
  variables: Operations[T][1],
  token?: string
): Operations[T][0] | null {
  const res = http.post(
    GRAPHQL_URL,
    JSON.stringify({ query: DOCUMENTS[operation], variables }),
    {
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      tags: { name: operation },
    }
  );
  const ok = check(res, {
    [`${operation}: succeeded`]: (r) =>
      r.status === 200 &&
      !r.json('errors') &&
      r.json(`data.${operation}`) != null,
  });
  if (!ok) {
    console.error(`${operation} failed for VU ${__VU}: ${res.body}`);

    return null;
  }

  return res.json('data') as Operations[T][0];
}

export function login(sessionId: string): string | null {
  return (
    request('externalTokenLogin', {
      externalToken: sessionId,
      redirectUri: LOGIN_REDIRECT_URI,
    })?.externalTokenLogin ?? null
  );
}
