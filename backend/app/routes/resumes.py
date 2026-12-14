from datetime import datetime, timezone
import re
from typing import Any
from bson import ObjectId
from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile, status
from app.core.config import settings
from app.core.security import get_current_user
from app.db.database import get_db
from app.schemas.resume import (
    ResumeCreateRequest,
    ResumeData,
    ResumeRenameRequest,
    ResumeUpdateRequest,
    VALID_TEMPLATES,
)
from app.services.document_parser import extract_text_from_upload, parse_resume_text_to_data
from app.services.exporter import generate_docx_bytes, generate_pdf_bytes

router = APIRouter(prefix="/api/resumes", tags=["Resumes & Export"])


def _serialize_resume(doc: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(doc["_id"]),
        "user_id": str(doc["user_id"]),
        "title": doc.get("title", "Untitled Resume"),
        "template_id": doc.get("template_id", "modern-professional"),
        "data": doc.get("data", ResumeData().model_dump()),
        "latest_ats_score": doc.get("latest_ats_score"),
        "version_count": doc.get("version_count", 1),
        "created_at": doc.get("created_at"),
        "updated_at": doc.get("updated_at"),
    }


async def _get_owned_resume(resume_id: str, user_id: ObjectId) -> dict[str, Any]:
    if not ObjectId.is_valid(resume_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resume not found.")
    db = get_db()
    doc = await db["resumes"].find_one({"_id": ObjectId(resume_id), "user_id": user_id})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resume not found.")
    return doc


async def _save_version_snapshot(
    resume_id: ObjectId,
    user_id: ObjectId,
    version_number: int,
    title: str,
    template_id: str,
    data_dict: dict[str, Any],
    change_note: str,
) -> None:
    db = get_db()
    await db["resume_versions"].insert_one(
        {
            "resume_id": resume_id,
            "user_id": user_id,
            "version_number": version_number,
            "title": title,
            "template_id": template_id,
            "data": data_dict,
            "change_note": change_note,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
    )


@router.get("")
async def list_resumes(current_user: dict[str, Any] = Depends(get_current_user)):
    db = get_db()
    cursor = db["resumes"].find({"user_id": current_user["_id"]}).sort("updated_at", -1)
    docs = await cursor.to_list(length=100)
    return {"resumes": [_serialize_resume(d) for d in docs]}


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_resume(
    payload: ResumeCreateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    template_id = payload.template_id if payload.template_id in VALID_TEMPLATES else "modern-professional"
    now = datetime.now(timezone.utc).isoformat()
    data_dict = payload.data.model_dump()

    # Pre-fill contact name/email from user account if blank
    if not data_dict["personal_info"].get("full_name"):
        data_dict["personal_info"]["full_name"] = current_user.get("full_name", "")
    if not data_dict["personal_info"].get("email"):
        data_dict["personal_info"]["email"] = current_user.get("email", "")

    doc = {
        "user_id": current_user["_id"],
        "title": payload.title.strip(),
        "template_id": template_id,
        "data": data_dict,
        "latest_ats_score": None,
        "version_count": 1,
        "created_at": now,
        "updated_at": now,
    }
    db = get_db()
    res = await db["resumes"].insert_one(doc)
    doc["_id"] = res.inserted_id
    await _save_version_snapshot(
        res.inserted_id,
        current_user["_id"],
        1,
        doc["title"],
        template_id,
        data_dict,
        payload.change_note,
    )
    return {"resume": _serialize_resume(doc)}


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_existing_resume(
    file: UploadFile = File(...),
    title: str = Form(default=""),
    current_user: dict[str, Any] = Depends(get_current_user),
):
    file_bytes = await file.read()
    extracted_text, fmt = extract_text_from_upload(file_bytes, file.filename or "resume.pdf", settings.MAX_UPLOAD_MB)
    parsed_data = parse_resume_text_to_data(extracted_text)

    if not parsed_data.personal_info.full_name:
        parsed_data.personal_info.full_name = current_user.get("full_name", "")
    if not parsed_data.personal_info.email:
        parsed_data.personal_info.email = current_user.get("email", "")

    clean_title = title.strip() or re.sub(r"\.(pdf|docx)$", "", file.filename or "Imported Resume", flags=re.I)
    now = datetime.now(timezone.utc).isoformat()
    data_dict = parsed_data.model_dump()

    doc = {
        "user_id": current_user["_id"],
        "title": clean_title[:140],
        "template_id": "modern-professional",
        "data": data_dict,
        "extracted_raw_text": extracted_text[:25000],
        "source_format": fmt,
        "latest_ats_score": None,
        "version_count": 1,
        "created_at": now,
        "updated_at": now,
    }
    db = get_db()
    res = await db["resumes"].insert_one(doc)
    doc["_id"] = res.inserted_id
    await _save_version_snapshot(
        res.inserted_id,
        current_user["_id"],
        1,
        doc["title"],
        "modern-professional",
        data_dict,
        f"Imported from {fmt.upper()}",
    )
    return {"resume": _serialize_resume(doc), "extracted_text": extracted_text}


@router.get("/{resume_id}")
async def get_resume(resume_id: str, current_user: dict[str, Any] = Depends(get_current_user)):
    doc = await _get_owned_resume(resume_id, current_user["_id"])
    return {"resume": _serialize_resume(doc)}


@router.put("/{resume_id}")
async def update_resume(
    resume_id: str,
    payload: ResumeUpdateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    doc = await _get_owned_resume(resume_id, current_user["_id"])
    updates: dict[str, Any] = {"updated_at": datetime.now(timezone.utc).isoformat()}

    new_title = payload.title.strip() if payload.title is not None else doc["title"]
    new_template = (
        payload.template_id
        if payload.template_id and payload.template_id in VALID_TEMPLATES
        else doc.get("template_id", "modern-professional")
    )
    new_data = payload.data.model_dump() if payload.data is not None else doc["data"]

    updates["title"] = new_title
    updates["template_id"] = new_template
    updates["data"] = new_data

    new_version = doc.get("version_count", 1) + (1 if payload.save_version else 0)
    if payload.save_version:
        updates["version_count"] = new_version

    db = get_db()
    await db["resumes"].update_one({"_id": doc["_id"]}, {"$set": updates})
    if payload.save_version:
        await _save_version_snapshot(
            doc["_id"],
            current_user["_id"],
            new_version,
            new_title,
            new_template,
            new_data,
            payload.change_note,
        )

    updated = await db["resumes"].find_one({"_id": doc["_id"]})
    return {"resume": _serialize_resume(updated)}


@router.patch("/{resume_id}/rename")
async def rename_resume(
    resume_id: str,
    payload: ResumeRenameRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    doc = await _get_owned_resume(resume_id, current_user["_id"])
    db = get_db()
    await db["resumes"].update_one(
        {"_id": doc["_id"]},
        {"$set": {"title": payload.title.strip(), "updated_at": datetime.now(timezone.utc).isoformat()}},
    )
    updated = await db["resumes"].find_one({"_id": doc["_id"]})
    return {"resume": _serialize_resume(updated)}


@router.post("/{resume_id}/duplicate", status_code=status.HTTP_201_CREATED)
async def duplicate_resume(resume_id: str, current_user: dict[str, Any] = Depends(get_current_user)):
    doc = await _get_owned_resume(resume_id, current_user["_id"])
    now = datetime.now(timezone.utc).isoformat()
    copy_doc = {
        "user_id": current_user["_id"],
        "title": f"{doc['title']} (Copy)"[:140],
        "template_id": doc.get("template_id", "modern-professional"),
        "data": doc.get("data", ResumeData().model_dump()),
        "latest_ats_score": doc.get("latest_ats_score"),
        "version_count": 1,
        "created_at": now,
        "updated_at": now,
    }
    db = get_db()
    res = await db["resumes"].insert_one(copy_doc)
    copy_doc["_id"] = res.inserted_id
    await _save_version_snapshot(
        res.inserted_id,
        current_user["_id"],
        1,
        copy_doc["title"],
        copy_doc["template_id"],
        copy_doc["data"],
        f"Duplicated from {doc['title']}",
    )
    return {"resume": _serialize_resume(copy_doc)}


@router.delete("/{resume_id}")
async def delete_resume(resume_id: str, current_user: dict[str, Any] = Depends(get_current_user)):
    doc = await _get_owned_resume(resume_id, current_user["_id"])
    db = get_db()
    await db["resumes"].delete_one({"_id": doc["_id"]})
    await db["resume_versions"].delete_many({"resume_id": doc["_id"], "user_id": current_user["_id"]})
    return {"deleted": True}


@router.get("/{resume_id}/versions")
async def get_resume_versions(resume_id: str, current_user: dict[str, Any] = Depends(get_current_user)):
    doc = await _get_owned_resume(resume_id, current_user["_id"])
    db = get_db()
    cursor = (
        db["resume_versions"]
        .find({"resume_id": doc["_id"], "user_id": current_user["_id"]})
        .sort("version_number", -1)
    )
    versions = await cursor.to_list(length=50)
    return {
        "versions": [
            {
                "id": str(v["_id"]),
                "resume_id": str(v["resume_id"]),
                "version_number": v.get("version_number", 1),
                "title": v.get("title", ""),
                "template_id": v.get("template_id", "modern-professional"),
                "change_note": v.get("change_note", ""),
                "data": v.get("data"),
                "created_at": v.get("created_at"),
            }
            for v in versions
        ]
    }


@router.post("/{resume_id}/versions/{version_id}/restore")
async def restore_resume_version(
    resume_id: str,
    version_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    doc = await _get_owned_resume(resume_id, current_user["_id"])
    if not ObjectId.is_valid(version_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Version not found.")
    db = get_db()
    ver = await db["resume_versions"].find_one(
        {"_id": ObjectId(version_id), "resume_id": doc["_id"], "user_id": current_user["_id"]}
    )
    if not ver:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Version not found.")

    new_version_num = doc.get("version_count", 1) + 1
    now = datetime.now(timezone.utc).isoformat()
    await db["resumes"].update_one(
        {"_id": doc["_id"]},
        {
            "$set": {
                "template_id": ver.get("template_id", doc.get("template_id")),
                "data": ver["data"],
                "version_count": new_version_num,
                "updated_at": now,
            }
        },
    )
    await _save_version_snapshot(
        doc["_id"],
        current_user["_id"],
        new_version_num,
        doc["title"],
        ver.get("template_id", "modern-professional"),
        ver["data"],
        f"Restored from v{ver.get('version_number')}",
    )
    updated = await db["resumes"].find_one({"_id": doc["_id"]})
    return {"resume": _serialize_resume(updated)}


@router.get("/{resume_id}/export")
async def export_resume(
    resume_id: str,
    format: str = "pdf",
    template_id: str | None = None,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    doc = await _get_owned_resume(resume_id, current_user["_id"])
    resume_data = ResumeData(**doc.get("data", {}))
    tpl = template_id if template_id in VALID_TEMPLATES else doc.get("template_id", "modern-professional")
    safe_name = re.sub(r"[^a-zA-Z0-9_-]+", "_", doc.get("title", "resume")).strip("_") or "resume"

    fmt = format.lower()
    if fmt == "pdf":
        pdf_bytes = generate_pdf_bytes(resume_data, tpl)
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="{safe_name}.pdf"'},
        )
    if fmt == "docx":
        docx_bytes = generate_docx_bytes(resume_data, tpl)
        return Response(
            content=docx_bytes,
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f'attachment; filename="{safe_name}.docx"'},
        )
    raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Format must be 'pdf' or 'docx'.")
