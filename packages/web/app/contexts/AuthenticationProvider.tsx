import { Client } from '@atproto/lex-client';
import { useEffect, useMemo } from 'react';
import type React from 'react';
import { useLocation, useNavigate } from 'react-router';

import { AuthenticationContext } from './AuthenticationContext';
import { useOAuthContext } from './OAuthContext';

export function AuthenticationProvider({
  children,
}: React.PropsWithChildren): React.ReactNode {
  const { session, isLoading } = useOAuthContext();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  useEffect(() => {
    if (!(session || isLoading)) {
      void navigate(
        `/signin?next=${encodeURIComponent(`${pathname}${search}`)}`,
      );
    }
  }, [session, isLoading, pathname, search]);

  const client = useMemo(() => {
    if (session) {
      const client: Client = new Client(session);
      client.assertAuthenticated();
      return client;
    }
  }, [session]);

  return client ? (
    <AuthenticationContext value={{ client }}>{children}</AuthenticationContext>
  ) : null;
}
