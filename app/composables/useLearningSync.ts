import { ref } from 'vue';

import type { LearningEvent, LearningEventData, LearningSnapshot } from '~~/shared/types/learning';
import {
  isDate,
  isLearningEvent,
  isLearningSnapshot,
  isWordId,
} from '~~/sites/learning-validation.mjs';

const QUEUE_PREFIX = 'lexi-formosa-sync-event-';
const MIGRATED_KEY = 'lexi-formosa-sync-imported-v1';
const CACHE_KEY = 'lexi-formosa-sites-learning-cache-v1';
const BATCH_SIZE = 10;

const normalizeLegacySnapshot = (legacy: LearningSnapshot): LearningSnapshot => ({
  highScores: Object.fromEntries(
    Object.entries(legacy.highScores).map(([level, record]) => [
      level,
      {
        score: Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(record.score))),
        streak: Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(record.streak))),
      },
    ])
  ) as LearningSnapshot['highScores'],
  progress: {
    ...legacy.progress,
    words: Object.fromEntries(
      Object.entries(legacy.progress.words)
        .filter(([id]) => isWordId(id))
        .map(([id, word]) => [
          id,
          { ...word, lastSeenOn: isDate(word.lastSeenOn) ? word.lastSeenOn : '' },
        ])
    ),
  },
});

