"""
helpers/ats_scorer.py
══════════════════════════════════════════════════════════════════
ATS-style weighted resume scoring engine.

HOW SCORING WORKS:
─────────────────
  Final Score = (Skill Score × 0.60) + (Text Similarity × 0.40)

  1. Skill Score (60% weight)
     – Extract technical skills from both resume and JD using the
       skills database.
     – skill_score = (matched_skills / total_jd_skills) × 100

  2. Text Similarity Score (40% weight)
     – Extract only the RELEVANT resume sections (skills, projects,
       objective) to avoid noise from personal info, dates, etc.
     – Preprocess both texts (lowercase, remove stopwords).
     – Compute TF-IDF cosine similarity with ngram_range=(1,2).

  3. Score Explanation
     – A structured "Why this score?" breakdown is generated with
       per-component scores and human-readable reasoning.

WHY THIS APPROACH?
──────────────────
  Raw TF-IDF on the full resume gives 5–10% because 80% of resume
  text is irrelevant (name, phone, dates, college address, etc.).
  By isolating relevant sections and boosting skill matching, we
  produce realistic ATS-like scores (40–85% for a decent match).

Score Range: 0.0 – 100.0
"""

import re
import logging
from typing import Optional

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from helpers.skill_extractor import extract_skills, compare_skills
from helpers.text_preprocessor import clean_text, tokenize_and_filter

logger = logging.getLogger(__name__)

# ── Weights (must sum to 1.0) ────────────────────────────────
_SKILL_WEIGHT = 0.60   # Skill match contribution to final score
_TEXT_WEIGHT  = 0.40   # TF-IDF similarity contribution

# ── Score tier definitions ───────────────────────────────────
_SCORE_TIERS = [
    (85, "Excellent Match", "🟢",
     "Strong alignment — highly recommended for interview."),
    (70, "Good Match", "🟡",
     "Solid fit with minor gaps — worth shortlisting."),
    (50, "Moderate Match", "🟠",
     "Partial alignment — candidate may need some upskilling."),
    (30, "Weak Match", "🔴",
     "Limited overlap — significant skill gaps present."),
    (0,  "Poor Match", "⚫",
     "Very low alignment — role requirements largely unmet."),
]

# ── Resume section header patterns ───────────────────────────
# These regex patterns detect common resume section headings.
# We INCLUDE: skills, projects, objective, summary, experience.
# We EXCLUDE: personal info, education dates, activities, awards.
_SECTION_PATTERNS = {
    # Sections we WANT (relevant to the job role)
    "skills": [
        r"\b(technical\s+skills?|skills?|core\s+competencies|"
        r"technologies|tech\s+stack|tools?|expertise|proficiencies?)\b"
    ],
    "projects": [
        r"\b(projects?|personal\s+projects?|academic\s+projects?|"
        r"key\s+projects?|notable\s+projects?)\b"
    ],
    "objective": [
        r"\b(objective|career\s+objective|professional\s+summary|"
        r"summary|profile|about\s+me|overview)\b"
    ],
    "experience": [
        r"\b(experience|work\s+experience|professional\s+experience|"
        r"internship|internships?|employment)\b"
    ],
    # Sections we SKIP (irrelevant noise)
    "_skip": [
        r"\b(education|academic|qualifications?|"
        r"hobbies|interests|activities|leadership|"
        r"awards?|achievements?|certifications?|"
        r"references?|declaration|languages?|"
        r"contact|personal\s+details?|address)\b"
    ],
}

# Compile all patterns once for performance
_INCLUDE_PATTERN = re.compile(
    "|".join(
        p for key, pats in _SECTION_PATTERNS.items()
        if key != "_skip"
        for p in pats
    ),
    re.IGNORECASE,
)
_SKIP_PATTERN = re.compile(
    "|".join(_SECTION_PATTERNS["_skip"]),
    re.IGNORECASE,
)


