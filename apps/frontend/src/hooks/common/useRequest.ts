import { TypedDocumentNode } from '@graphql-typed-document-node/core';
import { Variables } from 'graphql-request';
import { useSnackbar, VariantType } from 'notistack';
import { useCallback, useState } from 'react';

import { useGraphQLClient } from './useDataApi';

type FeedbackOptions = {
  toastSuccessMessage?: string;
  toastSuccessMessageVariant?: VariantType;
};

export function useRequest(suppressSnackbar?: boolean) {
  const createClient = useGraphQLClient(suppressSnackbar);

  return useCallback(
    <TResult, TVariables extends Variables>(
      document: TypedDocumentNode<TResult, TVariables>,
      variables?: TVariables
    ): Promise<TResult> =>
      createClient().request<TResult, Variables>(
        document,
        (variables ?? {}) as Variables
      ),
    [createClient]
  );
}

export function useRequestWithFeedback() {
  const request = useRequest();
  const { enqueueSnackbar } = useSnackbar();
  const [isExecutingCall, setIsExecutingCall] = useState(false);

  const requestWithFeedback = useCallback(
    async <TResult, TVariables extends Variables>(
      document: TypedDocumentNode<TResult, TVariables>,
      variables?: TVariables,
      options?: FeedbackOptions
    ): Promise<TResult> => {
      setIsExecutingCall(true);
      try {
        const result = await request(document, variables);

        if (options?.toastSuccessMessage) {
          enqueueSnackbar(options.toastSuccessMessage, {
            variant: options.toastSuccessMessageVariant ?? 'success',
            className: 'snackbar-success',
            autoHideDuration: 10000,
          });
        }

        return result;
      } finally {
        setIsExecutingCall(false);
      }
    },
    [request, enqueueSnackbar]
  );

  return { request: requestWithFeedback, isExecutingCall };
}
