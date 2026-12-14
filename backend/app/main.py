from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.db.database import close_mongo, connect_to_mongo
from app.routes import ai, ats, auth, dashboard, resumes


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await connect_to_mongo()
    yield
    await close_mongo()


app = FastAPI(
    title="ResumeForge ATS — AI-Powered ATS-Friendly Resume Builder API",
    version="1.0.0",
    description="FastAPI + MongoDB backend with JWT auth, AI resume optimization, ATS score analysis, job matching, and PDF/DOCX export.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_origin_regex=settings.CORS_ORIGIN_REGEX,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(resumes.router)
app.include_router(ats.router)
app.include_router(ai.router)
app.include_router(dashboard.router)


@app.get("/", tags=["Health"])
async def root():
    return {
        "service": "ResumeForge ATS API",
        "docs": "/docs",
        "health": "/api/health",
    }


@app.get("/api/health", tags=["Health"])
async def health():
    return {
        "ok": True,
        "service": "ats-resume-builder",
        "ai_configured": bool(settings.GEMINI_API_KEY or settings.GROQ_API_KEY),
    }