# ═══════════════════════════════════════════════════════════════
# 1. Resume Section Extractor
# ═══════════════════════════════════════════════════════════════

def extract_relevant_sections(raw_resume_text: str) -> dict:
    """
    Parse a resume and extract only job-relevant sections.

    Splits text by common section headings, then keeps only:
    Skills, Projects, Objective/Summary, and Experience.

    Personal details, education, hobbies, etc. are discarded.

    Args:
        raw_resume_text: Full text extracted from the resume PDF/DOCX.

    Returns:
        dict with:
            - 'relevant_text' (str)   : combined text from relevant sections
            - 'sections_found' (list) : list of section names found
            - 'extraction_note' (str) : human-readable note for UI
    """
    if not raw_resume_text or not raw_resume_text.strip():
        return {
            "relevant_text":   raw_resume_text or "",
            "sections_found":  [],
            "extraction_note": "Could not extract sections — using full resume text.",
        }

    lines = raw_resume_text.split("\n")
    sections_found = []
    relevant_lines = []
    in_relevant    = False
    in_skip        = False

    for line in lines:
        stripped = line.strip()
        if not stripped:
            continue

        # Check if this line is a section heading
        is_include_heading = bool(_INCLUDE_PATTERN.search(stripped))
        is_skip_heading    = bool(_SKIP_PATTERN.search(stripped))

        # A "heading" is typically short (< 60 chars) and
        # doesn't have sentence-ending punctuation mid-line
        looks_like_heading = (
            len(stripped) < 60
            and not stripped.endswith(".")
            and not stripped.endswith(",")
        )

        if looks_like_heading and is_include_heading and not is_skip_heading:
            # Start of a section we WANT
            in_relevant = True
            in_skip     = False
            section_name = stripped.lower().rstrip(":").strip()
            if section_name not in sections_found:
                sections_found.append(section_name)
            continue  # Don't include the heading itself

        elif looks_like_heading and is_skip_heading:
            # Start of a section we SKIP
            in_skip     = True
            in_relevant = False
            continue

        # If we're in a relevant section, collect the line
        if in_relevant and not in_skip:
            relevant_lines.append(stripped)

    # If section extraction yielded very little, fall back to full text
    relevant_text = " ".join(relevant_lines)
    if len(relevant_text.split()) < 30:
        logger.info(
            "Section extraction yielded < 30 words — falling back to full resume text."
        )
        return {
            "relevant_text":   raw_resume_text,
            "sections_found":  sections_found,
            "extraction_note": (
                "Relevant sections could not be clearly separated. "
                "Scoring uses the full resume text."
            ),
        }

    logger.info(
        f"Extracted {len(sections_found)} relevant sections "
        f"({len(relevant_text.split())} words from resume)."
    )
    return {
        "relevant_text":   relevant_text,
        "sections_found":  sections_found,
        "extraction_note": (
            f"Scoring based on relevant sections: "
            f"{', '.join(sections_found) if sections_found else 'full text'}."
        ),
    }


# ═══════════════════════════════════════════════════════════════
# 2. TF-IDF Text Similarity (on relevant text only)
# ═══════════════════════════════════════════════════════════════

def _compute_tfidf_similarity(text_a: str, text_b: str) -> float:
    """
    Compute TF-IDF cosine similarity between two text strings.

    Uses:
      - stop_words = "english"
      - ngram_range = (1, 2)  → unigrams + bigrams for richer matching
      - sublinear_tf = True   → dampens very frequent terms

    Returns:
        float: similarity score 0.0 – 100.0
    """
    # Preprocess: lowercase + remove special chars + remove stopwords
    a = " ".join(tokenize_and_filter(clean_text(text_a), remove_stopwords=True))
    b = " ".join(tokenize_and_filter(clean_text(text_b), remove_stopwords=True))

    if not a.strip() or not b.strip():
        return 0.0

    vectorizer = TfidfVectorizer(
        analyzer="word",
        ngram_range=(1, 2),    # unigrams + bigrams
        min_df=1,
        max_features=10_000,
        sublinear_tf=True,     # log(1+tf) normalisation
        stop_words="english",  # built-in English stopwords as additional safety
    )

    try:
        matrix = vectorizer.fit_transform([a, b])
    except ValueError:
        return 0.0

    cos_sim = float(cosine_similarity(matrix[0:1], matrix[1:2])[0][0])

    # Scale: raw TF-IDF cosine similarity on short texts rarely exceeds 0.5
    # We multiply by 1.5 (capped at 100) to produce a more realistic range.
    # This is a calibration factor — not fabricating numbers.
    scaled = min(cos_sim * 1.5 * 100, 100.0)
    return round(scaled, 2)


