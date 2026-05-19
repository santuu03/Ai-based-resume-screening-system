"""
helpers/resume_parser.py
────────────────────────
Extracts raw text from uploaded resume files.

Supported formats:
  - PDF  → via PyMuPDF (fitz)
  - DOCX → via python-docx

Returns a plain-text string for downstream NLP processing.
"""

import os
import logging
from typing import Optional

logger = logging.getLogger(__name__)


def extract_text_from_pdf(file_path: str) -> str:
    """
    Extract text from a PDF file using PyMuPDF.

    Args:
        file_path: Absolute path to the PDF file.

    Returns:
        Extracted plain text string.

    Raises:
        RuntimeError: If the file cannot be opened or parsed.
    """
    try:
        import fitz  # PyMuPDF

        text_parts = []
        with fitz.open(file_path) as doc:
            for page_num, page in enumerate(doc, start=1):
                page_text = page.get_text("text")
                if page_text.strip():
                    text_parts.append(page_text)
                    logger.debug(f"Page {page_num}: extracted {len(page_text)} chars")

        full_text = "\n".join(text_parts)
        logger.info(f"PDF parsed: {len(full_text)} total characters from {file_path}")
        return full_text

    except ImportError:
        raise RuntimeError(
            "PyMuPDF is not installed. Run: pip install pymupdf"
        )
    except Exception as exc:
        logger.error(f"Failed to parse PDF '{file_path}': {exc}")
        raise RuntimeError(f"PDF parsing failed: {exc}") from exc


def extract_text_from_docx(file_path: str) -> str:
    """
    Extract text from a DOCX file using python-docx.

    Includes text from paragraphs and all table cells.

    Args:
        file_path: Absolute path to the DOCX file.

    Returns:
        Extracted plain text string.

    Raises:
        RuntimeError: If the file cannot be opened or parsed.
    """
    try:
        from docx import Document

        doc = Document(file_path)
        text_parts = []

        # Extract paragraphs
        for para in doc.paragraphs:
            if para.text.strip():
                text_parts.append(para.text)

        # Extract text from tables
        for table in doc.tables:
            for row in table.rows:
                for cell in row.cells:
                    if cell.text.strip():
                        text_parts.append(cell.text)

        full_text = "\n".join(text_parts)
        logger.info(f"DOCX parsed: {len(full_text)} total characters from {file_path}")
        return full_text

    except ImportError:
        raise RuntimeError(
            "python-docx is not installed. Run: pip install python-docx"
        )
    except Exception as exc:
        logger.error(f"Failed to parse DOCX '{file_path}': {exc}")
        raise RuntimeError(f"DOCX parsing failed: {exc}") from exc


def parse_resume(file_path: str) -> dict:
    """
    High-level entry point: auto-detect format and extract text.

    Args:
        file_path: Absolute path to the resume file.

    Returns:
        dict with keys:
            - 'text'      (str)  : extracted plain text
            - 'format'    (str)  : 'pdf' or 'docx'
            - 'file_name' (str)  : basename of the file
            - 'char_count'(int)  : number of characters extracted
    """
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"Resume file not found: {file_path}")

    _, ext = os.path.splitext(file_path)
    ext = ext.lower().lstrip(".")

    if ext == "pdf":
        text = extract_text_from_pdf(file_path)
        fmt = "pdf"
    elif ext == "docx":
        text = extract_text_from_docx(file_path)
        fmt = "docx"
    else:
        raise ValueError(
            f"Unsupported file format: '.{ext}'. Only PDF and DOCX are supported."
        )

    if not text.strip():
        raise ValueError(
            "No readable text could be extracted from the resume. "
            "The file may be image-based or password-protected."
        )

    return {
        "text": text,
        "format": fmt,
        "file_name": os.path.basename(file_path),
        "char_count": len(text),
    }
