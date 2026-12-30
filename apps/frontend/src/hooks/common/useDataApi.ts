/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  GraphQLClient,
  ClientError,
  RequestOptions,
  Variables,
} from 'graphql-request';
import { VariablesAndRequestHeadersArgs } from 'graphql-request/build/legacy/helpers/types';
import { jwtDecode } from 'jwt-decode';
import { useSnackbar, ProviderContext } from 'notistack';
import { useCallback, useContext } from 'react';

import { FeatureContext } from 'context/FeatureContextProvider';
import { IdleContext } from 'context/IdleContextProvider';
import { SettingsContext } from 'context/SettingsContextProvider';
import { UserContext } from 'context/UserContextProvider';
import { FeatureId, getSdk, SettingsId } from 'generated/sdk';
import { RequestQuery } from 'utils/utilTypes';

const endpoint = new URL('/graphql', window.location.origin).toString();

const clientNameHeader = 'apollographql-client-name';
const clientName = 'UOP frontend';

export async function sendClientLog(
  errorPayload: string,
  token?: string | null
) {
  if (!token) return;

  try {
    await getSdk(
      new GraphQLClient(endpoint)
        .setHeader(clientNameHeader, clientName)
        .setHeader('authorization', `Bearer ${token}`)
    ).addClientLog({ error: errorPayload });
  } catch (sendError) {
    console.error('Failed to send client log', sendError);
  }
}

const notifyAndLog = async (
  enqueueSnackbar: ProviderContext['enqueueSnackbar'],
  userMessage: string,
  error: ClientError | string,
  suppressedSnackbar: boolean,
  writeToServerLog = true,
  token?: string
) => {
  if (!suppressedSnackbar) {
    enqueueSnackbar(userMessage, {
      variant: 'error',
      preventDuplicate: true,
      className: 'snackbar-error',
    });
  }

  console.error({ userMessage, error });

  if (writeToServerLog) {
    await sendClientLog(JSON.stringify({ userMessage, error }), token);
  }
};

export function getUnauthorizedApi() {
  return getSdk(
    new GraphQLClient(endpoint).setHeader(clientNameHeader, clientName)
  );
}

export function getAuthorizedApi(token: string) {
  return getSdk(
    new GraphQLClient(endpoint)
      .setHeader(clientNameHeader, clientName)
      .setHeader('authorization', `Bearer ${token}`)
  );
}

class UnauthorizedGraphQLClient extends GraphQLClient {
  constructor(
    private endpoint: string,
    private enqueueSnackbar: ProviderContext['enqueueSnackbar']
  ) {
    super(endpoint);
    this.setHeader(clientNameHeader, clientName);
  }

  async request<T = unknown, V extends Variables = Variables>(
    query: RequestQuery<T, V> | RequestOptions<V, T>,
    ...variablesAndRequestHeaders: VariablesAndRequestHeadersArgs<V>
  ): Promise<T> {
    return super
      .request<T, V>(query as RequestQuery<T, V>, ...variablesAndRequestHeaders)
      .catch((error) => {
        if (!error || !error.response) {
          notifyAndLog(
            this.enqueueSnackbar,
            'No response received from server',
            error,
            false,
            false
          );
        } else if (
          error.response.error &&
          error.response.error.includes('ECONNREFUSED')
        ) {
          notifyAndLog(
            this.enqueueSnackbar,
            'Connection problem!',
            error,
            false,
            false
          );
        } else {
          notifyAndLog(
            this.enqueueSnackbar,
            'Something went wrong!',
            error,
            false
          );
        }

        throw error;
      });
  }
}

class AuthorizedGraphQLClient extends GraphQLClient {
  private renewalDate: number;
  private externalToken: string;

  constructor(
    private endpoint: string,
    private token: string,
    private enqueueSnackbar: ProviderContext['enqueueSnackbar'],
    private onSessionExpired: () => void,
    private handleUserActive: () => void,
    private isIdle: boolean,
    private suppressSnackbar: boolean,
    private isIdleContextEnabled?: boolean,
    private tokenRenewed?: (newToken: string) => void,
    private externalAuthLoginUrl?: string
  ) {
    super(endpoint);
    this.setHeader(clientNameHeader, clientName);
    token && this.setHeader('authorization', `Bearer ${token}`);
    this.renewalDate = this.getRenewalDate(token);
    this.externalToken = this.getExternalToken(token);
    this.suppressSnackbar = suppressSnackbar;
  }