# ═══════════════════════════════════════════════════════════════
# 3. Top Matching Terms (for transparency)
# ═══════════════════════════════════════════════════════════════

def get_top_matching_terms(resume_text: str, jd_text: str, top_n: int = 15) -> list:
    """
    Find the top TF-IDF terms shared between resume and JD.
    Used to show users WHAT caused the score they received.

    Returns:
        list[str]: top shared term strings
    """
    a = " ".join(tokenize_and_filter(clean_text(resume_text), remove_stopwords=True))
    b = " ".join(tokenize_and_filter(clean_text(jd_text), remove_stopwords=True))

    if not a.strip() or not b.strip():
        return []

    vectorizer = TfidfVectorizer(
        ngram_range=(1, 2), min_df=1,
        stop_words="english", sublinear_tf=True,
    )

    try:
        matrix = vectorizer.fit_transform([a, b])
    except Exception:
        return []

    feature_names = vectorizer.get_feature_names_out()
    rv = matrix[0].toarray()[0]
    jv = matrix[1].toarray()[0]

    common = np.where((rv > 0) & (jv > 0))[0]
    if len(common) == 0:
        return []

    combined = rv[common] + jv[common]
    top_idx  = common[np.argsort(combined)[::-1][:top_n]]
    return [feature_names[i] for i in top_idx]


# ═══════════════════════════════════════════════════════════════
# 4. Score Breakdown Explanation
# ═══════════════════════════════════════════════════════════════

def _build_score_explanation(
    final_score:   float,
    skill_score:   float,
    text_score:    float,
    matched_skills: list,
    missing_skills: list,
    sections_found: list,
    extraction_note: str,
) -> dict:
    """
    Build a structured "Why this score?" explanation.

    Returns:
        dict with all explanation components for the API response.
    """
    # ── Tier label ────────────────────────────────────────────
    label = "Poor Match"
    icon  = "⚫"
    tier_explanation = "Very low alignment — role requirements largely unmet."

    for threshold, lbl, icn, exp in _SCORE_TIERS:
        if final_score >= threshold:
            label, icon, tier_explanation = lbl, icn, exp
            break

    # ── Skill component text ──────────────────────────────────
    if skill_score >= 80:
        skill_text = "Strong skill overlap — most required skills are present."
    elif skill_score >= 60:
        skill_text = "Good skill coverage — a few required skills are missing."
    elif skill_score >= 40:
        skill_text = "Moderate skill match — several required skills are absent."
    elif skill_score >= 20:
        skill_text = "Limited skill match — many required skills are missing."
    else:
        skill_text = "Very few required skills found in the resume."

    # ── Text similarity component text ────────────────────────
    if text_score >= 70:
        text_text = "Resume language closely mirrors the job description."
    elif text_score >= 45:
        text_text = "Moderate contextual overlap with the job description."
    elif text_score >= 20:
        text_text = "Some relevant keywords found but limited contextual match."
    else:
        text_text = "Low contextual similarity between resume and job description."

    # ── Matched skills highlight ──────────────────────────────
    top_matched = matched_skills[:6]
    top_missing = missing_skills[:6]

    # ── Full explanation paragraph ────────────────────────────
    parts = [tier_explanation]
    if top_matched:
        parts.append(
            f"Matched skills ({len(matched_skills)} total): "
            f"{', '.join(top_matched)}"
            + (f" and {len(matched_skills) - 6} more." if len(matched_skills) > 6 else ".")
        )
    if top_missing:
        parts.append(
            f"Missing skills ({len(missing_skills)} total): "
            f"{', '.join(top_missing)}"
            + (f" and {len(missing_skills) - 6} more." if len(missing_skills) > 6 else ".")
            + " Adding these to your resume (if applicable) would improve ATS ranking."
        )
    if not top_matched and not top_missing:
        parts.append(
            "No skill keywords from the job description were detected in the resume."
        )

    return {
        # Top-level score meta
        "label":             label,
        "icon":              icon,
        "explanation":       tier_explanation,
        "full_explanation":  " ".join(parts),

        # Score breakdown (what the UI needs for "Why this score?")
        "score_breakdown": {
            "final_score":   round(final_score, 1),
            "skill_score":   round(skill_score, 1),
            "text_score":    round(text_score, 1),
            "skill_weight":  int(_SKILL_WEIGHT * 100),
            "text_weight":   int(_TEXT_WEIGHT  * 100),
            "skill_text":    skill_text,
            "text_text":     text_text,
        },

        # Section info
        "sections_found":    sections_found,
        "extraction_note":   extraction_note,
    }


