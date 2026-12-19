import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

export const createSitesDatabase = () => {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync('drizzle/0000_learning.sql', 'utf8'));

  return {
    prepare(sql) {
      return {
        bind(...params) {
          return () => {
            const statement = sqlite.prepare(sql);
            return sql.startsWith('SELECT')
              ? { results: statement.all(...params) }
              : statement.run(...params);
          };
        },
      };
    },
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const result = statements.map((statement) => statement());
        sqlite.exec('COMMIT');
        return result;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
    close() {
      sqlite.close();
    },
  };
};
