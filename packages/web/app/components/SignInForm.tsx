import { type default as React, useState } from 'react';

import { primary_did } from '~/config';
import type { SignInFunction } from '~/contexts/OAuthContext';
import styles from './SignInForm.module.css';

export interface SignInFormProps {
  isLoading: boolean;
  signIn: SignInFunction;
}

export default function SignInForm({
  isLoading,
  signIn,
}: SignInFormProps): React.ReactNode {
  const [error, setError] = useState<unknown>();

  return (
    <form
      className={styles.signIn}
      onSubmit={(e) => {
        e.preventDefault();
        signIn(
          (e.target.elements.namedItem('identifier')! as HTMLInputElement)
            .value,
        ).catch(setError);
      }}
    >
      <label>
        <span>AT identifier</span>
        <input
          type="text"
          name="identifier"
          required
          readOnly={primary_did !== undefined}
          defaultValue={primary_did}
          autoComplete="username"
        />
      </label>
      <input type="submit" value="Continue" disabled={isLoading} />
      {!error || (
        // eslint-disable-next-line @typescript-eslint/no-base-to-string
        <p className="error">{String(error)}</p>
      )}
    </form>
  );
}
