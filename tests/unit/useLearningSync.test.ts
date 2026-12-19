import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  HIGH_SCORE_STORAGE_KEY,
  readStoredHighScores,
  useHighScores,
} from '~/composables/useHighScores';
import {
  LEARNING_PROGRESS_STORAGE_KEY,
  readStoredProgress,
  useLearningProgress,
} from '~/composables/useLearningProgress';
import { useLearningSync } from '~/composables/useLearningSync';
import worker from '../../sites/worker.mjs';
import { createSitesDatabase } from '../fixtures/sites-db.mjs';

const today = '2026-12-19';
const yesterday = '2026-12-18';
const origin = 'https://lexi.example';
const cacheKey = 'lexi-formosa-sites-learning-cache-v1';
const queuePrefix = 'lexi-formosa-sync-event-';

describe('Sites の学習同期', () => {
  let db: ReturnType<typeof createSitesDatabase>;
  let offline: boolean;

  beforeEach(() => {
    window.localStorage.clear();
    offline = false;
    db = createSitesDatabase();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (path: string, init?: RequestInit) => {
        if (offline) throw new Error('offline');
        const headers = new Headers(init?.headers);
        headers.set('oai-authenticated-user-id', 'owner');
        headers.set('Origin', origin);
        return worker.fetch(new Request(new URL(path, origin), { ...init, headers }), { DB: db });
      })
    );
  });

  afterEach(() => {
    db?.close();
    vi.unstubAllGlobals();
  });

  const createClient = () => {
    const scores = useHighScores(false);
    const learning = useLearningProgress(false);
    learning.loadLearningProgress(today);
    const legacy = vi.fn(() => ({
      highScores: readStoredHighScores(),
      progress: readStoredProgress(today, true),
    }));
    const sync = useLearningSync(
      true,
      () => ({ highScores: scores.highScores.value, progress: learning.progress.value }),
      legacy,
      (snapshot) => {
        scores.restoreHighScores(snapshot.highScores);
        learning.restoreLearningProgress(snapshot.progress);
      }
    );
    return { scores, learning, sync, legacy };
  };

  const getRemote = async (date: string) => {
    const response = await worker.fetch(
      new Request(`${origin}/api/learning-sync?date=${date}`, {
        headers: { 'oai-authenticated-user-id': 'owner' },
      }),
      { DB: db }
    );
    return response.json();
  };

  it('旧端末データは読み取り専用で扱い、前日の日別記録も取り込む', async () => {
    const legacyScores = JSON.stringify({ 1: { score: 50, streak: 4 } });
    const legacyProgress = JSON.stringify({
      words: {
        'word-1': { level: 1, mastery: 0, correct: 0, incorrect: 1, lastSeenOn: yesterday },
      },
      daily: {
        dateKey: yesterday,
        results: {
          1: {
            score: 50,
            correctAnswers: 6,
            bestStreak: 4,
            completed: true,
            completedRoutes: 2,
            medal: 'bronze',
          },
        },
      },
    });
    window.localStorage.setItem(HIGH_SCORE_STORAGE_KEY, legacyScores);
    window.localStorage.setItem(LEARNING_PROGRESS_STORAGE_KEY, legacyProgress);

    const first = createClient();
    expect(await first.sync.initialize()).toBe(true);
    expect(first.learning.todayResults.value).toEqual({});
    expect(first.learning.getReviewQuestionIds(1)).toEqual(['word-1']);
    expect((await getRemote(yesterday)).progress.daily.results[1]?.completedRoutes).toBe(2);

    first.scores.updateLevelRecord(1, 100, 5);
    first.learning.recordAnswer('word-1', 1, true);
    first.sync.record({
      kind: 'answer',
      questionId: 'word-1',
      level: 1,
      correct: true,
      dateKey: today,
      score: 100,
      streak: 5,
    });
    await first.sync.sync();

    expect(window.localStorage.getItem(HIGH_SCORE_STORAGE_KEY)).toBe(legacyScores);
    expect(window.localStorage.getItem(LEARNING_PROGRESS_STORAGE_KEY)).toBe(legacyProgress);
    expect(window.localStorage.getItem(cacheKey)).toContain('word-1');

    const second = createClient();
    await second.sync.initialize();
    expect(second.legacy).not.toHaveBeenCalled();
    expect(second.scores.highScores.value[1].score).toBe(100);
    expect(second.learning.progress.value.words['word-1']).toMatchObject({
      correct: 1,
      incorrect: 1,
      mastery: 1,
    });
  });

  it('通信失敗で再読み込みしても未送信の回答を保持し、壊れたキューに後続の回答を巻き込まない', async () => {
    const first = createClient();
    await first.sync.initialize();
    offline = true;
    first.learning.recordAnswer('word-2', 2, false);
    first.sync.record({
      kind: 'answer',
      questionId: 'word-2',
      level: 2,
      correct: false,
      dateKey: today,
      score: 0,
      streak: 0,
    });
    expect(await first.sync.sync()).toBe(false);
    expect(first.sync.status.value).toBe('offline');
    const damagedKey = `${queuePrefix}broken`;
    window.localStorage.setItem(damagedKey, '{');

    offline = false;
    const second = createClient();
    expect(await second.sync.initialize()).toBe(true);
    expect(second.sync.status.value).toBe('partial');
    expect(second.learning.getReviewQuestionIds(2)).toEqual(['word-2']);
    expect((await getRemote(today)).progress.words['word-2'].incorrect).toBe(1);
    expect(window.localStorage.getItem(damagedKey)).toBe('{');
    expect(Object.keys(window.localStorage).filter((key) => key.startsWith(queuePrefix))).toEqual([
      damagedKey,
    ]);
  });

  it('同期中に新しい回答が追加されても、古い取得結果で上書きしない', async () => {
    const client = createClient();
    await client.sync.initialize();

    let releaseResponse!: () => void;
    let started!: () => void;
    const pendingResponse = new Promise<void>((resolve) => {
      releaseResponse = resolve;
    });
    const requestStarted = new Promise<void>((resolve) => {
      started = resolve;
    });
    const fetchMock = vi.mocked(fetch);
    const defaultFetch = fetchMock.getMockImplementation();
    if (!defaultFetch) throw new Error('Missing test fetch');
    fetchMock.mockImplementationOnce(async (...args) => {
      const response = await defaultFetch(...args);
      started();
      await pendingResponse;
      return response;
    });

    const refreshing = client.sync.sync(true);
    await requestStarted;
    client.learning.recordAnswer('word-3', 1, false);
    client.sync.record({
      kind: 'answer',
      questionId: 'word-3',
      level: 1,
      correct: false,
      dateKey: today,
      score: 0,
      streak: 0,
    });
    releaseResponse();
    expect(await refreshing).toBe(true);
    expect(client.learning.getReviewQuestionIds(1)).toEqual(['word-3']);
    expect((await getRemote(today)).progress.words['word-3'].incorrect).toBe(1);
  });
});