  async request<T = unknown, V extends Variables = Variables>(
    query: RequestQuery<T, V> | RequestOptions<V, T>,
    ...variablesAndRequestHeaders: VariablesAndRequestHeadersArgs<V>
  ): Promise<T> {
    const nowTimestampSeconds = Date.now() / 1000;
    if (this.renewalDate < nowTimestampSeconds) {
      try {
        const data = await getUnauthorizedApi().getToken({
          token: this.token,
        });

        const newToken = data.token;
        this.setHeader('authorization', `Bearer ${newToken}`);
        this.tokenRenewed && this.tokenRenewed(newToken as string);
        this.token = newToken;
        this.renewalDate = this.getRenewalDate(this.token);
        this.externalToken = this.getExternalToken(this.token);
      } catch (error) {
        notifyAndLog(
          this.enqueueSnackbar,
          'Server rejected user credentials',
          JSON.stringify(error),
          this.suppressSnackbar,
          true,
          this.token
        );
        this.onSessionExpired();
      }
    }

    if (this.isIdleContextEnabled && !this.isIdle && this.externalToken) {
      this.handleUserActive();
    }

    return super
      .request<T, V>(query as RequestQuery<T, V>, ...variablesAndRequestHeaders)
      .catch((error) => {
        if (!error || !error.response) {
          notifyAndLog(
            this.enqueueSnackbar,
            'No response received from server',
            error,
            this.suppressSnackbar,
            false,
            this.token
          );
        } else if (
          error.response.error &&
          error.response.error.includes('ECONNREFUSED')
        ) {
          notifyAndLog(
            this.enqueueSnackbar,
            'Connection problem!',
            error,
            this.suppressSnackbar,
            false,
            this.token
          );
        } else if (
          error.response.errors &&
          error.response.errors[0].message === 'EXTERNAL_TOKEN_INVALID' &&
          this.externalAuthLoginUrl
        ) {
          notifyAndLog(
            this.enqueueSnackbar,
            'Your session has expired, you will need to log in again through the external homepage',
            error,
            this.suppressSnackbar,
            false,
            this.token
          );
          this.onSessionExpired();
        } else if ((jwtDecode(this.token) as any).exp < nowTimestampSeconds) {
          notifyAndLog(
            this.enqueueSnackbar,
            'Your session has expired, you will need to log in again.',
            error,
            this.suppressSnackbar,
            false,
            this.token
          );
          this.onSessionExpired();
        } else {
          const [graphQLError] = error.response?.errors ?? [];

          notifyAndLog(
            this.enqueueSnackbar,
            graphQLError?.message || 'Something went wrong!',
            error,
            this.suppressSnackbar,
            true,
            this.token
          );
        }

        throw error;
      });
  }

  private getRenewalDate(token: string): number {
    const oneHour = 3600;

    return (jwtDecode(token) as any).iat + oneHour;
  }

  private getExternalToken(token: string): string {
    return (jwtDecode(token) as any).externalToken;
  }
}

export function useGraphQLClient(suppressSnackbar?: boolean) {
  const settingsContext = useContext(SettingsContext);
  const featureContext = useContext(FeatureContext);
  const externalAuthLoginUrl = settingsContext.settingsMap.get(
    SettingsId.EXTERNAL_AUTH_LOGIN_URL
  )?.settingsValue;
  const isIdleContextEnabled = featureContext.featuresMap.get(
    FeatureId.STFC_IDLE_TIMER
  )?.isEnabled;

  const { token, handleNewToken, handleSessionExpired } =
    useContext(UserContext);
  const { handleUserActive, isIdle } = useContext(IdleContext);
  const { enqueueSnackbar } = useSnackbar();

  return useCallback(
    (): GraphQLClient =>
      token
        ? new AuthorizedGraphQLClient(
            endpoint,
            token,
            enqueueSnackbar,
            () => {
              handleSessionExpired();
            },
            handleUserActive,
            isIdle,
            suppressSnackbar ? true : false,
            isIdleContextEnabled ? isIdleContextEnabled : undefined,
            handleNewToken,
            externalAuthLoginUrl ? externalAuthLoginUrl : undefined
          )
        : new GraphQLClient(endpoint).setHeader(clientNameHeader, clientName),
    [
      token,
      enqueueSnackbar,
      handleUserActive,
      isIdle,
      suppressSnackbar,
      isIdleContextEnabled,
      handleNewToken,
      externalAuthLoginUrl,
      handleSessionExpired,
    ]
  );
}

export function useDataApi(suppressSnackbar?: boolean) {
  const createClient = useGraphQLClient(suppressSnackbar);

  return useCallback(() => getSdk(createClient()), [createClient]);
}

export function useUnauthorizedApi() {
  const { enqueueSnackbar } = useSnackbar();

  return useCallback(
    () => getSdk(new UnauthorizedGraphQLClient(endpoint, enqueueSnackbar)),
    [enqueueSnackbar]
  );
}
