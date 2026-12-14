from datetime import datetime, timezone
from typing import Any
from bson import ObjectId
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from app.core.config import settings
from app.core.security import get_current_user
from app.db.database import get_db
from app.schemas.ats import ATSAnalyzeSavedRequest
from app.schemas.resume import ResumeData
from app.services.ats_engine import analyze_resume_ats
from app.services.document_parser import extract_text_from_upload, resume_data_to_plain_text

router = APIRouter(prefix="/api/ats", tags=["ATS Score Analyzer"])


def _serialize_analysis(doc: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(doc["_id"]),
        "user_id": str(doc["user_id"]),
        "resume_id": str(doc["resume_id"]) if doc.get("resume_id") else None,
        "resume_title": doc.get("resume_title", "Uploaded Resume"),
        "job_title": doc.get("job_title", ""),
        "job_description_preview": doc.get("job_description", "")[:220],
        "overall_score": doc.get("overall_score", 0),
        "result": doc.get("result", {}),
        "created_at": doc.get("created_at"),
    }


@router.post("/analyze-upload")
async def analyze_uploaded_resume(
    file: UploadFile = File(...),
    job_description: str = Form(..., min_length=20),
    job_title: str = Form(default=""),
    current_user: dict[str, Any] = Depends(get_current_user),
):
    file_bytes = await file.read()
    extracted_text, fmt = extract_text_from_upload(file_bytes, file.filename or "resume.pdf", settings.MAX_UPLOAD_MB)
    analysis = analyze_resume_ats(extracted_text, job_description, job_title)

    now = datetime.now(timezone.utc).isoformat()
    db = get_db()
    doc = {
        "user_id": current_user["_id"],
        "resume_id": None,
        "resume_title": file.filename or f"Uploaded ({fmt.upper()})",
        "job_title": job_title.strip(),
        "job_description": job_description[:25000],
        "overall_score": analysis["overall_score"],
        "result": analysis,
        "created_at": now,
    }
    res = await db["ats_analyses"].insert_one(doc)
    doc["_id"] = res.inserted_id
    return {"analysis": _serialize_analysis(doc), "extracted_text": extracted_text[:4000]}


@router.post("/analyze-saved")
async def analyze_saved_resume(
    payload: ATSAnalyzeSavedRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    if not ObjectId.is_valid(payload.resume_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resume not found.")
    db = get_db()
    resume_doc = await db["resumes"].find_one(
        {"_id": ObjectId(payload.resume_id), "user_id": current_user["_id"]}
    )
    if not resume_doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resume not found.")

    resume_data = ResumeData(**resume_doc.get("data", {}))
    resume_text = resume_data_to_plain_text(resume_data)
    if len(resume_text.strip()) < 20 and resume_doc.get("extracted_raw_text"):
        resume_text = resume_doc["extracted_raw_text"]

    analysis = analyze_resume_ats(resume_text, payload.job_description, payload.job_title)
    now = datetime.now(timezone.utc).isoformat()

    await db["resumes"].update_one(
        {"_id": resume_doc["_id"]},
        {"$set": {"latest_ats_score": analysis["overall_score"], "updated_at": now}},
    )

    doc = {
        "user_id": current_user["_id"],
        "resume_id": resume_doc["_id"],
        "resume_title": resume_doc.get("title", "Saved Resume"),
        "job_title": payload.job_title.strip(),
        "job_description": payload.job_description[:25000],
        "overall_score": analysis["overall_score"],
        "result": analysis,
        "created_at": now,
    }
    res = await db["ats_analyses"].insert_one(doc)
    doc["_id"] = res.inserted_id
    return {"analysis": _serialize_analysis(doc)}


@router.get("/history")
async def get_ats_history(current_user: dict[str, Any] = Depends(get_current_user)):
    db = get_db()
    cursor = db["ats_analyses"].find({"user_id": current_user["_id"]}).sort("created_at", -1)
    docs = await cursor.to_list(length=50)
    return {"analyses": [_serialize_analysis(d) for d in docs]}
