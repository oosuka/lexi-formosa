const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isInteger = (value, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(value) && value >= 0 && value <= max;
const isLevel = (value) => [1, 2, 3].includes(value);
export const isDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
export const isWordId = (value) =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 200 &&
  !['__proto__', 'constructor', 'prototype'].includes(value);

const isScore = (value) => isObject(value) && isInteger(value.score) && isInteger(value.streak);
const isWord = (value) =>
  isObject(value) &&
  isLevel(value.level) &&
  isInteger(value.mastery, 3) &&
  isInteger(value.correct) &&
  isInteger(value.incorrect) &&
  (isDate(value.lastSeenOn) || value.lastSeenOn === '');
const isResult = (value) =>
  isObject(value) &&
  isInteger(value.score) &&
  isInteger(value.correctAnswers, 10) &&
  isInteger(value.bestStreak) &&
  typeof value.completed === 'boolean';
const isRecordMap = (value, checkKey, checkValue) =>
  isObject(value) &&
  Object.entries(value).every(([key, record]) => checkKey(key) && checkValue(record));
const isLevelKey = (key) => ['1', '2', '3'].includes(key);

export const isLearningSnapshot = (snapshot) =>
  isObject(snapshot) &&
  isRecordMap(snapshot.highScores, isLevelKey, isScore) &&
  [1, 2, 3].every((level) => isScore(snapshot.highScores[level])) &&
  isObject(snapshot.progress) &&
  isRecordMap(snapshot.progress.words, isWordId, isWord) &&
  isObject(snapshot.progress.daily) &&
  isDate(snapshot.progress.daily.dateKey) &&
  isRecordMap(
    snapshot.progress.daily.results,
    isLevelKey,
    (value) =>
      isResult(value) &&
      isInteger(value.completedRoutes) &&
      ['none', 'bronze', 'silver', 'gold'].includes(value.medal)
  );

export const isLearningEvent = (event) => {
  if (
    !isObject(event) ||
    typeof event.id !== 'string' ||
    !/^[0-9a-f-]{36}$/.test(event.id) ||
    !isInteger(event.queuedAt)
  )
    return false;
  if (event.kind === 'import') {
    return (
      isLearningSnapshot(event.snapshot) && Object.keys(event.snapshot.progress.words).length <= 100
    );
  }
  return (
    event.kind === 'answer' &&
    isWordId(event.questionId) &&
    isLevel(event.level) &&
    isDate(event.dateKey) &&
    typeof event.correct === 'boolean' &&
    isInteger(event.score) &&
    isInteger(event.streak) &&
    (event.result === undefined || isResult(event.result))
  );
};
