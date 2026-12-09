CREATE TABLE IF NOT EXISTS inquiries (
  id TEXT PRIMARY KEY, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  site TEXT NOT NULL CHECK (site IN ('consultancy','publisher')),
  lang TEXT NOT NULL CHECK (lang IN ('en','es')),
  topic TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL,
  organization TEXT NOT NULL DEFAULT '', message TEXT NOT NULL, consent INTEGER NOT NULL CHECK(consent=1)
);
