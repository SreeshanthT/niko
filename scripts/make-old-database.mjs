// Makes a database as NiKo 1.0 left it, unencrypted, to test the move to encrypted storage.
import { DatabaseSync } from 'node:sqlite';
import { DEFAULT_CATEGORIES, MIGRATIONS } from '../src/db/schema.ts';

const db = new DatabaseSync(process.argv[2]);
db.exec(MIGRATIONS[0]);
const category = db.prepare('INSERT INTO categories (id, name, icon, essential, kind, hidden) VALUES (?, ?, ?, ?, ?, ?)');
for (const c of DEFAULT_CATEGORIES) category.run(c.id, c.name, c.icon, c.essential, c.kind, c.hidden);
db.exec(`
  INSERT INTO accounts VALUES ('old', 'Old savings', 'bank', 7654300, 0, '2026-12-01T00:00:00.000Z');
  INSERT INTO transactions VALUES ('t', 'expense', 100, '2026-12-02', 'old', NULL, 'cat-food', NULL, NULL, 'Tea', '2026-12-02T00:00:00.000Z');
  PRAGMA user_version = 1;
`);
db.close();
