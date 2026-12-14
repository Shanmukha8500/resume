from datetime import datetime, timezone
from typing import Any
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status
from app.core.security import get_current_user
from app.db.database import get_db
from app.schemas.ats import AIGenerateRequest, JobMatchRequest, SaveTailoredResumeRequest
from app.schemas.resume import ResumeData
from app.services.ai_service import generate_ai_content, match_resume_with_job_description
from app.services.ats_engine import analyze_resume_ats
from app.services.document_parser import resume_data_to_plain_text

router = APIRouter(prefix="/api/ai", tags=["AI Assistant & Job Matching"])


@router.post("/generate")
async def ai_generate(
    payload: AIGenerateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    result = await generate_ai_content(
        action=payload.action,
        input_text=payload.input_text,
        target_role=payload.target_role,
        job_description=payload.job_description,
        tone=payload.tone,
        context=payload.context,
    )
    return result


@router.post("/job-match")
async def job_match(
    payload: JobMatchRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    db = get_db()
    resume_text = payload.resume_text.strip()
    source_resume_title = "Pasted Resume"
    source_resume_oid = None

    if payload.resume_id:
        if not ObjectId.is_valid(payload.resume_id):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resume not found.")
        resume_doc = await db["resumes"].find_one(
            {"_id": ObjectId(payload.resume_id), "user_id": current_user["_id"]}
        )
        if not resume_doc:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resume not found.")
        source_resume_oid = resume_doc["_id"]
        source_resume_title = resume_doc.get("title", "Saved Resume")
        resume_text = resume_data_to_plain_text(ResumeData(**resume_doc.get("data", {})))
        if len(resume_text.strip()) < 20 and resume_doc.get("extracted_raw_text"):
            resume_text = resume_doc["extracted_raw_text"]

    if len(resume_text.strip()) < 20:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please select a saved resume with content or paste resume text.",
        )

    match_result = await match_resume_with_job_description(
        resume_text=resume_text,
        job_description=payload.job_description,
        job_title=payload.job_title,
    )
    ats_preview = analyze_resume_ats(resume_text, payload.job_description, payload.job_title)

    now = datetime.now(timezone.utc).isoformat()
    jd_doc = {
        "user_id": current_user["_id"],
        "resume_id": source_resume_oid,
        "resume_title": source_resume_title,
        "job_title": payload.job_title.strip(),
        "company_name": payload.company_name.strip(),
        "job_description": payload.job_description[:25000],
        "match_result": match_result,
        "estimated_ats_score": ats_preview["overall_score"],
        "created_at": now,
    }
    ins = await db["job_descriptions"].insert_one(jd_doc)

    return {
        "id": str(ins.inserted_id),
        "estimated_ats_score": ats_preview["overall_score"],
        "disclaimer": ats_preview["disclaimer"],
        "match": match_result,
    }


@router.get("/job-matches")
async def list_job_matches(current_user: dict[str, Any] = Depends(get_current_user)):
    db = get_db()
    cursor = db["job_descriptions"].find({"user_id": current_user["_id"]}).sort("created_at", -1)
    docs = await cursor.to_list(length=30)
    return {
        "job_matches": [
            {
                "id": str(d["_id"]),
                "job_title": d.get("job_title", "Target Role"),
                "company_name": d.get("company_name", ""),
                "resume_title": d.get("resume_title", ""),
                "estimated_ats_score": d.get("estimated_ats_score", 0),
                "match": d.get("match_result", {}),
                "created_at": d.get("created_at"),
            }
            for d in docs
        ]
    }


@router.post("/save-tailored", status_code=status.HTTP_201_CREATED)
async def save_tailored_copy(
    payload: SaveTailoredResumeRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    if not ObjectId.is_valid(payload.source_resume_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Source resume not found.")

    db = get_db()
    src = await db["resumes"].find_one(
        {"_id": ObjectId(payload.source_resume_id), "user_id": current_user["_id"]}
    )
    if not src:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Source resume not found.")

    tailored_data = ResumeData(**src.get("data", {}))
    if payload.tailored_summary.strip():
        tailored_data.summary = payload.tailored_summary.strip()
    if payload.job_title.strip():
        tailored_data.personal_info.target_role = payload.job_title.strip()
    if payload.added_skills:
        existing = set(s.lower() for s in tailored_data.skills.tools)
        for sk in payload.added_skills:
            if sk.strip() and sk.lower() not in existing:
                tailored_data.skills.tools.append(sk.strip())
                existing.add(sk.lower())
    if payload.suggested_bullets:
        if tailored_data.experience:
            tailored_data.experience[0].bullets = payload.suggested_bullets[:6]
        elif tailored_data.projects:
            tailored_data.projects[0].bullets = payload.suggested_bullets[:6]

    now = datetime.now(timezone.utc).isoformat()
    data_dict = tailored_data.model_dump()
    new_doc = {
        "user_id": current_user["_id"],
        "title": payload.new_title.strip()[:140],
        "template_id": src.get("template_id", "modern-professional"),
        "data": data_dict,
        "tailored_from_id": src["_id"],
        "latest_ats_score": None,
        "version_count": 1,
        "created_at": now,
        "updated_at": now,
    }
    res = await db["resumes"].insert_one(new_doc)
    await db["resume_versions"].insert_one(
        {
            "resume_id": res.inserted_id,
            "user_id": current_user["_id"],
            "version_number": 1,
            "title": new_doc["title"],
            "template_id": new_doc["template_id"],
            "data": data_dict,
            "change_note": f"Tailored copy from {src.get('title', 'Resume')}",
            "created_at": now,
        }
    )

    return {
        "resume": {
            "id": str(res.inserted_id),
            "title": new_doc["title"],
            "template_id": new_doc["template_id"],
            "data": data_dict,
            "version_count": 1,
            "created_at": now,
            "updated_at": now,
        }
    }
