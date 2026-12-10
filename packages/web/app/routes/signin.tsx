import type { AuthorizeOptions } from '@atproto/oauth-client-browser';
import { type default as React, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import SignInForm from '~/components/SignInForm';
import oauthClientMetadata from '~/config/oauth-client-metadata.json';
import { useOAuthContext } from '~/contexts/OAuthContext';

const base_url = oauthClientMetadata.redirect_uris[0];

export default function Signin(): React.ReactNode {
  const { isLoading, isSignedIn, signIn } = useOAuthContext();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const next = search.get('next');

  useEffect(() => {
    if (!isLoading && isSignedIn) {
      void navigate(next || '/', { replace: true });
    }
  }, [isLoading, isSignedIn, next]);

  return (
    <>
      <h1>Sign in with Atmosphere</h1>
      <SignInForm
        isLoading={isLoading}
        signIn={(input, options) =>
          signIn(
            input,
            next && !base_url.startsWith('http:')
              ? {
                  ...options,
                  redirect_uri: new URL(next, base_url)
                    .href as AuthorizeOptions['redirect_uri'],
                }
              : options,
          )
        }
      />
    </>
  );
}
