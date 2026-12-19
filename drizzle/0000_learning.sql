CREATE TABLE learning_events (
  user_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY (user_id, event_id)
);
--> statement-breakpoint
CREATE TABLE learning_words (
  user_id TEXT NOT NULL,
  word_id TEXT NOT NULL,
  level INTEGER NOT NULL,
  mastery INTEGER NOT NULL,
  correct INTEGER NOT NULL,
  incorrect INTEGER NOT NULL,
  last_seen_on TEXT NOT NULL,
  PRIMARY KEY (user_id, word_id)
);
--> statement-breakpoint
CREATE TABLE learning_scores (
  user_id TEXT NOT NULL,
  level INTEGER NOT NULL,
  score INTEGER NOT NULL,
  streak INTEGER NOT NULL,
  PRIMARY KEY (user_id, level)
);
--> statement-breakpoint
CREATE TABLE learning_daily (
  user_id TEXT NOT NULL,
  date_key TEXT NOT NULL,
  level INTEGER NOT NULL,
  score INTEGER NOT NULL,
  correct_answers INTEGER NOT NULL,
  best_streak INTEGER NOT NULL,
  completed_routes INTEGER NOT NULL,
  PRIMARY KEY (user_id, date_key, level)
);
--> statement-breakpoint
CREATE TRIGGER apply_learning_answer AFTER INSERT ON learning_events
WHEN json_extract(NEW.payload, '$.kind') = 'answer'
BEGIN
  INSERT INTO learning_words
  VALUES (
    NEW.user_id,
    json_extract(NEW.payload, '$.questionId'),
    json_extract(NEW.payload, '$.level'),
    json_extract(NEW.payload, '$.correct'),
    json_extract(NEW.payload, '$.correct'),
    1 - json_extract(NEW.payload, '$.correct'),
    json_extract(NEW.payload, '$.dateKey')
  )
  ON CONFLICT (user_id, word_id) DO UPDATE SET
    level = excluded.level,
    mastery = min(3, max(0, mastery + 2 * excluded.correct - 1)),
    correct = correct + excluded.correct,
    incorrect = incorrect + excluded.incorrect,
    last_seen_on = max(last_seen_on, excluded.last_seen_on);

  INSERT INTO learning_scores
  VALUES (
    NEW.user_id,
    json_extract(NEW.payload, '$.level'),
    json_extract(NEW.payload, '$.score'),
    json_extract(NEW.payload, '$.streak')
  )
  ON CONFLICT (user_id, level) DO UPDATE SET
    score = max(score, excluded.score),
    streak = max(streak, excluded.streak);

  INSERT INTO learning_daily
  SELECT
    NEW.user_id,
    json_extract(NEW.payload, '$.dateKey'),
    json_extract(NEW.payload, '$.level'),
    json_extract(NEW.payload, '$.result.score'),
    json_extract(NEW.payload, '$.result.correctAnswers'),
    json_extract(NEW.payload, '$.result.bestStreak'),
    json_extract(NEW.payload, '$.result.completed')
  WHERE json_type(NEW.payload, '$.result') = 'object'
  ON CONFLICT (user_id, date_key, level) DO UPDATE SET
    score = max(score, excluded.score),
    correct_answers = max(correct_answers, excluded.correct_answers),
    best_streak = max(best_streak, excluded.best_streak),
    completed_routes = completed_routes + excluded.completed_routes;
END;
--> statement-breakpoint
CREATE TRIGGER import_learning_history AFTER INSERT ON learning_events
WHEN json_extract(NEW.payload, '$.kind') = 'import'
BEGIN
  INSERT INTO learning_words
  SELECT
    NEW.user_id,
    key,
    json_extract(value, '$.level'),
    json_extract(value, '$.mastery'),
    json_extract(value, '$.correct'),
    json_extract(value, '$.incorrect'),
    json_extract(value, '$.lastSeenOn')
  FROM json_each(NEW.payload, '$.snapshot.progress.words')
  WHERE true
  ON CONFLICT (user_id, word_id) DO UPDATE SET
    mastery = CASE
      WHEN excluded.last_seen_on > last_seen_on THEN excluded.mastery
      WHEN excluded.last_seen_on < last_seen_on THEN mastery
      WHEN excluded.correct + excluded.incorrect > correct + incorrect THEN excluded.mastery
      WHEN excluded.correct + excluded.incorrect < correct + incorrect THEN mastery
      ELSE min(mastery, excluded.mastery)
    END,
    correct = max(correct, excluded.correct),
    incorrect = max(incorrect, excluded.incorrect),
    last_seen_on = max(last_seen_on, excluded.last_seen_on);

  INSERT INTO learning_scores
  SELECT
    NEW.user_id,
    CAST(key AS INTEGER),
    json_extract(value, '$.score'),
    json_extract(value, '$.streak')
  FROM json_each(NEW.payload, '$.snapshot.highScores')
  WHERE true
  ON CONFLICT (user_id, level) DO UPDATE SET
    score = max(score, excluded.score),
    streak = max(streak, excluded.streak);

  INSERT INTO learning_daily
  SELECT
    NEW.user_id,
    json_extract(NEW.payload, '$.snapshot.progress.daily.dateKey'),
    CAST(key AS INTEGER),
    json_extract(value, '$.score'),
    json_extract(value, '$.correctAnswers'),
    json_extract(value, '$.bestStreak'),
    json_extract(value, '$.completedRoutes')
  FROM json_each(NEW.payload, '$.snapshot.progress.daily.results')
  WHERE true
  ON CONFLICT (user_id, date_key, level) DO UPDATE SET
    score = max(score, excluded.score),
    correct_answers = max(correct_answers, excluded.correct_answers),
    best_streak = max(best_streak, excluded.best_streak),
    completed_routes = max(completed_routes, excluded.completed_routes);
END;