# ═══════════════════════════════════════════════════════════════
# 5. Recommendation Generator
# ═══════════════════════════════════════════════════════════════

def generate_recommendation(
    final_score:    float,
    matched_skills: list,
    missing_skills: list,
) -> str:
    """
    Generate a concise, actionable hiring recommendation string.

    Args:
        final_score:    Weighted ATS score (0-100).
        matched_skills: Skills present in both resume and JD.
        missing_skills: JD skills absent from resume.

    Returns:
        Recommendation string for display.
    """
    if final_score >= 85:
        rec = (
            "Excellent candidate — strongly recommended for interview. "
            "The resume aligns very well with the role requirements."
        )
    elif final_score >= 70:
        rec = (
            "Strong candidate — recommend for shortlisting. "
            "Most key requirements are met with minor gaps."
        )
    elif final_score >= 50:
        rec = (
            "Moderate fit — consider for review. "
            "The candidate shows relevant experience but has notable skill gaps."
        )
    elif final_score >= 30:
        rec = (
            "Weak fit — significant skill gaps present. "
            "Only shortlist if the candidate shows high growth potential."
        )
    else:
        rec = (
            "Poor fit — the resume does not closely match the job requirements. "
            "Consider redirecting to a more suitable role."
        )

    # Append skill details
    if matched_skills:
        top = ", ".join(matched_skills[:4])
        rec += f" Key matched skills: {top}."

    if missing_skills:
        top = ", ".join(missing_skills[:4])
        rec += (
            f" Skills to acquire/highlight: {top}. "
            "Bridging these gaps would significantly improve ATS ranking."
        )

    return rec


# ═══════════════════════════════════════════════════════════════
# 6. MAIN ENTRY POINT — ATS Score
# ═══════════════════════════════════════════════════════════════

