import type { Client, DidString } from '@atproto/lex-client';
import { createContext, useContext } from 'react';

export interface AuthenticationValue {
  client: AuthenticatedClient;
}

export type AuthenticatedClient = Client & { did: DidString };

export const AuthenticationContext = createContext<
  AuthenticationValue | undefined
>(undefined);

export function useAuthentication(): AuthenticationValue {
  const value = useContext(AuthenticationContext);
  if (!value) {
    throw new Error(
      'AuthenticationContext must be used within an AuthenticationProvider',
    );
  }
  return value;
}
