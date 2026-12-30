import { TypedDocumentNode } from '@graphql-typed-document-node/core';
import { Variables } from 'graphql-request';
import { useCallback, useEffect, useState } from 'react';

import { useGraphQLClient } from './useDataApi';

type QueryOptions = {
  skip?: boolean;
  suppressSnackbar?: boolean;
};

export function useQuery<TResult, TVariables extends Variables>(
  document: TypedDocumentNode<TResult, TVariables>,
  variables?: TVariables,
  { skip = false, suppressSnackbar }: QueryOptions = {}
) {
  const createClient = useGraphQLClient(suppressSnackbar);
  const [data, setData] = useState<TResult | null>(null);
  const [loading, setLoading] = useState(!skip);
  const [refetchCount, setRefetchCount] = useState(0);
  const variablesKey = JSON.stringify(variables ?? {});

  useEffect(() => {
    if (skip) {
      setLoading(false);

      return;
    }

    let unmounted = false;
    setLoading(true);

    createClient()
      .request<TResult, Variables>(document, JSON.parse(variablesKey))
      .then((result) => {
        if (!unmounted) {
          setData(result);
        }
      })
      .finally(() => {
        if (!unmounted) {
          setLoading(false);
        }
      });

    return () => {
      unmounted = true;
    };
  }, [createClient, document, variablesKey, skip, refetchCount]);

  const refetch = useCallback(() => setRefetchCount((count) => count + 1), []);

  return { data, loading, refetch, setData };
}
