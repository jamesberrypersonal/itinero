-- Shared templates in planner/library (docs/spec/planner/library.md §4.1, §4.7): a template its
-- traveller shares with the members of their trips. The partial index lets a catch-up read only the
-- templates shared, not every template of each trip-mate.

ALTER TABLE templates ADD COLUMN shared INTEGER NOT NULL DEFAULT 0;

CREATE INDEX templates_shared ON templates (account) WHERE shared = 1;
