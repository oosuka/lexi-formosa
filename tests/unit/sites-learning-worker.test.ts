// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { LearningEvent, LearningSnapshot } from '~~/shared/types/learning';
import worker from '../../sites/worker.mjs';
import { createSitesDatabase } from '../fixtures/sites-db.mjs';

const date = '2026-12-19';
const url = 'https://lexi.example';
const answer = (overrides: Partial<LearningEvent> = {}): LearningEvent =>
  ({
    kind: 'answer',
    id: crypto.randomUUID(),
    queuedAt: Date.now(),
    level: 1,
    questionId: 'word-1',
    dateKey: date,
    correct: false,
    score: 10,
    streak: 1,
    ...overrides,
  }) as LearningEvent;

describe('Sites 学習記録 API', () => {
  let db: ReturnType<typeof createSitesDatabase>;
  beforeEach(() => {
    db = createSitesDatabase();
  });
  afterEach(() => db.close());

  const request = (user: string | null, path: string, events?: LearningEvent[], origin = url) =>
    worker.fetch(
      new Request(url + path, {
        method: events ? 'POST' : 'GET',
        headers: {
          ...(user ? { 'oai-authenticated-user-id': user } : {}),
          ...(events ? { 'Content-Type': 'application/json', Origin: origin } : {}),
        },
        body: events ? JSON.stringify(events) : undefined,
      }),
      { DB: db }
    );

  const save = async (events: LearningEvent[], user = 'owner') => {
    expect((await request(user, '/api/learning-sync', events)).status).toBe(200);
  };
  const retrieve = async (user = 'owner', day = date): Promise<LearningSnapshot> => {
    const response = await request(user, `/api/learning-sync?date=${day}`);
    expect(response.status).toBe(200);
    return response.json();
  };

  it('同じアカウントの別端末へ記録を返し、再送と連続回答を正しく集計する', async () => {
    const first = answer();
    const second = answer({ correct: true, score: 25, streak: 2 });
    const finish = answer({
      correct: true,
      score: 120,
      streak: 8,
      result: { score: 120, bestStreak: 8, correctAnswers: 9, completed: true },
    });
    await save([first, second, finish]);
    await save([first, finish]);
    const snapshot = await retrieve();
    expect(snapshot.highScores[1]).toEqual({ score: 120, streak: 8 });
    expect(snapshot.progress.words['word-1']).toEqual({
      level: 1,
      mastery: 2,
      correct: 2,
      incorrect: 1,
      lastSeenOn: date,
    });
    expect(snapshot.progress.daily.results[1]).toEqual({
      score: 120,
      correctAnswers: 9,
      bestStreak: 8,
      completed: true,
      completedRoutes: 1,
      medal: 'silver',
    });
    expect((await retrieve('other')).progress.words).toEqual({});
    expect((await retrieve('owner', '2026-12-20')).progress.daily.results).toEqual({});
    expect((await retrieve('owner', '2026-12-20')).progress.words).toEqual(snapshot.progress.words);
  });

  it('既存ブラウザの記録を保全し、移行を再試行しても完走数を二重計上しない', async () => {
    const snapshot: LearningSnapshot = {
      highScores: {
        1: { score: 70, streak: 5 },
        2: { score: 0, streak: 0 },
        3: { score: 0, streak: 0 },
      },
      progress: {
        words: { 'old-word': { level: 2, mastery: 0, correct: 1, incorrect: 2, lastSeenOn: date } },
        daily: {
          dateKey: date,
          results: {
            1: {
              score: 70,
              bestStreak: 5,
              correctAnswers: 7,
              completed: true,
              completedRoutes: 2,
              medal: 'bronze',
            },
          },
        },
      },
    };
    const event: LearningEvent = {
      id: crypto.randomUUID(),
      queuedAt: Date.now(),
      kind: 'import',
      snapshot,
    };
    await save([event]);
    await save([{ ...event, id: crypto.randomUUID() }]);
    expect(await retrieve()).toEqual(snapshot);
    await save([
      answer({
        questionId: 'old-word',
        level: 2,
        correct: true,
        result: { score: 10, bestStreak: 1, correctAnswers: 1, completed: true },
      }),
    ]);
    const updated = await retrieve();
    expect(updated.progress.words['old-word']).toMatchObject({
      mastery: 1,
      correct: 2,
      incorrect: 2,
    });
    expect(updated.progress.daily.results[2]?.completedRoutes).toBe(1);
  });

  it('未認証の読み書きと別オリジンからの書き込みを拒否する', async () => {
    expect((await request(null, `/api/learning-sync?date=${date}`)).status).toBe(401);
    expect((await request(null, '/api/learning-sync', [answer()])).status).toBe(401);
    expect(
      (await request('owner', '/api/learning-sync', [answer()], 'https://other.example')).status
    ).toBe(403);
    expect((await request('owner', '/api/learning-sync', [answer({ id: 'invalid' })])).status).toBe(
      400
    );
  });
});
