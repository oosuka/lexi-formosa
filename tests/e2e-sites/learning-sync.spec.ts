import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { expect, test } from '@playwright/test';

import packageJson from '../../package.json' with { type: 'json' };
import type { LearningSnapshot } from '../../shared/types/learning';
import type { VocabEntry } from '../../shared/types/vocabulary';
import { createSitesDatabase } from '../fixtures/sites-db.mjs';

const origin = 'https://lexi-formosa.test';
const assetRoot = resolve('dist/client');
const contentTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
};
const testUser = 'sites-e2e-owner';
const cacheKey = 'lexi-formosa-sites-learning-cache-v1';
const legacyScoreKey = 'lexi-formosa-high-scores-v2';
const legacyProgressKey = 'lexi-formosa-learning-progress-v1';

const assets = {
  async fetch(request: Request): Promise<Response> {
    const pathname = decodeURIComponent(new URL(request.url).pathname);
    const filename = resolve(assetRoot, `.${pathname === '/' ? '/index.html' : pathname}`);
    if (!filename.startsWith(assetRoot + sep)) return new Response(null, { status: 404 });
    try {
      return new Response(await readFile(filename), {
        headers: { 'Content-Type': contentTypes[extname(filename)] ?? 'application/octet-stream' },
      });
    } catch {
      return new Response(null, { status: 404 });
    }
  },
};

test('Sites の配信ビルドで既存記録の取り込み、再送、端末間の引き継ぎを行う', async ({
  browser,
}) => {
  const { default: worker } = await import(
    new URL('../../dist/server/index.js', import.meta.url).href
  );
  const dictionary = JSON.parse(
    await readFile(resolve(assetRoot, 'wordlists/vocabulary-level-1.json'), 'utf8')
  ) as VocabEntry[];
  const wordsByTrad = new Map(dictionary.map((word) => [word.trad, word]));
  const DB = createSitesDatabase();
  let offline = false;
  const legacyScores = JSON.stringify({
    1: { score: 30, streak: 3 },
    2: { score: 0, streak: 0 },
    3: { score: 0, streak: 0 },
  });

  const first = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const second = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    // Route the production worker and its assets through an isolated in-memory database.
    for (const context of [first, second]) {
      await context.route(`${origin}/**`, async (route) => {
        const request = route.request();
        if (offline && request.method() === 'POST') {
          await route.abort();
          return;
        }
        const headers = new Headers(await request.allHeaders());
        headers.set('oai-authenticated-user-id', testUser);
        const response = await worker.fetch(
          new Request(request.url(), {
            method: request.method(),
            headers,
            body: request.postData() ?? undefined,
          }),
          { DB, ASSETS: assets }
        );
        await route.fulfill({
          status: response.status,
          headers: Object.fromEntries(response.headers),
          body: Buffer.from(await response.arrayBuffer()),
        });
      });
    }

    await first.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
      key: legacyScoreKey,
      value: legacyScores,
    });
    const page = await first.newPage();
    await page.goto(origin);
    await expect(page.getByText('学習記録を同期済み')).toBeVisible();
    await expect(page.getByText(`v${packageJson.version}`, { exact: true })).toBeVisible();
    await expect(page.getByText('30点', { exact: true }).first()).toBeVisible();
    await page.getByRole('button', { name: /ゲームを始める/ }).click();

    for (let index = 0; index < 10; index += 1) {
      const trad = await page.locator('.question-stage__trad').textContent();
      const word = wordsByTrad.get(trad ?? '');
      if (!word) throw new Error('出題語が配信辞書にありません');
      const choices = page.locator('.choice-card');
      await expect(choices).toHaveCount(4);
      const correct = choices.filter({
        has: page.getByText(word.ja, { exact: true }),
      });
      if (index === 0) {
        offline = true;
        await choices
          .filter({ hasNot: page.getByText(word.ja, { exact: true }) })
          .first()
          .click();
        await expect(
          page.getByText('学習記録は同期待ちです。通信が回復すると再試行します。')
        ).toBeVisible();
        offline = false;
        await page.evaluate(() => window.dispatchEvent(new Event('online')));
      } else {
        await correct.click();
      }
      if (index < 9) await page.getByRole('button', { name: '次の問題' }).click();
    }

    await expect(page.getByRole('button', { name: '次の10語へ' })).toBeVisible();
    const firstStorage = await page.evaluate(
      ({ cache, scores, progress }) => ({
        oldScores: localStorage.getItem(scores),
        oldProgress: localStorage.getItem(progress),
        snapshot: JSON.parse(localStorage.getItem(cache) ?? 'null') as LearningSnapshot,
      }),
      { cache: cacheKey, scores: legacyScoreKey, progress: legacyProgressKey }
    );
    expect(firstStorage.oldScores).toBe(legacyScores);
    expect(firstStorage.oldProgress).toBeNull();

    const dateKey = firstStorage.snapshot.progress.daily.dateKey;
    const readRemote = async (): Promise<LearningSnapshot> => {
      const response = await worker.fetch(
        new Request(`${origin}/api/learning-sync?date=${dateKey}`, {
          headers: { 'oai-authenticated-user-id': testUser },
        }),
        { DB, ASSETS: assets }
      );
      return response.json();
    };
    await expect
      .poll(async () => (await readRemote()).progress.daily.results[1]?.completedRoutes)
      .toBe(1);
    const remote = await readRemote();
    expect(Object.values(remote.progress.words).filter((word) => word.incorrect > 0)).toHaveLength(
      1
    );
    expect(remote.highScores[1].score).toBeGreaterThan(30);

    const mobile = await second.newPage();
    await mobile.goto(origin);
    await expect(mobile.getByText('学習記録を同期済み')).toBeVisible();
    await expect(mobile.getByText('本日 1ルート完走')).toBeVisible();
    const secondStorage = await mobile.evaluate(
      ({ cache, scores, progress }) => ({
        oldScores: localStorage.getItem(scores),
        oldProgress: localStorage.getItem(progress),
        snapshot: JSON.parse(localStorage.getItem(cache) ?? 'null') as LearningSnapshot,
      }),
      { cache: cacheKey, scores: legacyScoreKey, progress: legacyProgressKey }
    );
    expect(secondStorage.oldScores).toBeNull();
    expect(secondStorage.oldProgress).toBeNull();
    expect(secondStorage.snapshot).toEqual(remote);

    const anonymous = await worker.fetch(new Request(origin), { DB, ASSETS: assets });
    expect(anonymous.status).toBe(401);
  } finally {
    await Promise.all([first.close(), second.close()]);
    DB.close();
  }
});
