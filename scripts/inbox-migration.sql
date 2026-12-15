-- Apply once to databases created before Feedback Inbox. Existing rows stay intact.
ALTER TABLE submissions ADD COLUMN reply_email TEXT;
ALTER TABLE submissions ADD COLUMN assignee TEXT;
ALTER TABLE submissions ADD COLUMN review_note TEXT;
ALTER TABLE submissions ADD COLUMN reviewed_at TEXT;
