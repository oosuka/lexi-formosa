import type { Level } from './vocabulary';

export type LevelHighScore = { score: number; streak: number };
export type RouteMedal = 'none' | 'bronze' | 'silver' | 'gold';
export type WordLearningRecord = {
  level: Level;
  mastery: number;
  correct: number;
  incorrect: number;
  lastSeenOn: string;
};
export type DailyRouteResult = {
  score: number;
  correctAnswers: number;
  bestStreak: number;
  completed: boolean;
  completedRoutes: number;
  medal: RouteMedal;
};
export type LearningProgress = {
  words: Record<string, WordLearningRecord>;
  daily: {
    dateKey: string;
    results: Partial<Record<Level, DailyRouteResult>>;
  };
};
export type LearningSnapshot = {
  highScores: Record<Level, LevelHighScore>;
  progress: LearningProgress;
};
export type LearningEventData =
  | {
      kind: 'answer';
      questionId: string;
      level: Level;
      correct: boolean;
      dateKey: string;
      score: number;
      streak: number;
      result?: Omit<DailyRouteResult, 'medal' | 'completedRoutes'>;
    }
  | {
      kind: 'import';
      snapshot: LearningSnapshot;
    };
export type LearningEvent = LearningEventData & {
  id: string;
  queuedAt: number;
};
