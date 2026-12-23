-- Source snapshots are isolated from approved application curriculum and user data.
CREATE TABLE curriculum_import_snapshot (
  fingerprint TEXT PRIMARY KEY,
  imported_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  verification_status TEXT NOT NULL DEFAULT 'DISCOVERED' CHECK (verification_status = 'DISCOVERED')
);
CREATE TABLE curriculum_import_level (
  fingerprint TEXT NOT NULL REFERENCES curriculum_import_snapshot(fingerprint),
  code TEXT NOT NULL, stage TEXT NOT NULL, sort_order INTEGER NOT NULL,
  PRIMARY KEY (fingerprint, code)
);
CREATE TABLE curriculum_import_subject (
  fingerprint TEXT NOT NULL REFERENCES curriculum_import_snapshot(fingerprint),
  id TEXT NOT NULL, label TEXT NOT NULL, domain TEXT NOT NULL,
  PRIMARY KEY (fingerprint, id)
);
CREATE TABLE curriculum_import_course (
  fingerprint TEXT NOT NULL, id TEXT NOT NULL, level TEXT NOT NULL, subject TEXT NOT NULL,
  PRIMARY KEY (fingerprint, id),
  FOREIGN KEY (fingerprint, level) REFERENCES curriculum_import_level(fingerprint, code),
  FOREIGN KEY (fingerprint, subject) REFERENCES curriculum_import_subject(fingerprint, id)
);
CREATE TABLE curriculum_import_document (
  fingerprint TEXT NOT NULL REFERENCES curriculum_import_snapshot(fingerprint),
  id TEXT NOT NULL, preview_url TEXT NOT NULL,
  PRIMARY KEY (fingerprint, id)
);
CREATE TABLE curriculum_import_edition (
  fingerprint TEXT NOT NULL, id TEXT NOT NULL, document TEXT NOT NULL,
  drive_title TEXT, pages INTEGER, preview_hash TEXT, source_state TEXT NOT NULL,
  rights_ok BOOLEAN NOT NULL DEFAULT FALSE CHECK (rights_ok = FALSE),
  PRIMARY KEY (fingerprint, id),
  FOREIGN KEY (fingerprint, document) REFERENCES curriculum_import_document(fingerprint, id)
);
CREATE TABLE curriculum_import_listing (
  fingerprint TEXT NOT NULL, id TEXT NOT NULL, source_url TEXT NOT NULL,
  source_label TEXT NOT NULL, category TEXT NOT NULL, document TEXT NOT NULL,
  PRIMARY KEY (fingerprint, id),
  FOREIGN KEY (fingerprint, document) REFERENCES curriculum_import_document(fingerprint, id)
);
CREATE TABLE curriculum_import_source_range (
  fingerprint TEXT NOT NULL, course TEXT NOT NULL, edition TEXT NOT NULL,
  first_page INTEGER NOT NULL CHECK (first_page > 0), last_page INTEGER CHECK (last_page >= first_page),
  PRIMARY KEY (fingerprint, course, edition),
  FOREIGN KEY (fingerprint, course) REFERENCES curriculum_import_course(fingerprint, id),
  FOREIGN KEY (fingerprint, edition) REFERENCES curriculum_import_edition(fingerprint, id)
);
CREATE TABLE curriculum_import_page (
  fingerprint TEXT NOT NULL, edition TEXT NOT NULL, page_no INTEGER NOT NULL CHECK (page_no > 0),
  kind TEXT NOT NULL, label_hint TEXT, text_hash TEXT NOT NULL,
  PRIMARY KEY (fingerprint, edition, page_no),
  FOREIGN KEY (fingerprint, edition) REFERENCES curriculum_import_edition(fingerprint, id)
);
CREATE TABLE curriculum_import_candidate (
  fingerprint TEXT NOT NULL, id TEXT NOT NULL, course TEXT NOT NULL, edition TEXT NOT NULL,
  page_no INTEGER NOT NULL, ordinal INTEGER NOT NULL, action_hint TEXT NOT NULL, source_fingerprint TEXT NOT NULL,
  PRIMARY KEY (fingerprint, id),
  FOREIGN KEY (fingerprint, course, edition) REFERENCES curriculum_import_source_range(fingerprint, course, edition),
  FOREIGN KEY (fingerprint, edition, page_no) REFERENCES curriculum_import_page(fingerprint, edition, page_no)
);
CREATE TABLE curriculum_import_practice_link (
  fingerprint TEXT NOT NULL, dte_course TEXT NOT NULL, school_course TEXT NOT NULL, basis TEXT NOT NULL,
  PRIMARY KEY (fingerprint, dte_course, school_course),
  FOREIGN KEY (fingerprint, dte_course) REFERENCES curriculum_import_course(fingerprint, id),
  FOREIGN KEY (fingerprint, school_course) REFERENCES curriculum_import_course(fingerprint, id)
);
CREATE TABLE curriculum_import_issue (
  fingerprint TEXT NOT NULL REFERENCES curriculum_import_snapshot(fingerprint),
  id TEXT NOT NULL, source_area TEXT NOT NULL, concern TEXT NOT NULL, resolution TEXT NOT NULL,
  PRIMARY KEY (fingerprint, id)
);
