import { isDate, isLearningEvent } from './learning-validation.mjs';

const json = (body, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });

const medal = (correct) =>
  correct >= 10 ? 'gold' : correct >= 8 ? 'silver' : correct >= 6 ? 'bronze' : 'none';

const getSnapshot = async (db, userId, dateKey) => {
  const [scores, words, daily] = await db.batch([
    db.prepare('SELECT level, score, streak FROM learning_scores WHERE user_id = ?').bind(userId),
    db
      .prepare(
        'SELECT word_id, level, mastery, correct, incorrect, last_seen_on FROM learning_words WHERE user_id = ?'
      )
      .bind(userId),
    db
      .prepare(
        'SELECT level, score, correct_answers, best_streak, completed_routes FROM learning_daily WHERE user_id = ? AND date_key = ?'
      )
      .bind(userId, dateKey),
  ]);
  const highScores = {
    1: { score: 0, streak: 0 },
    2: { score: 0, streak: 0 },
    3: { score: 0, streak: 0 },
  };
  for (const { level, score, streak } of scores.results) highScores[level] = { score, streak };
  return {
    highScores,
    progress: {
      words: Object.fromEntries(
        words.results.map((row) => [
          row.word_id,
          {
            level: row.level,
            mastery: row.mastery,
            correct: row.correct,
            incorrect: row.incorrect,
            lastSeenOn: row.last_seen_on,
          },
        ])
      ),
      daily: {
        dateKey,
        results: Object.fromEntries(
          daily.results.map((row) => [
            row.level,
            {
              score: row.score,
              correctAnswers: row.correct_answers,
              bestStreak: row.best_streak,
              completed: row.completed_routes > 0,
              completedRoutes: row.completed_routes,
              medal: medal(row.correct_answers),
            },
          ])
        ),
      },
    },
  };
};

const handleLearning = async (request, env, userId) => {
  const url = new URL(request.url);
  if (request.method === 'GET') {
    const dateKey = url.searchParams.get('date');
    if (!isDate(dateKey)) return json({ error: 'Invalid date' }, 400);
    return json(await getSnapshot(env.DB, userId, dateKey));
  }
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (
    request.headers.get('Origin') !== url.origin ||
    !request.headers.get('Content-Type')?.startsWith('application/json')
  ) {
    return json({ error: 'Invalid origin or content type' }, 403);
  }
  const body = await request.text();
  if (body.length > 1_000_000) return json({ error: 'Request too large' }, 413);
  let events;
  try {
    events = JSON.parse(body);
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }
  if (
    !Array.isArray(events) ||
    events.length === 0 ||
    events.length > 50 ||
    !events.every(isLearningEvent)
  ) {
    return json({ error: 'Invalid learning events' }, 400);
  }

  await env.DB.batch(
    events.map((event) =>
      env.DB.prepare(
        'INSERT INTO learning_events (user_id, event_id, payload) VALUES (?, ?, ?) ON CONFLICT (user_id, event_id) DO NOTHING'
      ).bind(userId, event.id, JSON.stringify(event))
    )
  );
  return json({ acknowledged: events.map((event) => event.id) });
};

export default {
  async fetch(request, env) {
    const userId = request.headers.get('oai-authenticated-user-id');
    if (!userId) return json({ error: 'Authentication required' }, 401);
    if (new URL(request.url).pathname === '/api/learning-sync') {
      try {
        return await handleLearning(request, env, userId);
      } catch (error) {
        console.error('Learning synchronization failed', error);
        return json({ error: 'Learning synchronization failed' }, 500);
      }
    }
    return env.ASSETS.fetch(request);
  },
};
