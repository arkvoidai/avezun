/* global process, console */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(rootDir, 'src', 'games', 'shared');
const destDir = path.join(rootDir, 'supabase', 'functions', '_shared', 'games');
const checkOnly = process.argv.includes('--check');

async function main() {
  const entries = (await fs.readdir(srcDir)).filter((name) =>
    name.endsWith('.ts'),
  );
  entries.sort();

  if (entries.length === 0) {
    throw new Error(`No .ts files found in ${srcDir}`);
  }

  await fs.mkdir(destDir, { recursive: true });
  const mismatches = [];

  for (const file of entries) {
    const srcContent = await fs.readFile(path.join(srcDir, file), 'utf8');
    const destPath = path.join(destDir, file);
    let destContent = null;
    try {
      destContent = await fs.readFile(destPath, 'utf8');
    } catch {
      destContent = null;
    }

    if (destContent !== srcContent) {
      if (checkOnly) {
        mismatches.push(file);
      } else {
        await fs.writeFile(destPath, srcContent, 'utf8');
      }
    }
  }

  if (checkOnly) {
    const destEntries = (await fs.readdir(destDir)).filter((name) =>
      name.endsWith('.ts'),
    );
    const extraDest = destEntries.filter((name) => !entries.includes(name));
    if (extraDest.length > 0) {
      mismatches.push(...extraDest.map((name) => `${name} (stale copy)`));
    }

    if (mismatches.length > 0) {
      console.error(
        `Shared game files out of sync with supabase/functions/_shared/games/: ${mismatches.join(', ')}. Run "npm run sync:shared".`,
      );
      process.exit(1);
    }
    console.log(
      `Shared game files verified in sync (${entries.length} modules).`,
    );
  } else {
    console.log(
      `Synchronized ${entries.length} shared game modules to supabase/functions/_shared/games/.`,
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
