# ResumeForge ATS — AI-Powered ATS-Friendly Resume Builder

A full-stack, production-ready **AI-Powered ATS-Friendly Resume Builder** designed for students, freshers, and experienced professionals. Built with **React + Vite + Tailwind CSS + Framer Motion + Recharts** on the frontend and **Python FastAPI + MongoDB + PyMuPDF + python-docx + ReportLab** on the backend, with **Google Gemini / Groq** AI integration and a deterministic NLP fallback.

---

## Core Capabilities

- **Authentication & Profile Management**: Registration, JWT login/logout, forgot password & token reset, password change, user profile, and workspace preferences.
- **11-Section Resume Builder**: Personal Information, Professional Summary, Education, Technical Skills, Work Experience, Internships, Projects, Certifications, Achievements, Languages, and Relevant Links — with add, edit, delete, and section reordering.
- **6 Single-Column ATS Templates**: *Modern Professional*, *Classic ATS*, *Minimalist*, *Software Developer*, *Engineering Fresher*, and *Experienced Professional* — switchable in real time without losing data.
- **Ethical AI Content Assistant**: Generates summaries, converts notes to impact bullets, polishes grammar, suggests skills, improves projects/experience, and customizes content for job roles — never fabricating fake qualifications or experience.
- **ATS Score Analyzer**: Evaluates uploaded PDF/DOCX or saved resumes against any job description across keyword matching, skills gap, section completeness, action verbs, contact info, and readability. *(Displays an explicit disclaimer that scores are estimated compatibility metrics, not guaranteed scores from proprietary employer ATS systems.)*
- **Job Description Matcher**: Extracts required skills, preferred qualifications, missing skills, tailored summaries, and job-specific bullets — with one-click **Save Tailored Copy** that leaves the original resume untouched.
- **Document Processing & Exports**: Extracts text from uploaded `.pdf` (PyMuPDF) and `.docx` (`python-docx`) resumes, and exports clean ATS-friendly `.pdf` (ReportLab) and `.docx` (`python-docx`) files, plus print support.
- **Resume History & Versioning**: Tracks saved versions, supports restoring older snapshots, duplicating, renaming, and deleting resumes.

---

## Project Architecture

```text
.
├── backend/
│   ├── app/
│   │   ├── core/            # Env settings & JWT/bcrypt security
│   │   ├── db/              # MongoDB async Motor client & index setup
│   │   ├── routes/          # FastAPI routers (auth, resumes, ats, ai, dashboard)
│   │   ├── schemas/         # Pydantic v2 validation schemas
│   │   ├── services/        # AI engine, ATS analyzer, PDF/DOCX parser & exporter
│   │   └── main.py          # FastAPI application entrypoint
│   ├── tests/               # End-to-end API & export verification tests
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/      # SidebarLayout, ResumePreview
│   │   ├── context/         # AuthContext
│   │   ├── data/            # 6 ATS templates metadata
│   │   ├── pages/           # All 12 pages (Landing, Auth, Dashboard, Builder, etc.)
│   │   ├── services/        # Typed API client
│   │   └── types/           # TypeScript interfaces
│   ├── package.json
│   └── vite.config.ts
├── package.json             # Workspace convenience runner (concurrently)
└── README.md
```

---

## MongoDB Collections

1. `users` — Account credentials (`bcrypt` hashes), profile fields, preferences, and password reset token hashes (`email` unique index).
2. `resumes` — User-owned resume documents (`user_id`, `updated_at` compound index).
3. `resume_versions` — Immutable snapshots created on edits/restores (`resume_id`, `version_number` index).
4. `ats_analyses` — Saved ATS compatibility reports and section-wise scores (`user_id`, `created_at` index).
5. `job_descriptions` — Job matching reports and tailored recommendations (`user_id`, `created_at` index).

---

## Local Setup & Execution

### Prerequisites
- **Python 3.11+** (verified on Python 3.14)
- **Node.js 20+** and **npm**
- **MongoDB** running locally on `mongodb://127.0.0.1:27017` (or a MongoDB Atlas URI)

### 1. Configure Backend
```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
```
Edit `backend/.env` to set `JWT_SECRET` and optionally add `GEMINI_API_KEY` or `GROQ_API_KEY`. (Without an API key, the built-in NLP engine powers all AI & ATS features locally.)

### 2. Configure Frontend
```bash
cd frontend
npm install
```