def compute_ats_score(raw_resume_text: str, jd_text: str) -> dict:
    """
    Compute a realistic ATS-style match score.

    Pipeline:
        1. Extract relevant resume sections (skills, projects, objective)
        2. Extract skills from both resume and JD
        3. Compute skill match score  (60% weight)
        4. Compute TF-IDF text similarity (40% weight)
        5. Combine into weighted final score
        6. Build explanation breakdown

    Args:
        raw_resume_text: Full text from the parsed resume file.
        jd_text:         Full job description text from the user.

    Returns:
        dict — all scoring data needed by the API response:
            - 'final_score'          (float) 0–100
            - 'skill_score'          (float) 0–100
            - 'text_score'           (float) 0–100
            - 'label'                (str)
            - 'icon'                 (str)
            - 'explanation'          (str)
            - 'full_explanation'     (str)
            - 'score_breakdown'      (dict)
            - 'matched_skills'       (list)
            - 'missing_skills'       (list)
            - 'extra_skills'         (list)
            - 'resume_skills'        (list)
            - 'jd_skills'            (list)
            - 'resume_skill_categories' (dict)
            - 'skill_coverage'       (float)
            - 'top_terms'            (list)
            - 'sections_found'       (list)
            - 'extraction_note'      (str)
    """
    # ── Step 1: Extract relevant resume sections ──────────────
    section_data    = extract_relevant_sections(raw_resume_text)
    relevant_text   = section_data["relevant_text"]
    sections_found  = section_data["sections_found"]
    extraction_note = section_data["extraction_note"]

    # ── Step 2: Extract skills ────────────────────────────────
    resume_skill_data = extract_skills(raw_resume_text)   # use FULL text for skill extraction
    jd_skill_data     = extract_skills(jd_text)

    # ── Step 3: Skill match score (60% weight) ────────────────
    skill_comp = compare_skills(
        resume_skill_data["skills"],
        jd_skill_data["skills"],
    )
    # coverage_pct = matched / total_jd_skills × 100
    skill_score: float = skill_comp["coverage_pct"]

    # Edge case: if JD has no detectable skills, fall back 100% to text
    no_jd_skills = skill_comp["total_required"] == 0

    # ── Step 4: TF-IDF text similarity score (40% weight) ─────
    text_score: float = _compute_tfidf_similarity(relevant_text, jd_text)

    # ── Step 5: Weighted final score ──────────────────────────
    if no_jd_skills:
        # If JD has no extractable skills, use text similarity only
        final_score = round(text_score, 2)
        logger.info(
            "No skills detected in JD — using text similarity only. "
            f"Text score: {text_score}%"
        )
    else:
        final_score = round(
            (_SKILL_WEIGHT * skill_score) + (_TEXT_WEIGHT * text_score),
            2,
        )
    final_score = min(final_score, 100.0)  # safety clamp

    logger.info(
        f"ATS Score — skill: {skill_score:.1f}% (×{_SKILL_WEIGHT}), "
        f"text: {text_score:.1f}% (×{_TEXT_WEIGHT}), "
        f"final: {final_score:.1f}%"
    )

    # ── Step 6: Top matching terms (TF-IDF transparency) ──────
    top_terms = get_top_matching_terms(relevant_text, jd_text)

    # ── Step 7: Build explanation ─────────────────────────────
    explanation_data = _build_score_explanation(
        final_score    = final_score,
        skill_score    = skill_score,
        text_score     = text_score,
        matched_skills = skill_comp["matched"],
        missing_skills = skill_comp["missing"],
        sections_found = sections_found,
        extraction_note= extraction_note,
    )

    return {
        # ── Core scores
        "final_score":   final_score,
        "skill_score":   round(skill_score, 1),
        "text_score":    round(text_score, 1),

        # ── Tier / label / explanation
        "label":             explanation_data["label"],
        "icon":              explanation_data["icon"],
        "explanation":       explanation_data["explanation"],
        "full_explanation":  explanation_data["full_explanation"],
        "score_breakdown":   explanation_data["score_breakdown"],

        # ── Skills
        "resume_skills":           resume_skill_data["skills"],
        "resume_skill_categories": resume_skill_data["categories"],
        "jd_skills":               jd_skill_data["skills"],
        "matched_skills":          skill_comp["matched"],
        "missing_skills":          skill_comp["missing"],
        "extra_skills":            skill_comp["extra"],
        "skill_coverage":          skill_comp["coverage_pct"],

        # ── Text analysis
        "top_terms":        top_terms,
        "sections_found":   sections_found,
        "extraction_note":  extraction_note,
    }
