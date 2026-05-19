"""
app.py — AI-Based Resume Screening System — Flask Backend  (ATS v2)
════════════════════════════════════════════════════════════════════

REST API Endpoints:
  POST   /api/upload        — Upload a resume file (PDF / DOCX)
  POST   /api/analyze       — ATS-style analysis against a job description
  GET    /api/results       — Fetch all ranked candidate results
  GET    /api/results/<id>  — Fetch a single analysis result
  GET    /api/health        — Health / liveness check

ATS Scoring (v2):
  Final Score = (Skill Match × 60%) + (TF-IDF Similarity × 40%)
  Only relevant resume sections (Skills, Projects, Objective,
  Experience) are used for the TF-IDF component — not the full
  resume — which eliminates the low-score noise from personal
  details, dates, addresses, etc.

Run:
  Development : python app.py
  Production  : gunicorn -w 4 -b 0.0.0.0:$PORT app:app
"""

import logging
import os
import traceback
import uuid                      # needed for unique upload filenames
from datetime import datetime, timezone

from flask import Flask, jsonify, request
from flask_cors import CORS
from werkzeug.utils import secure_filename

# ── Project imports ───────────────────────────────────────────
from config import Config

from helpers.db_manager import (
    get_all_results,
    get_analysis_by_id,
    init_db,
    save_analysis,
    save_resume,
    delete_analysis,
)
from helpers.resume_parser import parse_resume

# ATS v2 — single entry-point for all scoring logic
from helpers.ats_scorer import compute_ats_score, generate_recommendation

# ── Logging setup ─────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger(__name__)


