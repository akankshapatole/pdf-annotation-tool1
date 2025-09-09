// server/index.js
const express = require("express");
const multer = require("multer");
const sqlite3 = require("sqlite3").verbose();
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();
app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

// Initialize database
const db = new sqlite3.Database("db.sqlite");
if (!fs.existsSync("schema.sql")) {
  fs.writeFileSync(
    "schema.sql",
    `
CREATE TABLE IF NOT EXISTS pdf_files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  filename TEXT,
  original_name TEXT
);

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
  metadata TEXT
);
`
  );
}
const schema = fs.readFileSync("schema.sql", "utf8");
db.exec(schema);

// Multer to upload PDFs
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "../uploads"),
  filename: (req, file, cb) =>
    cb(null, Date.now() + "_" + file.originalname.replace(/\s+/g, "_")),
});
const upload = multer({ storage });

// Upload PDF
app.post("/api/upload-pdf", upload.single("pdf"), (req, res) => {
  const { filename, originalname } = req.file;
  db.run(
    "INSERT INTO pdf_files (filename, original_name) VALUES (?, ?)",
    [filename, originalname],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id: this.lastID, filename });
    }
  );
});

// Bulk save annotations
app.post("/api/pdf-annotation-mappings/bulk/", (req, res) => {
  const mappings = Array.isArray(req.body) ? req.body : [req.body];
  const stmt = db.prepare(
    `INSERT INTO annotations 
    (process_id, form_id, field_id, field_name, field_header, page, bbox_x1, bbox_y1, bbox_x2, bbox_y2, scale, field_type, metadata)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  mappings.forEach((m) => {
    const meta = m.metadata ? JSON.stringify(m.metadata) : null;
    const bbox = m.bbox || [0, 0, 0, 0];
    stmt.run(
      m.process || null,
      m.form_id || null,
      m.field_id || null,
      m.field_name || null,
      m.field_header || null,
      m.page || 1,
      bbox[0],
      bbox[1],
      bbox[2],
      bbox[3],
      m.scale || 1,
      m.field_type || null,
      meta
    );
  });

  stmt.finalize((err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ status: "ok", saved: mappings.length });
  });
});

// Fetch annotations
app.post("/app_admin/api/fetch-create-table/", (req, res) => {
  const { process, form_id } = req.body;
  db.all(
    "SELECT * FROM annotations WHERE process_id=? AND form_id=?",
    [process || null, form_id || null],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      const result = rows.map((r) => ({
        id: r.id,
        annotation: {
          bbox: { x1: r.bbox_x1, y1: r.bbox_y1, x2: r.bbox_x2, y2: r.bbox_y2 },
          page: r.page,
          field_id: r.field_id,
          field_name: r.field_name,
          field_header: r.field_header,
          process: r.process_id,
          form_id: r.form_id,
        },
      }));
      res.json(result);
    }
  );
});

const PORT = 4000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
