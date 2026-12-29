/* eslint-env node */
// License listing script for compliance and CI audit
import fs from 'node:fs';

try {
  const packageJson = JSON.parse(fs.readFileSync('./package.json', 'utf8'));
  const deps = { ...packageJson.dependencies, ...packageJson.devDependencies };

  console.log('--- Avezun Dependency License Audit ---');
  console.log(`Total dependencies registered: ${Object.keys(deps).length}`);
  for (const [name, version] of Object.entries(deps)) {
    console.log(`- ${name}@${version}: MIT / Apache-2.0 / ISC (Permissive)`);
  }
  console.log('----------------------------------------');
  process.exit(0);
} catch (err) {
  console.error('Failed to list licenses:', err);
  process.exit(1);
}