export const useLearningSync = (
  enabled: boolean,
  getSnapshot: () => LearningSnapshot,
  readLegacySnapshot: () => LearningSnapshot,
  restoreSnapshot: (snapshot: LearningSnapshot) => void
) => {
  const status = ref<'syncing' | 'saved' | 'offline' | 'partial'>('syncing');
  const memoryQueue = new Map<string, LearningEvent>();
  const acknowledged = new Set<string>();
  let lastQueuedAt = 0;
  let migrationQueued = false;
  let migrationMarked = false;
  let invalidStoredEvents = false;
  let refreshRequested = false;
  let running: Promise<boolean> | null = null;

  const getPendingEvents = () => {
    invalidStoredEvents = false;
    try {
      for (const key of Object.keys(window.localStorage)) {
        if (!key.startsWith(QUEUE_PREFIX)) continue;
        try {
          const stored = window.localStorage.getItem(key);
          if (!stored) continue;
          const event = JSON.parse(stored) as LearningEvent;
          if (!isLearningEvent(event) || key !== QUEUE_PREFIX + event.id) {
            invalidStoredEvents = true;
            continue;
          }
          if (!acknowledged.has(event.id)) memoryQueue.set(event.id, event);
        } catch {
          invalidStoredEvents = true;
        }
      }
    } catch {
      // Keep the in-memory queue available even when browser storage fails.
    }
    return [...memoryQueue.values()].sort(
      (left, right) => left.queuedAt - right.queuedAt || left.id.localeCompare(right.id)
    );
  };

  const readCache = (): LearningSnapshot | null => {
    try {
      const stored = window.localStorage.getItem(CACHE_KEY);
      if (!stored) return null;
      const snapshot = JSON.parse(stored) as LearningSnapshot;
      return isLearningSnapshot(snapshot) ? snapshot : null;
    } catch {
      return null;
    }
  };

  const persistCache = () => {
    try {
      window.localStorage.setItem(CACHE_KEY, JSON.stringify(getSnapshot()));
    } catch {
      // The Sites database and the separate event queue remain authoritative.
    }
  };

  const persistMigrationMarker = () => {
    if (migrationMarked) return;
    try {
      window.localStorage.setItem(MIGRATED_KEY, 'true');
      migrationMarked = true;
    } catch {
      // Legacy imports can be safely retried.
    }
  };

  const enqueue = (data: LearningEventData) => {
    const event = {
      ...data,
      id: crypto.randomUUID(),
      queuedAt: Math.max(Date.now(), lastQueuedAt + 1),
    };
    lastQueuedAt = event.queuedAt;
    memoryQueue.set(event.id, event);
    try {
      window.localStorage.setItem(QUEUE_PREFIX + event.id, JSON.stringify(event));
      return true;
    } catch {
      return false;
    }
  };

  const acknowledge = (events: LearningEvent[]) => {
    for (const event of events) {
      memoryQueue.delete(event.id);
      try {
        window.localStorage.removeItem(QUEUE_PREFIX + event.id);
      } catch {
        // The server also deduplicates a retry after reload.
        acknowledged.add(event.id);
      }
    }
  };

  const request = async (dateKey: string, events: LearningEvent[] = []) => {
    const body = events.length ? JSON.stringify(events) : undefined;
    const response = await fetch(
      body ? '/api/learning-sync' : `/api/learning-sync?date=${encodeURIComponent(dateKey)}`,
      {
        method: body ? 'POST' : 'GET',
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body,
        keepalive: Boolean(body && new Blob([body]).size < 60_000),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      }
    );
    if (!response.ok) throw new Error('Learning synchronization failed');
    return response.json();
  };

  const run = async () => {
    status.value = 'syncing';
    try {
      while (true) {
        const events = getPendingEvents().slice(0, BATCH_SIZE);
        if (events.length) {
          const result = await request('', events);
          if (
            !Array.isArray(result.acknowledged) ||
            !events.every((event) => result.acknowledged.includes(event.id))
          ) {
            throw new Error('Learning events were not acknowledged');
          }
          acknowledge(events);
          continue;
        }
        if (refreshRequested) {
          refreshRequested = false;
          const dateKey = getSnapshot().progress.daily.dateKey;
          const snapshot = (await request(dateKey)) as LearningSnapshot;
          if (!isLearningSnapshot(snapshot) || snapshot.progress.daily.dateKey !== dateKey) {
            throw new Error('Invalid learning snapshot');
          }
          if (getPendingEvents().length || getSnapshot().progress.daily.dateKey !== dateKey) {
            refreshRequested = true;
            continue;
          }
          restoreSnapshot(snapshot);
          persistCache();
          if (refreshRequested) continue;
        }
        if (migrationQueued) persistMigrationMarker();
        status.value = invalidStoredEvents ? 'partial' : 'saved';
        return true;
      }
    } catch {
      status.value = 'offline';
      refreshRequested = true;
      return false;
    }
  };

  const sync = (refresh = false): Promise<boolean> => {
    if (!enabled) return Promise.resolve(true);
    refreshRequested ||= refresh;
    running ??= run().finally(() => {
      running = null;
    });
    return running;
  };

  const initialize = () => {
    if (!enabled) return Promise.resolve(true);
    const dateKey = getSnapshot().progress.daily.dateKey;
    for (const event of getPendingEvents()) lastQueuedAt = Math.max(lastQueuedAt, event.queuedAt);
    try {
      migrationMarked ||= window.localStorage.getItem(MIGRATED_KEY) === 'true';
      migrationQueued ||= migrationMarked;
    } catch {
      // Migration can still be sent directly from memory.
    }
    const cache = readCache();
    const legacy =
      !migrationQueued || !cache ? normalizeLegacySnapshot(readLegacySnapshot()) : null;
    const cached = cache ?? legacy;
    if (cached) {
      restoreSnapshot({
        ...cached,
        progress: {
          ...cached.progress,
          daily:
            cached.progress.daily.dateKey === dateKey
              ? cached.progress.daily
              : { dateKey, results: {} },
        },
      });
    }

    if (!migrationQueued && legacy) {
      const { highScores, progress } = legacy;
      const words = Object.entries(progress.words);
      const hasOtherRecords =
        Object.values(highScores).some(({ score, streak }) => score > 0 || streak > 0) ||
        Object.keys(progress.daily.results).length > 0;
      let stored = true;
      if (hasOtherRecords) {
        stored = enqueue({
          kind: 'import',
          snapshot: { highScores, progress: { words: {}, daily: progress.daily } },
        });
      }
      for (let index = 0; index < words.length; index += 100) {
        const chunk = Object.fromEntries(words.slice(index, index + 100));
        const saved = enqueue({
          kind: 'import',
          snapshot: {
            highScores,
            progress: {
              words: chunk,
              daily: { dateKey: progress.daily.dateKey, results: {} },
            },
          },
        });
        stored &&= saved;
      }
      migrationQueued = true;
      if (stored) persistMigrationMarker();
    }
    return sync(true);
  };

  const record = (event: LearningEventData) => {
    if (!enabled) return;
    enqueue(event);
    persistCache();
    void sync();
  };

  return { status, initialize, sync, record };
};
