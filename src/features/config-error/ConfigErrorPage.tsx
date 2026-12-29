import { useEffect } from 'react';
import type { SupabaseEnvVarName } from '@/lib/env';

interface ConfigErrorPageProps {
  missingVars: SupabaseEnvVarName[];
}

export function ConfigErrorPage({ missingVars }: ConfigErrorPageProps) {
  useEffect(() => {
    document.title = 'Configuration Error — Avezun';
  }, []);

  return (
    <main>
      <h1>Configuration Error</h1>
      <p>
        The application cannot initialize the backend client because the
        following required environment variable(s) are missing:
      </p>
      <ul>
        {missingVars.map((varName) => (
          <li key={varName}>
            <code>{varName}</code>
          </li>
        ))}
      </ul>
      <p>
        Set these variables in your environment or <code>.env.local</code> file
        and reload the page.
      </p>
    </main>
  );
}
