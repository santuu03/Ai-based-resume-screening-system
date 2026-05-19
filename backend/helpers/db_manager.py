"""
helpers/db_manager.py  (UPGRADED — ATS v2)
──────────────────────
Database abstraction layer.

Primary:  MongoDB via pymongo
Fallback: SQLite via built-in sqlite3

Auto-detects which backend to use based on MONGO_URI config.
All public methods return plain Python dicts / lists — callers
never touch DB-specific objects.

Schema changes in v2:
  analyses table gains:
    - skill_score     REAL   — raw skill-match component (0-100)
    - text_score      REAL   — raw TF-IDF text component (0-100)
    - score_breakdown TEXT   — JSON: {skill_weight, text_weight, …}
    - full_explanation TEXT  — long "why this score" paragraph
    - extraction_note TEXT   — which resume sections were used
    - sections_found  TEXT   — JSON array of section names
"""

import json
import logging
import os
import sqlite3
import uuid
from datetime import datetime, timezone
from typing import Optional

logger = logging.getLogger(__name__)

# ── Lazy MongoDB connection ───────────────────────────────────
_mongo_client = None
_mongo_db     = None
_USE_MONGO    = False


def _init_mongo(uri: str) -> bool:
    """Attempt to connect to MongoDB. Returns True on success."""
    global _mongo_client, _mongo_db, _USE_MONGO
    try:
        from pymongo import MongoClient

        client = MongoClient(uri, serverSelectionTimeoutMS=3000)
        client.admin.command("ping")  # raises if unreachable
        _mongo_client = client
        _mongo_db = (
            client.get_default_database()
            if "/" in uri.split("@")[-1]
            else client["resume_screening"]
        )
        _USE_MONGO = True
        logger.info("Connected to MongoDB successfully.")
        return True
    except Exception as exc:
        logger.warning(f"MongoDB unavailable ({exc}). Falling back to SQLite.")
        return False


# ── SQLite helpers ────────────────────────────────────────────
def _get_sqlite_conn(db_path: str):
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    return conn


def _init_sqlite(db_path: str) -> None:
    """
    Create tables if they don't exist.
    Also runs ALTER TABLE to add new ATS v2 columns to existing DBs
    so old databases are upgraded automatically without data loss.
    """
    conn   = _get_sqlite_conn(db_path)
    cursor = conn.cursor()

    # ── resumes table (unchanged) ─────────────────────────────
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS resumes (
            id             TEXT PRIMARY KEY,
            candidate_name TEXT,
            file_name      TEXT NOT NULL,
            file_format    TEXT NOT NULL,
            file_path      TEXT,
            resume_text    TEXT,
            created_at     TEXT NOT NULL
        )
    """)

    # ── analyses table (v2 schema) ────────────────────────────
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS analyses (
            id               TEXT PRIMARY KEY,
            resume_id        TEXT NOT NULL,
            job_title        TEXT,
            job_description  TEXT,
            similarity_score REAL NOT NULL,        -- weighted final ATS score
            skill_score      REAL DEFAULT 0,       -- skill-match component (60%)
            text_score       REAL DEFAULT 0,       -- TF-IDF component (40%)
            score_label      TEXT,
            score_icon       TEXT,
            explanation      TEXT,                 -- short tier explanation
            full_explanation TEXT,                 -- long "why this score" paragraph
            score_breakdown  TEXT,                 -- JSON: weights + component texts
            extraction_note  TEXT,                 -- which sections were used
            sections_found   TEXT,                 -- JSON array
            recommendation   TEXT,
            resume_skills    TEXT,                 -- JSON array
            jd_skills        TEXT,                 -- JSON array
            matched_skills   TEXT,                 -- JSON array
            missing_skills   TEXT,                 -- JSON array
            top_terms        TEXT,                 -- JSON array
            coverage_pct     REAL,
            created_at       TEXT NOT NULL,
            FOREIGN KEY (resume_id) REFERENCES resumes(id)
        )
    """)

    conn.commit()

    # ── Migrate existing DB: add new columns if missing ──────
    existing_cols = {
        row[1] for row in cursor.execute("PRAGMA table_info(analyses)").fetchall()
    }
    new_cols = {
        "skill_score":      "REAL DEFAULT 0",
        "text_score":       "REAL DEFAULT 0",
        "full_explanation": "TEXT",
        "score_breakdown":  "TEXT",
        "extraction_note":  "TEXT",
        "sections_found":   "TEXT",
    }
    for col, col_type in new_cols.items():
        if col not in existing_cols:
            cursor.execute(f"ALTER TABLE analyses ADD COLUMN {col} {col_type}")
            logger.info(f"Migrated DB: added column '{col}' to analyses table.")

    # Also migrate resumes table — add file_path if missing
    resume_cols = {
        row[1] for row in cursor.execute("PRAGMA table_info(resumes)").fetchall()
    }
    if "file_path" not in resume_cols:
        cursor.execute("ALTER TABLE resumes ADD COLUMN file_path TEXT")
        logger.info("Migrated DB: added column 'file_path' to resumes table.")

    conn.commit()
    conn.close()
    logger.info(f"SQLite initialised at: {db_path}")


