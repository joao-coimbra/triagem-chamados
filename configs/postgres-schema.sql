CREATE SCHEMA IF NOT EXISTS triage;

CREATE TABLE IF NOT EXISTS triage.tickets (
  id BIGSERIAL PRIMARY KEY,
  protocol TEXT,
  execution_id TEXT,
  name TEXT,
  email TEXT,
  subject TEXT,
  message TEXT,
  category TEXT CHECK (category IN ('access', 'billing', 'order', 'technical', 'other')),
  priority TEXT CHECK (priority IN ('high', 'medium', 'low')),
  sentiment TEXT CHECK (sentiment IN ('positive', 'neutral', 'negative')),
  summary TEXT,
  responsible_team TEXT CHECK (responsible_team IN ('access', 'billing', 'sales', 'support')),
  draft_reply TEXT,
  confidence NUMERIC CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1)),
  status TEXT NOT NULL CHECK (status IN ('Incomplete', 'Manual_Review', 'Urgent', 'Routed', 'Queued', 'Error')),
  error_detail TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE VIEW triage.urgent AS
SELECT *
FROM triage.tickets
WHERE status = 'Urgent'
ORDER BY created_at DESC;

CREATE OR REPLACE VIEW triage.manual_review AS
SELECT *
FROM triage.tickets
WHERE status = 'Manual_Review'
ORDER BY created_at DESC;

CREATE OR REPLACE VIEW triage.queue AS
SELECT *
FROM triage.tickets
WHERE status = 'Queued'
ORDER BY created_at DESC;

CREATE OR REPLACE VIEW triage.errors AS
SELECT *
FROM triage.tickets
WHERE status = 'Error'
ORDER BY created_at DESC;
