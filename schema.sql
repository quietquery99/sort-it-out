CREATE TABLE IF NOT EXISTS submissions (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  kind       TEXT NOT NULL,
  name       TEXT NOT NULL,
  address    TEXT,
  details    TEXT,
  status     TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Aggregate budget only. No photos, questions, locations or user identifiers.
CREATE TABLE IF NOT EXISTS sorty_daily (
  day TEXT PRIMARY KEY,
  units INTEGER NOT NULL CHECK (units >= 0)
);
