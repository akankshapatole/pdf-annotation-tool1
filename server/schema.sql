-- Table for uploaded PDFs
CREATE TABLE IF NOT EXISTS pdf_files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  filename TEXT,
  original_name TEXT,
  uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Table for annotations
CREATE TABLE IF NOT EXISTS annotations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  process_id INTEGER,
  form_id INTEGER,
  field_id INTEGER,
  field_name TEXT,
  field_header TEXT,
  page INTEGER,
  bbox_x1 REAL,
  bbox_y1 REAL,
  bbox_x2 REAL,
  bbox_y2 REAL,
  scale REAL,
  field_type TEXT,
  metadata TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
