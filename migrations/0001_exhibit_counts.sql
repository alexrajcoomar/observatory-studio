CREATE TABLE IF NOT EXISTS exhibit_counts (
  day TEXT NOT NULL,
  event TEXT NOT NULL,
  tab TEXT NOT NULL,
  creative TEXT NOT NULL,
  total INTEGER NOT NULL,
  PRIMARY KEY(day,event,tab,creative)
) WITHOUT ROWID;
