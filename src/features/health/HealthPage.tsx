import { useEffect } from 'react';

export function HealthPage() {
  useEffect(() => {
    document.title = 'Health — Avezun';
  }, []);

  return (
    <main>
      <h1>Avezun OK</h1>
      <p>
        Build timestamp:{' '}
        <time dateTime={__APP_BUILD_TIMESTAMP__}>
          {__APP_BUILD_TIMESTAMP__}
        </time>
      </p>
    </main>
  );
}