### 3. Run Both Servers
From the workspace root:
```bash
npm install
npm run dev
```
- **Frontend UI**: `http://localhost:5173`
- **Backend API**: `http://127.0.0.1:8000`
- **Interactive Swagger Docs**: `http://127.0.0.1:8000/docs`

---

## Key API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Service & AI configuration health check |
| `POST` | `/api/auth/register` | Register a new user & issue JWT |
| `POST` | `/api/auth/login` | Authenticate user & issue JWT |
| `POST` | `/api/auth/forgot-password` | Generate time-limited reset token |
| `POST` | `/api/auth/reset-password` | Reset password with token |
| `GET` / `PUT` | `/api/auth/me`, `/api/auth/profile` | Read & update user profile |
| `GET` | `/api/dashboard` | Dashboard KPIs, analytics chart & suggestions |
| `GET` / `POST` | `/api/resumes` | List or create resumes |
| `POST` | `/api/resumes/upload` | Upload PDF/DOCX and parse into editable resume |
| `GET` / `PUT` / `DELETE` | `/api/resumes/{id}` | Read, update (versioned), or delete resume |
| `POST` | `/api/resumes/{id}/duplicate` | Duplicate a resume |
| `PATCH` | `/api/resumes/{id}/rename` | Rename a resume |
| `GET` / `POST` | `/api/resumes/{id}/versions` | List or restore saved versions |
| `GET` | `/api/resumes/{id}/export?format=pdf\|docx` | Download formatted ATS PDF or DOCX |
| `POST` | `/api/ats/analyze-saved` | Run ATS analysis on a saved resume |
| `POST` | `/api/ats/analyze-upload` | Run ATS analysis on an uploaded PDF/DOCX |
| `POST` | `/api/ai/generate` | Generate/polish summaries, bullets, skills, grammar |
| `POST` | `/api/ai/job-match` | Match resume against JD & recommend improvements |
| `POST` | `/api/ai/save-tailored` | Save a tailored copy without altering original |

---

## Deployment Guide (Vercel + Render/Railway + MongoDB Atlas)

### Step 1: Create a MongoDB Atlas Database
1. Create a free cluster on [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. Under **Database Access**, create a database user and password.
3. Under **Network Access**, allow access (`0.0.0.0/0` for Render/Railway dynamic IPs).
4. Copy the connection string (`mongodb+srv://<user>:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority`).

### Step 2: Push Code to GitHub
```bash
git init
git add .
git commit -m "Initial ResumeForge ATS release"
# Create a GitHub repo and push:
git remote add origin https://github.com/<your-username>/<your-repo>.git
git branch -M main
git push -u origin main
```

### Step 3: Deploy FastAPI Backend on Render or Railway
- **Option A — Render (Blueprint included via `render.yaml`)**:
  1. In Render Dashboard, click **New -> Blueprint** (or **New -> Web Service** with Root Directory `backend`, Runtime `Docker`).
  2. Set Environment Variables:
     - `MONGODB_URI`: Your MongoDB Atlas URI
     - `MONGODB_DB`: `ats_resume_builder`
     - `JWT_SECRET`: Strong random string (auto-generated in `render.yaml`)
     - `CORS_ORIGINS`: Your Vercel production domain (e.g. `https://your-app.vercel.app`)
     - `CORS_ORIGIN_REGEX`: `https://.*\.vercel\.app`
     - `GEMINI_API_KEY` or `GROQ_API_KEY` (optional; falls back to built-in NLP engine if omitted)
  3. Confirm `GET /api/health` returns `{"ok": true}`.

- **Option B — Railway (`backend/railway.json` + `backend/Dockerfile`)**:
  1. Create a New Project from your GitHub repo and set Root Directory to `backend`.
  2. Add the same environment variables (`MONGODB_URI`, `MONGODB_DB`, `JWT_SECRET`, `CORS_ORIGINS`, `CORS_ORIGIN_REGEX`, and optional `GEMINI_API_KEY`/`GROQ_API_KEY`).

### Step 4: Deploy React Frontend on Vercel
1. In Vercel Dashboard, click **Add New -> Project** and import your GitHub repository.
2. Set **Root Directory** to `frontend` (`frontend/vercel.json` handles Vite build & SPA routing automatically).
3. Add Environment Variable:
   - `VITE_API_BASE_URL`: `https://<your-deployed-backend-url>` (no trailing slash).
4. Deploy and copy your Vercel URL back into `CORS_ORIGINS` on Render/Railway.
