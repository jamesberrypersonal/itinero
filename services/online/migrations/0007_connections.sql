-- The record access/connections keeps in D1 (docs/spec/access/connections.md §5): when each
-- connection was last used, written at most once an hour, and when it was ended, after which its
-- last use is never written again. Its clients, grants and tokens are the OAuth provider's, in Workers
-- KV. Times are milliseconds since 1970, by the online side's own clock.

CREATE TABLE connection_uses (
  connection TEXT PRIMARY KEY,
  account TEXT NOT NULL REFERENCES accounts (id),
  last_used INTEGER NOT NULL,
  ended INTEGER
);

CREATE INDEX connection_uses_by_account ON connection_uses (account);
