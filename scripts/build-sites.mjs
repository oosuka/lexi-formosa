import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { validateVocabularyEntries } from './validate-vocabulary.mjs';

const sourcePublicDir = new URL('../public/', import.meta.url);
const levels = [1, 2, 3];
const vocabularyFilenames = levels.map((level) => `vocabulary-level-${level}.json`);

const temporaryDir = mkdtempSync(join(tmpdir(), 'lexi-formosa-sites-'));
try {
  const publicDir = join(temporaryDir, 'public');
  cpSync(sourcePublicDir, publicDir, {
    recursive: true,
    filter: (source) => basename(source) !== 'wordlists',
  });
  const wordlistDir = join(publicDir, 'wordlists');
  mkdirSync(wordlistDir);

  const entries = levels.flatMap((level, index) => {
    const filename = vocabularyFilenames[index];
    const source = new URL(`wordlists/${filename}`, sourcePublicDir);
    if (!existsSync(source)) {
      throw new Error(`Missing ${filename}. Run npm run setup:data before building for Sites.`);
    }

    const destination = join(wordlistDir, filename);
    copyFileSync(source, destination);
    const words = JSON.parse(readFileSync(destination, 'utf8'));
    if (!Array.isArray(words) || words.length < 10 || words.some((word) => word?.level !== level)) {
      throw new Error(`${filename} must contain at least 10 Level ${level} entries.`);
    }
    return words;
  });
  validateVocabularyEntries(entries);

  const metadata = new URL('wordlists/metadata.json', sourcePublicDir);
  if (existsSync(metadata)) {
    copyFileSync(metadata, join(wordlistDir, 'metadata.json'));
  }

  const dist = fileURLToPath(new URL('../dist', import.meta.url));
  rmSync(dist, { recursive: true, force: true });
  execFileSync(process.execPath, ['node_modules/nuxt/bin/nuxt.mjs', 'generate'], {
    env: { ...process.env, LEXI_FORMOSA_SITES_PUBLIC_DIR: publicDir, NUXT_APP_BASE_URL: '/' },
    stdio: 'inherit',
  });
  mkdirSync(join(dist, 'server'), { recursive: true });
  copyFileSync(new URL('../sites/worker.mjs', import.meta.url), join(dist, 'server/index.js'));
  copyFileSync(
    new URL('../sites/learning-validation.mjs', import.meta.url),
    join(dist, 'server/learning-validation.mjs')
  );
} finally {
  rmSync(temporaryDir, { recursive: true, force: true });
}
