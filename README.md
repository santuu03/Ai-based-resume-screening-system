# AI-Based Resume Screening System

> A full-stack, production-ready web application that uses **Artificial Intelligence** and **Natural Language Processing** to screen resumes against job descriptions, extract skills, and rank candidates by match score.

---

## 📋 Table of Contents

1. [Project Overview](#project-overview)
2. [How It Works](#how-it-works)
3. [Tech Stack](#tech-stack)
4. [Project Structure](#project-structure)
5. [How to Run Locally](#how-to-run-locally)
6. [API Reference](#api-reference)
7. [How to Deploy](#how-to-deploy)

---

## 📌 Project Overview

The **AI Resume Screening System** automates the resume shortlisting process by:

- **Parsing** PDF and DOCX resume files
- **Extracting** 200+ technical and soft skills using NLP pattern matching
- **Scoring** resume-to-JD compatibility using TF-IDF Vectorisation + Cosine Similarity
- **Ranking** all candidates in a live dashboard
- **Identifying** skill gaps and generating AI recommendations

---

## 🧠 How It Works

```
Resume File (PDF/DOCX)
        │
        ▼
[ Resume Parser ]  ←─── PyMuPDF / python-docx
        │
        ▼
[ Text Preprocessor ]  ←─── NLTK (lowercase, stopwords, tokenize)
        │
        ▼
[ Skill Extractor ]  ←─── 200+ skills regex matching
        │
        ▼
[ TF-IDF Vectoriser ]  ←─── scikit-learn (ngrams 1-2)
        │
        ▼
[ Cosine Similarity ]  ←─── 0–100% match score
        │
        ▼
[ Database ]  ←─── MongoDB (or SQLite fallback)
        │
        ▼
[ React Dashboard ]  ←─── Score, Skills, Gaps, Rankings
```

### Similarity Score Tiers

| Score | Label | Meaning |
|-------|-------|---------|
| 85%–100% | 🟢 Excellent Match | Strongly recommended |
| 70%–84%  | 🟡 Good Match | Worth reviewing |
| 50%–69%  | 🟠 Moderate Match | Some gaps present |
| 30%–49%  | 🔴 Weak Match | Significant gaps |
| 0%–29%   | ⚫ Poor Match | Not a good fit |

---

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite, Tailwind CSS 3 |
| Backend | Python 3.10+, Flask 3, Flask-CORS |
| AI/NLP | scikit-learn (TF-IDF), NLTK, regex |
| Parsing | PyMuPDF (PDF), python-docx (DOCX) |
| Database | MongoDB (primary), SQLite (fallback) |
| Deployment | Gunicorn, Vercel/Render-ready |

---

## 📁 Project Structure

```
Ai based resume screenig system/
├── backend/
│   ├── app.py                    # Flask entry point + all routes
│   ├── config.py                 # Environment config
│   ├── requirements.txt          # Python dependencies
│   ├── .env.example              # Environment variables template
│   ├── helpers/
│   │   ├── resume_parser.py      # PDF + DOCX text extraction
│   │   ├── text_preprocessor.py  # NLP cleaning pipeline
│   │   ├── skill_extractor.py    # 200+ skills extraction
│   │   ├── similarity_engine.py  # TF-IDF + Cosine Similarity
│   │   └── db_manager.py         # MongoDB/SQLite abstraction
│   └── data/
│       └── skills_database.json  # Curated 200+ skills list
│
└── frontend/
    ├── src/
    │   ├── App.jsx               # Root router
    │   ├── main.jsx              # React entry point
    │   ├── index.css             # Global styles + design system
    │   ├── components/
    │   │   ├── Navbar.jsx
    │   │   ├── UploadForm.jsx    # Drag-and-drop upload
    │   │   ├── ResultCard.jsx    # Full analysis display
    │   │   ├── ScoreGauge.jsx    # Animated circular score
    │   │   ├── SkillBadge.jsx    # Skill pill badges
    │   │   ├── CandidateRanking.jsx  # Rankings table
    │   │   └── LoadingOverlay.jsx
    │   ├── pages/
    │   │   ├── HomePage.jsx
    │   │   ├── UploadPage.jsx
    │   │   └── ResultsPage.jsx
    │   └── services/
    │       └── api.js            # Axios API client
    └── tailwind.config.js
```

---

## 🚀 How to Run Locally

### Prerequisites
- **Python 3.10+**
- **Node.js 18+** and **npm**
- **MongoDB** (optional — SQLite used automatically if unavailable)

---

### 1. Clone / navigate to the project

```bash
cd "d:\Mini Project\Ai based resume screenig system"
```

### 2. Backend Setup

```bash
cd backend

# Create a virtual environment
python -m venv venv

# Activate it
# Windows PowerShell:
.\venv\Scripts\Activate.ps1
# macOS/Linux:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Copy environment config
copy .env.example .env
# (Edit .env if you want to use MongoDB)

# Run NLTK downloads (first time only)
python -c "import nltk; nltk.download('stopwords'); nltk.download('punkt'); nltk.download('punkt_tab')"

# Start the Flask server
python app.py
```

The backend will start at: **http://localhost:5000**

### 3. Frontend Setup

Open a **new terminal**:

```bash
cd "d:\Mini Project\Ai based resume screenig system\frontend"

# Install dependencies (already done)
npm install

# Start dev server
npm run dev
```

The frontend will start at: **http://localhost:5173**

### 4. Open the app

Go to **http://localhost:5173** in your browser.

---

## 🔌 API Reference

All endpoints are prefixed with `/api`.

### `GET /api/health`
Health check.
```json
{ "success": true, "data": { "status": "healthy" } }
```

### `POST /api/upload`
Upload a resume file.
- **Body**: `multipart/form-data`
  - `file`: PDF or DOCX file (max 16 MB)
  - `candidate_name`: string (optional)
- **Returns**: `{ resume_id, file_name, format, char_count, text_preview }`

### `POST /api/analyze`
Run AI analysis.
- **Body** (JSON):
  ```json
  {
    "resume_id": "uuid-from-upload",
    "job_description": "Full job description text...",
    "job_title": "Senior Python Developer"
  }
  ```
- **Returns**: Full analysis with score, skills, recommendation.

### `GET /api/results`
Get all candidates ranked by score.
- **Returns**: `{ candidates: [...], total: N }`

### `GET /api/results/<analysis_id>`
Get full detail for one analysis.

---

## 🌐 How to Deploy

### Option 1: Render (Free) — Backend

1. Create a free account at [render.com](https://render.com)
2. Create a **New Web Service**
3. Connect your GitHub repo
4. Set:
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `gunicorn -w 4 -b 0.0.0.0:$PORT app:app`
   - **Root Directory**: `backend`
5. Add environment variables from `.env.example`

### Option 2: Vercel — Frontend

1. Install Vercel CLI: `npm i -g vercel`
2. From the `frontend/` directory: `vercel`
3. Set env var `VITE_API_URL` to your Render backend URL

### Option 3: Railway (Full Stack)

Railway supports both Python and Node.js services in one project.

---

## 📝 License

MIT — free for personal and commercial use.