# ── Public initialisation ─────────────────────────────────────
def init_db(mongo_uri: str = "", sqlite_path: str = "resume_screening.db") -> None:
    """
    Initialise the database backend.
    Call this once at Flask app startup.
    """
    global _USE_MONGO
    if mongo_uri:
        success = _init_mongo(mongo_uri)
        if success:
            return

    _USE_MONGO = False
    _init_sqlite(sqlite_path)


# ── CRUD Operations ───────────────────────────────────────────

def save_resume(
    *,
    file_name: str,
    file_format: str,
    resume_text: str,
    candidate_name: str = "",
    file_path: str = "",          # permanent path on disk
    sqlite_path: str = "resume_screening.db",
) -> str:
    """
    Persist resume metadata and raw text.
    file_path: absolute path to the saved resume file on disk.
    Returns unique resume ID string.
    """
    resume_id  = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()

    doc = {
        "id":             resume_id,
        "candidate_name": candidate_name,
        "file_name":      file_name,
        "file_format":    file_format,
        "file_path":      file_path,   # absolute path on disk for serving later
        "resume_text":    resume_text,
        "created_at":     created_at,
    }

    if _USE_MONGO:
        _mongo_db["resumes"].insert_one({**doc, "_id": resume_id})
    else:
        conn = _get_sqlite_conn(sqlite_path)
        conn.execute(
            """INSERT INTO resumes
               (id, candidate_name, file_name, file_format, file_path, resume_text, created_at)
               VALUES (:id, :candidate_name, :file_name, :file_format, :file_path, :resume_text, :created_at)""",
            doc,
        )
        conn.commit()
        conn.close()

    logger.info(f"Resume saved: id={resume_id}, file={file_name}, path={file_path}")
    return resume_id


def save_analysis(
    *,
    resume_id:        str,
    job_title:        str,
    job_description:  str,
    # ATS v2: ats_result is the full dict returned by compute_ats_score()
    ats_result:       dict,
    recommendation:   str,
    sqlite_path:      str = "resume_screening.db",
) -> str:
    """
    Persist ATS analysis results for a resume.

    Args:
        resume_id:       UUID from the uploaded resume.
        job_title:       Role title string.
        job_description: Full JD text.
        ats_result:      Full dict returned by compute_ats_score().
        recommendation:  Human-readable recommendation string.
        sqlite_path:     SQLite file path (ignored when using MongoDB).

    Returns:
        Unique analysis ID string.
    """
    analysis_id = str(uuid.uuid4())
    created_at  = datetime.now(timezone.utc).isoformat()

    # Flatten the ats_result dict for storage
    doc = {
        "id":               analysis_id,
        "resume_id":        resume_id,
        "job_title":        job_title,
        "job_description":  job_description,
        # Core ATS score fields
        "similarity_score": ats_result["final_score"],
        "skill_score":      ats_result.get("skill_score", 0),
        "text_score":       ats_result.get("text_score", 0),
        "score_label":      ats_result["label"],
        "score_icon":       ats_result["icon"],
        "explanation":      ats_result["explanation"],
        "full_explanation": ats_result.get("full_explanation", ""),
        "score_breakdown":  ats_result.get("score_breakdown", {}),
        "extraction_note":  ats_result.get("extraction_note", ""),
        "sections_found":   ats_result.get("sections_found", []),
        # Skills & terms
        "recommendation":   recommendation,
        "resume_skills":    ats_result.get("resume_skills", []),
        "jd_skills":        ats_result.get("jd_skills", []),
        "matched_skills":   ats_result.get("matched_skills", []),
        "missing_skills":   ats_result.get("missing_skills", []),
        "top_terms":        ats_result.get("top_terms", []),
        "coverage_pct":     ats_result.get("skill_coverage", 0),
        "created_at":       created_at,
    }

    if _USE_MONGO:
        _mongo_db["analyses"].insert_one({**doc, "_id": analysis_id})
    else:
        # JSON-serialise all list/dict fields before inserting
        _JSON_FIELDS = (
            "resume_skills", "jd_skills", "matched_skills",
            "missing_skills", "top_terms", "score_breakdown", "sections_found",
        )
        flat = {k: v for k, v in doc.items() if k not in _JSON_FIELDS}
        flat.update({f: json.dumps(doc[f]) for f in _JSON_FIELDS})

        conn = _get_sqlite_conn(sqlite_path)
        conn.execute(
            """INSERT INTO analyses (
                id, resume_id, job_title, job_description,
                similarity_score, skill_score, text_score,
                score_label, score_icon, explanation,
                full_explanation, score_breakdown, extraction_note, sections_found,
                recommendation, resume_skills, jd_skills,
                matched_skills, missing_skills, top_terms,
                coverage_pct, created_at
               ) VALUES (
                :id, :resume_id, :job_title, :job_description,
                :similarity_score, :skill_score, :text_score,
                :score_label, :score_icon, :explanation,
                :full_explanation, :score_breakdown, :extraction_note, :sections_found,
                :recommendation, :resume_skills, :jd_skills,
                :matched_skills, :missing_skills, :top_terms,
                :coverage_pct, :created_at
               )""",
            flat,
        )
        conn.commit()
        conn.close()

    logger.info(
        f"Analysis saved: id={analysis_id}, score={doc['similarity_score']}% "
        f"(skill={doc['skill_score']}%, text={doc['text_score']}%)"
    )
    return analysis_id