# ── Flask app factory ─────────────────────────────────────────
def create_app(config: Config = Config()) -> Flask:
    app = Flask(__name__)
    app.config.from_object(config)

    # CORS — allow configured frontend origins for ALL /api routes
    CORS(app, resources={r"/api/*": {"origins": config.ALLOWED_ORIGINS}})

    # Ensure upload directory exists (create all parent dirs if needed)
    try:
        os.makedirs(config.UPLOAD_FOLDER, exist_ok=True)
        logger.info(f"Upload folder ready: {os.path.abspath(config.UPLOAD_FOLDER)}")
    except OSError as e:
        logger.error(f"Could not create upload folder '{config.UPLOAD_FOLDER}': {e}")

    # Initialise database (MongoDB → SQLite fallback)
    init_db(
        mongo_uri=config.MONGO_URI,
        sqlite_path=config.SQLITE_DB_PATH,
    )

    # ── Utility helpers ───────────────────────────────────────

    def allowed_file(filename: str) -> bool:
        return (
            "." in filename
            and filename.rsplit(".", 1)[1].lower() in config.ALLOWED_EXTENSIONS
        )

    def success_response(data: dict, status: int = 200):
        return jsonify({"success": True, "data": data}), status

    def error_response(message: str, status: int = 400, details: str = ""):
        payload = {"success": False, "error": message}
        if details:
            payload["details"] = details
        return jsonify(payload), status

    # ═══════════════════════════════════════════════════════════
    # ROUTE: Health Check
    # GET /api/health
    # ═══════════════════════════════════════════════════════════
    @app.route("/api/health", methods=["GET"])
    def health():
        """Simple liveness probe — returns server status."""
        return success_response({
            "status":    "healthy",
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "version":   "2.0.0",          # bumped for ATS v2
            "scoring":   "ATS weighted (skill 60% + TF-IDF 40%)",
        })

    # ═══════════════════════════════════════════════════════════
    # ROUTE: Upload Resume
    # POST /api/upload
    # Form-data: file (PDF/DOCX), candidate_name (optional)
    # ═══════════════════════════════════════════════════════════
    @app.route("/api/upload", methods=["POST"])
    def upload_resume():
        """
        Upload a resume file (PDF or DOCX).
        Extracts text and stores it in the database.
        Returns resume_id for use with /api/analyze.
        
        Required fields:
          - file: Resume file (PDF/DOCX)
          - candidate_name: Name of the candidate (required, cannot be empty)
        """
        try:
            # ── Validate file presence ────────────────────────
            if "file" not in request.files:
                return error_response(
                    "No file provided. Send the file as multipart/form-data."
                )

            file = request.files["file"]
            if not file or file.filename == "":
                return error_response("Empty filename — please select a file.")

            if not allowed_file(file.filename):
                exts = ", ".join(config.ALLOWED_EXTENSIONS).upper()
                return error_response(
                    f"File type not allowed. Accepted formats: {exts}"
                )

            # ── Validate candidate name (REQUIRED) ────────────────────
            candidate_name = request.form.get("candidate_name", "").strip()
            if not candidate_name:
                return error_response(
                    "Candidate name is required. Please provide a valid name."
                )

            # ── Build a unique permanent filename ────────────────────────
            # uuid.uuid4().hex gives a 32-char hex string — guaranteed unique.
            # We keep the original extension so the file can be served
            # with the correct MIME type.
            ext         = file.filename.rsplit(".", 1)[1].lower()
            unique_name = f"{uuid.uuid4().hex}.{ext}"        # e.g. a1b2c3d4.pdf
            upload_path = os.path.join(config.UPLOAD_FOLDER, unique_name)

            # Ensure folder exists (belt-and-suspenders in case mkdir failed at startup)
            os.makedirs(config.UPLOAD_FOLDER, exist_ok=True)

            # Save the file to disk
            file.save(upload_path)
            abs_path = os.path.abspath(upload_path)
            logger.info(f"Resume saved: {abs_path}")

            # ── Parse text from file ──────────────────────────────
            parsed = parse_resume(upload_path)

            # ── Persist to DB (only after successful parse) ────────────
            # If save_resume() raises, we delete the file to prevent
            # orphan files (file on disk, no DB record).
            try:
                resume_id = save_resume(
                    file_name=file.filename,
                    file_format=parsed["format"],
                    resume_text=parsed["text"],
                    candidate_name=candidate_name,
                    file_path=abs_path,             # stored for serving later
                    sqlite_path=config.SQLITE_DB_PATH,
                )
            except Exception as db_err:
                # Clean up the saved file so disk and DB stay in sync
                try:
                    os.remove(upload_path)
                except OSError:
                    pass
                logger.error(f"DB save failed, file cleaned up: {db_err}")
                raise RuntimeError("Database error while saving resume.") from db_err

            preview = (
                parsed["text"][:300] + "…"
                if len(parsed["text"]) > 300
                else parsed["text"]
            )

            return success_response(
                {
                    "resume_id":      resume_id,
                    "file_name":      parsed["file_name"],
                    "format":         parsed["format"],
                    "candidate_name": candidate_name,
                    "char_count":     parsed["char_count"],
                    "text_preview":   preview,
                },
                status=201,
            )

        except FileNotFoundError as exc:
            logger.error(f"File not found during upload: {exc}")
            return error_response(str(exc), 404)
        except ValueError as exc:
            logger.error(f"Validation error during upload: {exc}")
            return error_response(str(exc), 422)
        except RuntimeError as exc:
            logger.error(f"Runtime error during upload: {exc}")
            return error_response(str(exc), 500)
        except Exception:
            logger.error(f"Unexpected upload error:\n{traceback.format_exc()}")
            return error_response(
                "Upload failed due to a server error. Check logs for details.", 500
            )

    # ═══════════════════════════════════════════════════════════
    # ROUTE: Analyse Resume  (ATS v2)
    # POST /api/analyze
    # JSON body: { resume_id, job_description, job_title? }
    #
    # Scoring pipeline (all in ats_scorer.compute_ats_score):
    #   1. Extract relevant resume sections (Skills/Projects/Objective)
    #   2. Extract skills from resume + JD
    #   3. Skill match score  (60% of final)
    #   4. TF-IDF cosine sim  (40% of final)
    #   5. Weighted final score + explanation breakdown
    # ═══════════════════════════════════════════════════════════
    @app.route("/api/analyze", methods=["POST"])
    def analyze_resume():
        """
        Run ATS-style weighted analysis on a previously uploaded resume.

        Accepts either:
          - resume_id  (UUID from /api/upload)
          - resume_text (inline raw text — useful for testing)

        Returns full scoring breakdown including matched/missing skills,
        section extraction note, and 'why this score' explanation.
        """
        try:
            body = request.get_json(force=True)
            if not body:
                return error_response("Request body must be JSON.")

            resume_id       = (body.get("resume_id")       or "").strip()
            job_description = (body.get("job_description") or "").strip()
            job_title       = (body.get("job_title")       or "Untitled Role").strip()
            resume_text     = (body.get("resume_text")     or "").strip()
            candidate_name  = ""
            file_name       = ""

            # ── Validation ────────────────────────────────────
            if not resume_id and not resume_text:
                return error_response(
                    "Provide either 'resume_id' (from /api/upload) "
                    "or 'resume_text' (raw text)."
                )
            if not job_description:
                return error_response("'job_description' is required.")
            if len(job_description) < 50:
                return error_response(
                    "Job description is too short (minimum 50 characters). "
                    "Please provide a more detailed description for accurate ATS scoring."
                )

            if resume_id and not resume_text:
                from helpers.db_manager import _get_sqlite_conn, _USE_MONGO, _mongo_db
                if _USE_MONGO:
                    doc = _mongo_db["resumes"].find_one({"id": resume_id})
                    resume_text = doc["resume_text"] if doc else ""
                    candidate_name = doc.get("candidate_name", "") if doc else ""
                    file_name = doc.get("file_name", "") if doc else ""
                else:
                    conn = _get_sqlite_conn(config.SQLITE_DB_PATH)
                    row  = conn.execute(
                        "SELECT resume_text, candidate_name, file_name FROM resumes WHERE id=?", (resume_id,)
                    ).fetchone()
                    conn.close()
                    resume_text = row["resume_text"] if row else ""
                    candidate_name = row["candidate_name"] if row else ""
                    file_name = row["file_name"] if row else ""

                if not resume_text:
                    return error_response(
                        f"No resume found with id '{resume_id}'. "
                        "Please upload the resume first via /api/upload.",
                        404,
                    )

            # ════════════════════════════════════════════════════
            # ATS SCORING PIPELINE (v2)
            # Single call — compute_ats_score does everything:
            #   • section extraction
            #   • skill extraction (resume + JD)
            #   • skill match score (60%)
            #   • TF-IDF similarity (40%)
            #   • weighted final score
            #   • score breakdown & explanation
            # ════════════════════════════════════════════════════
            logger.info(
                f"Running ATS analysis — resume_id='{resume_id}', "
                f"jd_length={len(job_description)} chars"
            )
            ats = compute_ats_score(resume_text, job_description)

            # Generate the recommendation paragraph
            recommendation = generate_recommendation(
                final_score    = ats["final_score"],
                matched_skills = ats["matched_skills"],
                missing_skills = ats["missing_skills"],
            )

            # ── Persist to database ───────────────────────────
            analysis_id = save_analysis(
                resume_id       = resume_id or "inline",
                job_title       = job_title,
                job_description = job_description,
                ats_result      = ats,            # full ATS result dict
                recommendation  = recommendation,
                sqlite_path     = config.SQLITE_DB_PATH,
            )

            # ── Build API response ────────────────────────────
            # The 'similarity' key keeps the same shape the frontend
            # expects (score, label, icon, explanation) so the
            # ScoreGauge component works without changes.
            return success_response({
                "analysis_id":   analysis_id,
                "resume_id":     resume_id,
                "job_title":     job_title,
                "candidate_name": candidate_name,
                "file_name":      file_name,

                # ── Legacy-compatible similarity block ─────────
                # score = weighted final ATS score (0-100)
                "similarity": {
                    "score":       ats["final_score"],
                    "raw_score":   round(ats["final_score"] / 100, 4),
                    "label":       ats["label"],
                    "icon":        ats["icon"],
                    "explanation": ats["explanation"],
                },

                # ── ATS score breakdown ────────────────────────
                "ats_score_breakdown": ats["score_breakdown"],
                "full_explanation":    ats["full_explanation"],
                "extraction_note":     ats["extraction_note"],
                "sections_found":      ats["sections_found"],

                # ── Skills ─────────────────────────────────────
                "resume_skills":            ats["resume_skills"],
                "resume_skill_categories":  ats["resume_skill_categories"],
                "jd_skills":                ats["jd_skills"],
                "matched_skills":           ats["matched_skills"],
                "missing_skills":           ats["missing_skills"],
                "extra_skills":             ats["extra_skills"],
                "skill_coverage":           ats["skill_coverage"],

                # ── Text analysis ──────────────────────────────
                "top_terms":       ats["top_terms"],
                "recommendation":  recommendation,
            })

        except ValueError as exc:
            return error_response(str(exc), 422)
        except RuntimeError as exc:
            return error_response("Analysis failed.", 500, str(exc))
        except Exception:
            logger.error(traceback.format_exc())
            return error_response("An unexpected error occurred.", 500)

    # ═══════════════════════════════════════════════════════════
    # ROUTE: Serve Resume File
    # GET /api/resumes/<resume_id>/file
    #
    # Streams the stored resume file (PDF or DOCX) to the browser.
    # PDFs open inline; DOCX files trigger a download.
    # ═══════════════════════════════════════════════════════════
    @app.route("/api/resumes/<resume_id>/file", methods=["GET"])
    def serve_resume_file(resume_id: str):
        """
        Stream a stored resume file to the browser.
          - PDF  → opens inline in a new tab
          - DOCX → triggers a download
        Returns 404 with a clear message if the file is not on disk.
        """
        import re, sqlite3
        from flask import send_file

        try:
            # ── Step 1: Validate that resume_id looks like a UUID ───────────
            # Old records used strings like 'inline' as resume_id.
            # We reject those immediately with a clear 400 error.
            UUID_RE = re.compile(
                r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$',
                re.IGNORECASE
            )
            if not UUID_RE.match(resume_id):
                logger.warning(f"Invalid resume_id format received: '{resume_id}'")
                return error_response(
                    f"'{resume_id}' is not a valid resume ID. "
                    "This record was created before file storage was enabled.",
                    400
                )

            # ── Step 2: Look up file path in DB ────────────────────────
            conn = sqlite3.connect(config.SQLITE_DB_PATH)
            conn.row_factory = sqlite3.Row
            row = conn.execute(
                "SELECT file_path, file_name, file_format FROM resumes WHERE id = ?",
                (resume_id,)
            ).fetchone()
            conn.close()

            if not row:
                return error_response(
                    f"No resume record found for ID '{resume_id}'.", 404
                )

            file_path   = row["file_path"]   or ""
            file_name   = row["file_name"]   or "resume"
            file_format = (row["file_format"] or "pdf").lower()

            # \u2500\u2500 Verify the file actually exists on disk \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
            if not file_path or not os.path.isfile(file_path):
                logger.warning(
                    f"Resume file missing on disk for resume_id={resume_id}. "
                    f"Stored path: '{file_path}'"
                )
                return error_response(
                    "Resume file not found on server. "
                    "It may have been uploaded before file storage was enabled, "
                    "or the file was moved/deleted.", 404
                )

            # \u2500\u2500 Determine correct MIME type \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
            mime_map = {
                "pdf":  "application/pdf",
                "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            }
            mime_type    = mime_map.get(file_format, "application/octet-stream")
            as_attachment = (file_format != "pdf")   # PDF opens inline; DOCX downloads

            logger.info(
                f"Serving resume: id={resume_id}, file={file_name}, "
                f"format={file_format}, path={file_path}"
            )

            return send_file(
                file_path,
                mimetype=mime_type,
                as_attachment=as_attachment,
                download_name=file_name,
            )

        except Exception:
            logger.error(f"Error serving resume {resume_id}:\n{traceback.format_exc()}")
            return error_response("Failed to serve resume file.", 500)

    # ═══════════════════════════════════════════════════════════
    # ROUTE: Get All Results (Candidate Ranking)
    # GET /api/results
    # ═══════════════════════════════════════════════════════════
    @app.route("/api/results", methods=["GET"])
    def get_results():
        """
        Return all analysed candidates ranked by ATS score (descending).
        Large text fields (resume_text, job_description) are excluded.
        """
        try:
            results = get_all_results(sqlite_path=config.SQLITE_DB_PATH)
            clean   = []
            for r in results:
                # Determine if the resume file is actually available to view.
                # Legacy records before file-storage used "inline" as resume_id.
                # We expose has_file=True only if the ID is a valid UUID AND
                # the file physically exists on disk — so the UI can decide
                # whether to show or disable the "View Resume" button.
                rid       = r.get("resume_id", "") or ""
                file_path = r.get("file_path", "") or ""
                is_uuid   = (
                    len(rid) == 36
                    and rid.count("-") == 4
                    and rid.replace("-", "").isalnum()
                )
                has_file  = is_uuid and bool(file_path) and os.path.isfile(file_path)

                clean.append({
                    "analysis_id":    r.get("id"),
                    "resume_id":      rid if is_uuid else None,  # never expose "inline"
                    "candidate_name": r.get("candidate_name") or r.get("file_name", "Unknown"),
                    "file_name":      r.get("file_name"),
                    "job_title":      r.get("job_title"),
                    "score":          r.get("similarity_score"),
                    "skill_score":    r.get("skill_score"),
                    "text_score":     r.get("text_score"),
                    "score_label":    r.get("score_label"),
                    "score_icon":     r.get("score_icon"),
                    "matched_skills": r.get("matched_skills", []),
                    "missing_skills": r.get("missing_skills", []),
                    "coverage_pct":   r.get("coverage_pct"),
                    "file_format":    r.get("file_format"),
                    "has_file":       has_file,   # UI checks this before showing View Resume
                    "created_at":     r.get("created_at"),
                })
            return success_response({"candidates": clean, "total": len(clean)})

        except Exception:
            logger.error(traceback.format_exc())
            return error_response("Failed to retrieve results.", 500)

    # ═══════════════════════════════════════════════════════════
    # ROUTE: Get Single Result
    # GET /api/results/<analysis_id>
    # ═══════════════════════════════════════════════════════════
    @app.route("/api/results/<analysis_id>", methods=["GET"])
    def get_single_result(analysis_id: str):
        """Return full detail for a single ATS analysis."""
        try:
            result = get_analysis_by_id(analysis_id, config.SQLITE_DB_PATH)
            if not result:
                return error_response(
                    f"No analysis found with id '{analysis_id}'.", 404
                )
            return success_response(result)

        except Exception:
            logger.error(traceback.format_exc())
            return error_response("Failed to retrieve result.", 500)

    # ═══════════════════════════════════════════════════════════
    # ROUTE: Delete Analysis Result
    # DELETE /api/results/<analysis_id>
    # ═══════════════════════════════════════════════════════════
    @app.route("/api/results/<analysis_id>", methods=["DELETE"])
    def delete_result(analysis_id: str):
        """Delete an analysis record by ID."""
        try:
            deleted = delete_analysis(analysis_id, config.SQLITE_DB_PATH)
            if not deleted:
                return error_response(
                    f"No analysis found with id '{analysis_id}'.", 404
                )
            return success_response({
                "message": f"Analysis '{analysis_id}' deleted successfully.",
                "analysis_id": analysis_id,
            }, status=200)

        except Exception:
            logger.error(traceback.format_exc())
            return error_response("Failed to delete result.", 500)

    # ── Global error handlers ──────────────────────────────────
    @app.errorhandler(404)
    def not_found(e):
        return error_response("Endpoint not found.", 404)

    @app.errorhandler(405)
    def method_not_allowed(e):
        return error_response("HTTP method not allowed.", 405)

    @app.errorhandler(413)
    def payload_too_large(e):
        return error_response("File too large. Maximum allowed size is 16 MB.", 413)

    @app.errorhandler(500)
    def internal_error(e):
        return error_response("Internal server error.", 500)

    return app


# ── Entry point ───────────────────────────────────────────────
app = create_app()

if __name__ == "__main__":
    logger.info("Starting AI Resume Screening API (ATS v2)...")
    app.run(
        host="0.0.0.0",
        port=int(os.getenv("PORT", 5001)),
        debug=Config.DEBUG,
    )
