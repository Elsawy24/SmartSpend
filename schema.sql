PRAGMA journal_mode=WAL;
PRAGMA busy_timeout=3000;
CREATE TABLE IF NOT EXISTS workspaces(
 id TEXT PRIMARY KEY, revision INTEGER NOT NULL DEFAULT 0,
 payload TEXT NOT NULL CHECK(json_valid(payload)), updated TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE VIEW IF NOT EXISTS accounts AS
 SELECT w.id AS workspace, json_extract(u.value,'$.id') AS account,
 json_extract(u.value,'$.name') AS name, json_extract(u.value,'$.role') AS role
 FROM workspaces w,json_each(w.payload,'$.users') u;
CREATE VIEW IF NOT EXISTS transactions AS
 SELECT w.id AS workspace,json_extract(u.value,'$.id') AS account,
 json_extract(t.value,'$.id') AS id, json_extract(t.value,'$.date') AS date,
 json_extract(t.value,'$.type') AS type,json_extract(t.value,'$.category') AS category,
 json_extract(t.value,'$.amount') AS cents,json_extract(t.value,'$.description') AS description,
 json_extract(t.value,'$.wallet') AS wallet
 FROM workspaces w,json_each(w.payload,'$.users') u,json_each(u.value,'$.entries') t;
CREATE VIEW IF NOT EXISTS wallets AS
 SELECT w.id AS workspace,json_extract(u.value,'$.id') AS account,
 json_extract(v.value,'$.name') AS name,json_extract(v.value,'$.opening') AS opening_cents
 FROM workspaces w,json_each(w.payload,'$.users') u,json_each(u.value,'$.wallets') v;

