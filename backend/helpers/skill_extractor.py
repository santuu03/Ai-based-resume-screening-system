"""
helpers/skill_extractor.py
──────────────────────────
Extracts skills from raw resume / job-description text by matching
against a curated skills database (data/skills_database.json).

Returns:
  - found skills list
  - skill categories breakdown
  - matched / missing skills given a reference set
"""

import json
import os
import re
import logging
from typing import Optional

logger = logging.getLogger(__name__)

# ── Load skills database ──────────────────────────────────────
_DB_PATH = os.path.join(
    os.path.dirname(os.path.dirname(__file__)),  # backend/
    "data",
    "skills_database.json",
)

def _load_skills_db() -> dict:
    try:
        with open(_DB_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        logger.error(f"Skills database not found at {_DB_PATH}")
        return {}
    except json.JSONDecodeError as e:
        logger.error(f"Invalid JSON in skills database: {e}")
        return {}

_SKILLS_DB: dict = _load_skills_db()

# Build a flat list of (skill_string, category) tuples, sorted
# from longest to shortest to prefer multi-word matches first.
_ALL_SKILLS: list[tuple[str, str]] = sorted(
    [
        (skill.lower(), category)
        for category, skills in _SKILLS_DB.items()
        for skill in skills
    ],
    key=lambda x: len(x[0]),
    reverse=True,
)


def extract_skills(text: str) -> dict:
    """
    Find all known skills mentioned in *text*.

    Uses whole-word / phrase matching so "java" won't match "javascript"
    and "c" won't match "cloud".

    Args:
        text: Raw or lightly cleaned text from a resume or job description.

    Returns:
        dict with:
            - 'skills'      (list[str])       : unique matched skill names
            - 'categories'  (dict[str, list]) : skills grouped by category
            - 'count'       (int)             : total skill count
    """
    if not text:
        return {"skills": [], "categories": {}, "count": 0}

    text_lower = text.lower()
    found_skills: dict[str, str] = {}  # skill → category

    for skill, category in _ALL_SKILLS:
        # Use word-boundary regex for multi-word and special skills
        # Escape dots/plus signs in skill names
        escaped = re.escape(skill)
        # For skills containing spaces, allow flexible whitespace
        pattern = r"(?<![a-z0-9\+\#])" + escaped + r"(?![a-z0-9\+\#])"
        if re.search(pattern, text_lower):
            if skill not in found_skills:
                found_skills[skill] = category

    # Group by category
    categories: dict[str, list] = {}
    for skill, cat in found_skills.items():
        categories.setdefault(cat, []).append(skill)

    skills_list = sorted(found_skills.keys())
    logger.info(f"Extracted {len(skills_list)} skills from text of length {len(text)}")

    return {
        "skills": skills_list,
        "categories": categories,
        "count": len(skills_list),
    }


def compare_skills(resume_skills: list[str], jd_skills: list[str]) -> dict:
    """
    Compare resume skills against job description skills.

    Args:
        resume_skills: Skills extracted from the resume.
        jd_skills:     Skills extracted from the job description.

    Returns:
        dict with:
            - 'matched'         (list[str]) : skills present in both
            - 'missing'         (list[str]) : JD skills not in resume
            - 'extra'           (list[str]) : resume skills not required by JD
            - 'match_count'     (int)
            - 'total_required'  (int)
            - 'coverage_pct'    (float)     : matched / total_required × 100
    """
    resume_set = set(s.lower() for s in resume_skills)
    jd_set     = set(s.lower() for s in jd_skills)

    matched = sorted(resume_set & jd_set)
    missing = sorted(jd_set - resume_set)
    extra   = sorted(resume_set - jd_set)

    total_required = len(jd_set)
    coverage = (len(matched) / total_required * 100) if total_required > 0 else 0.0

    logger.info(
        f"Skill comparison — matched: {len(matched)}, "
        f"missing: {len(missing)}, coverage: {coverage:.1f}%"
    )

    return {
        "matched":        matched,
        "missing":        missing,
        "extra":          extra,
        "match_count":    len(matched),
        "total_required": total_required,
        "coverage_pct":   round(coverage, 2),
    }
