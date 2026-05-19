"""
helpers/similarity_engine.py
─────────────────────────────
Computes the semantic similarity between a resume and a job description
using TF-IDF Vectorisation + Cosine Similarity (scikit-learn).

Score range: 0.0 – 100.0 (percentage match).

Also provides a human-readable explanation of the score.
"""

import logging
import math
from typing import Optional

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

logger = logging.getLogger(__name__)


# ── Score thresholds and labels ───────────────────────────────
_SCORE_TIERS = [
    (85, "Excellent Match",  "🟢", "Strong alignment — highly recommended for next round."),
    (70, "Good Match",       "🟡", "Solid fit with a few gaps — worth reviewing."),
    (50, "Moderate Match",   "🟠", "Partial alignment — candidate may need upskilling."),
    (30, "Weak Match",       "🔴", "Limited overlap — significant skill gaps present."),
    (0,  "Poor Match",       "⚫", "Very low alignment — role requirements largely unmet."),
]


def compute_similarity(resume_text: str, jd_text: str) -> dict:
    """
    Calculate TF-IDF cosine similarity between resume and job description.

    Args:
        resume_text: Pre-processed or raw resume text.
        jd_text:     Pre-processed or raw job description text.

    Returns:
        dict with:
            - 'score'       (float) : similarity as percentage 0–100
            - 'raw_score'   (float) : raw cosine similarity 0–1
            - 'label'       (str)   : human-readable tier label
            - 'icon'        (str)   : emoji icon for the tier
            - 'explanation' (str)   : short explanation text
    """
    if not resume_text or not resume_text.strip():
        raise ValueError("Resume text is empty — cannot compute similarity.")
    if not jd_text or not jd_text.strip():
        raise ValueError("Job description text is empty — cannot compute similarity.")

    # Build TF-IDF matrix
    # min_df=1 ensures single-document JD terms are still captured
    vectorizer = TfidfVectorizer(
        analyzer="word",
        ngram_range=(1, 2),   # unigrams + bigrams for richer matching
        min_df=1,
        max_features=10_000,
        sublinear_tf=True,    # log normalisation dampens high-freq terms
        stop_words="english",
    )

    try:
        tfidf_matrix = vectorizer.fit_transform([resume_text, jd_text])
    except ValueError as exc:
        logger.error(f"TF-IDF vectorisation failed: {exc}")
        raise RuntimeError(f"Similarity computation failed: {exc}") from exc

    # Cosine similarity between document 0 (resume) and document 1 (JD)
    cos_sim: float = float(cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:2])[0][0])
    score_pct: float = round(cos_sim * 100, 2)

    # Determine tier
    label, icon, explanation = "Poor Match", "⚫", "Very low alignment."
    for threshold, lbl, icn, exp in _SCORE_TIERS:
        if score_pct >= threshold:
            label, icon, explanation = lbl, icn, exp
            break

    logger.info(f"Similarity score: {score_pct}% ({label})")

    return {
        "score":       score_pct,
        "raw_score":   round(cos_sim, 6),
        "label":       label,
        "icon":        icon,
        "explanation": explanation,
    }


def get_top_matching_terms(resume_text: str, jd_text: str, top_n: int = 15) -> list[str]:
    """
    Identify the top TF-IDF terms shared between resume and JD.

    Useful for highlighting *why* a score is what it is.

    Args:
        resume_text: Resume text.
        jd_text:     Job description text.
        top_n:       Number of top terms to return.

    Returns:
        List of top matching term strings.
    """
    if not resume_text or not jd_text:
        return []

    vectorizer = TfidfVectorizer(
        analyzer="word",
        ngram_range=(1, 2),
        min_df=1,
        stop_words="english",
        sublinear_tf=True,
    )

    try:
        matrix = vectorizer.fit_transform([resume_text, jd_text])
    except Exception:
        return []

    feature_names = vectorizer.get_feature_names_out()
    resume_vec = matrix[0].toarray()[0]
    jd_vec     = matrix[1].toarray()[0]

    # Terms with non-zero weight in BOTH documents
    common_indices = np.where((resume_vec > 0) & (jd_vec > 0))[0]

    if len(common_indices) == 0:
        return []

    # Rank by combined TF-IDF weight
    combined_scores = resume_vec[common_indices] + jd_vec[common_indices]
    top_indices     = common_indices[np.argsort(combined_scores)[::-1][:top_n]]

    return [feature_names[i] for i in top_indices]


def generate_recommendation(score: float, matched_skills: list, missing_skills: list) -> str:
    """
    Generate a detailed, actionable recommendation text.

    Args:
        score:          Similarity score (0-100).
        matched_skills: Skills present in both resume and JD.
        missing_skills: Skills required by JD but absent in resume.

    Returns:
        Recommendation string.
    """
    parts = []

    if score >= 85:
        parts.append(
            "This candidate is an excellent fit for the role. "
            "Their resume strongly aligns with the job requirements."
        )
    elif score >= 70:
        parts.append(
            "This candidate is a strong contender. "
            "Their background covers most of the role's key requirements."
        )
    elif score >= 50:
        parts.append(
            "This candidate shows moderate alignment. "
            "They possess relevant foundational skills but have some gaps."
        )
    elif score >= 30:
        parts.append(
            "This candidate has limited alignment with the job requirements. "
            "Significant upskilling may be needed."
        )
    else:
        parts.append(
            "This candidate's profile does not closely match the job requirements. "
            "Consider other candidates or a different role."
        )

    if matched_skills:
        top_matched = ", ".join(matched_skills[:5])
        parts.append(f"Key matching skills include: {top_matched}.")

    if missing_skills:
        top_missing = ", ".join(missing_skills[:5])
        parts.append(
            f"Notable skill gaps: {top_missing}. "
            "Relevant training or certifications could address these."
        )

    return " ".join(parts)
