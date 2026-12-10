import { type default as React } from 'react';

import EntryForm from '~/components/EntryForm';
import { AuthenticationProvider } from '~/contexts/AuthenticationProvider';

export default function NewEntryPage(): React.ReactNode {
  return (
    <AuthenticationProvider>
      <main>
        <h1>New entry</h1>
        <EntryForm />
      </main>
    </AuthenticationProvider>
  );
}
