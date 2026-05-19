"""
helpers/text_preprocessor.py
─────────────────────────────
Cleans and normalises raw text extracted from resumes
so it is ready for NLP analysis and TF-IDF vectorisation.

Pipeline:
  1. Lowercase
  2. Remove URLs, emails, phone numbers
  3. Remove special characters (keep alphanumerics + spaces + '+#.')
  4. Remove extra whitespace
  5. NLTK stopword removal (English)
  6. Simple stemming via PorterStemmer (optional)
"""

import re
import string
import logging

logger = logging.getLogger(__name__)

# ── NLTK downloads (run once) ─────────────────────────────────
import nltk

def _ensure_nltk_data():
    """Download required NLTK corpora if not already present."""
    corpora = [
        ("corpora/stopwords", "stopwords"),
        ("tokenizers/punkt",  "punkt"),
        ("tokenizers/punkt_tab", "punkt_tab"),
    ]
    for path, pkg in corpora:
        try:
            nltk.data.find(path)
        except (LookupError, OSError):
            try:
                nltk.download(pkg, quiet=True)
            except Exception as e:
                logger.warning(f"Could not download NLTK package '{pkg}': {e}")

_ensure_nltk_data()

from nltk.corpus import stopwords
from nltk.tokenize import word_tokenize
from nltk.stem import PorterStemmer

try:
    _STOP_WORDS = set(stopwords.words("english"))
except Exception:
    # fallback minimal stopword list
    _STOP_WORDS = {
        "i", "me", "my", "we", "our", "you", "he", "she", "they",
        "it", "the", "a", "an", "and", "or", "but", "in", "on", "at",
        "to", "for", "of", "with", "is", "was", "are", "were", "be",
        "been", "being", "have", "has", "had", "do", "does", "did",
        "will", "would", "could", "should", "may", "might", "shall",
        "this", "that", "these", "those", "from", "by", "as", "so",
    }

_STEMMER = PorterStemmer()

# ── Regex patterns ────────────────────────────────────────────
_URL_PATTERN     = re.compile(r"http\S+|www\.\S+", re.IGNORECASE)
_EMAIL_PATTERN   = re.compile(r"\S+@\S+\.\S+")
_PHONE_PATTERN   = re.compile(r"(\+?\d[\d\s\-().]{7,}\d)")
_SPECIAL_PATTERN = re.compile(r"[^a-z0-9\s\+\#\.]")
_WHITESPACE      = re.compile(r"\s+")


def clean_text(text: str) -> str:
    """
    Remove noise from raw text (URLs, emails, phones, special chars).

    Args:
        text: Raw extracted text.

    Returns:
        Cleaned lowercase text string.
    """
    if not text:
        return ""

    text = text.lower()
    text = _URL_PATTERN.sub(" ", text)
    text = _EMAIL_PATTERN.sub(" ", text)
    text = _PHONE_PATTERN.sub(" ", text)
    text = _SPECIAL_PATTERN.sub(" ", text)
    text = _WHITESPACE.sub(" ", text).strip()
    return text


def tokenize_and_filter(text: str, remove_stopwords: bool = True) -> list[str]:
    """
    Tokenize text and optionally remove stopwords.

    Args:
        text:              Cleaned text string.
        remove_stopwords:  Whether to strip NLTK English stopwords.

    Returns:
        List of tokens (lowercase strings, min length 2).
    """
    try:
        tokens = word_tokenize(text)
    except Exception:
        # Fallback to simple split if NLTK tokenizer fails
        tokens = text.split()

    tokens = [t for t in tokens if len(t) >= 2]

    if remove_stopwords:
        tokens = [t for t in tokens if t not in _STOP_WORDS]

    return tokens


def stem_tokens(tokens: list[str]) -> list[str]:
    """Apply Porter stemming to a list of tokens."""
    return [_STEMMER.stem(t) for t in tokens]


def preprocess(text: str, stem: bool = False) -> str:
    """
    Full preprocessing pipeline — clean → tokenize → (optionally stem) → rejoin.

    Args:
        text: Raw text.
        stem: If True, apply stemming.

    Returns:
        Processed text as a single whitespace-joined string.
    """
    cleaned   = clean_text(text)
    tokens    = tokenize_and_filter(cleaned, remove_stopwords=True)

    if stem:
        tokens = stem_tokens(tokens)

    result = " ".join(tokens)
    logger.debug(f"Preprocessed: {len(text)} → {len(result)} chars")
    return result