def get_all_results(sqlite_path: str = "resume_screening.db") -> list:
    """
    Retrieve all analysis results joined with resume metadata,
    ordered by similarity score descending (candidate ranking).
    """
    if _USE_MONGO:
        pipeline = [
            {
                "$lookup": {
                    "from":         "resumes",
                    "localField":   "resume_id",
                    "foreignField": "id",
                    "as":           "resume",
                }
            },
            {"$unwind": {"path": "$resume", "preserveNullAndEmptyArrays": True}},
            {"$sort": {"similarity_score": -1}},
        ]
        rows = list(_mongo_db["analyses"].aggregate(pipeline))
        return [_mongo_row_to_dict(r) for r in rows]
    else:
        conn = _get_sqlite_conn(sqlite_path)
        rows = conn.execute(
            """
            SELECT
                a.*,
                r.file_name, r.file_format, r.file_path, r.candidate_name
            FROM analyses a
            LEFT JOIN resumes r ON a.resume_id = r.id
            ORDER BY a.similarity_score DESC
            """
        ).fetchall()
        conn.close()
        return [_sqlite_row_to_dict(r) for r in rows]


def get_analysis_by_id(
    analysis_id: str, sqlite_path: str = "resume_screening.db"
) -> Optional[dict]:
    """Retrieve a single analysis by ID."""
    if _USE_MONGO:
        doc = _mongo_db["analyses"].find_one({"id": analysis_id})
        return _mongo_row_to_dict(doc) if doc else None
    else:
        conn = _get_sqlite_conn(sqlite_path)
        row  = conn.execute(
            """
            SELECT a.*, r.file_name, r.file_format, r.file_path, r.candidate_name
            FROM analyses a
            LEFT JOIN resumes r ON a.resume_id = r.id
            WHERE a.id = ?
            """,
            (analysis_id,),
        ).fetchone()
        conn.close()
        return _sqlite_row_to_dict(row) if row else None


def delete_analysis(
    analysis_id: str, sqlite_path: str = "resume_screening.db"
) -> bool:
    """Delete an analysis record by ID. Returns True if deleted, False if not found."""
    if _USE_MONGO:
        result = _mongo_db["analyses"].delete_one({"id": analysis_id})
        return result.deleted_count > 0
    else:
        conn = _get_sqlite_conn(sqlite_path)
        cursor = conn.cursor()
        cursor.execute("DELETE FROM analyses WHERE id = ?", (analysis_id,))
        conn.commit()
        deleted = cursor.rowcount > 0
        conn.close()
        return deleted


# ── Row converters ────────────────────────────────────────────

# Fields stored as JSON strings in SQLite
_JSON_ARRAY_FIELDS = (
    "resume_skills", "jd_skills", "matched_skills",
    "missing_skills", "top_terms", "sections_found",
)
_JSON_DICT_FIELDS = ("score_breakdown",)


def _sqlite_row_to_dict(row) -> dict:
    """Convert a sqlite3.Row to a plain dict, deserialising JSON fields."""
    if row is None:
        return {}
    d = dict(row)
    for key in _JSON_ARRAY_FIELDS:
        if key in d and isinstance(d[key], str):
            try:
                d[key] = json.loads(d[key])
            except (json.JSONDecodeError, TypeError):
                d[key] = []
    for key in _JSON_DICT_FIELDS:
        if key in d and isinstance(d[key], str):
            try:
                d[key] = json.loads(d[key])
            except (json.JSONDecodeError, TypeError):
                d[key] = {}
    return d


def _mongo_row_to_dict(doc: dict) -> dict:
    """Strip MongoDB internal fields and flatten resume sub-doc."""
    if not doc:
        return {}
    d = {k: v for k, v in doc.items() if k != "_id"}
    if "resume" in d:
        r = d.pop("resume")
        d["file_name"]      = r.get("file_name", "")
        d["file_format"]    = r.get("file_format", "")
        d["candidate_name"] = r.get("candidate_name", "")
    return d
