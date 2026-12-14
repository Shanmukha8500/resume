from datetime import datetime, timedelta, timezone
import hashlib
import secrets
from typing import Any
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status
from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.db.database import get_db
from app.schemas.auth import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    ProfileUpdateRequest,
    RegisterRequest,
    ResetPasswordRequest,
    UserSettingsUpdateRequest,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication & Profile"])


def _serialize_user(user: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(user["_id"]),
        "full_name": user.get("full_name", ""),
        "email": user.get("email", ""),
        "experience_level": user.get("experience_level", "fresher"),
        "target_role": user.get("target_role", ""),
        "phone": user.get("phone", ""),
        "location": user.get("location", ""),
        "bio": user.get("bio", ""),
        "linkedin": user.get("linkedin", ""),
        "github": user.get("github", ""),
        "portfolio": user.get("portfolio", ""),
        "settings": user.get(
            "settings",
            {
                "default_template": "modern-professional",
                "preferred_ai_tone": "concise-impact",
                "email_notifications": True,
            },
        ),
        "created_at": user.get("created_at"),
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
async def register(payload: RegisterRequest):
    db = get_db()
    email = payload.email.lower().strip()
    existing = await db["users"].find_one({"email": email})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    now = datetime.now(timezone.utc).isoformat()
    doc = {
        "full_name": payload.full_name.strip(),
        "email": email,
        "password_hash": hash_password(payload.password),
        "experience_level": payload.experience_level,
        "target_role": payload.target_role.strip(),
        "phone": "",
        "location": "",
        "bio": "",
        "linkedin": "",
        "github": "",
        "portfolio": "",
        "settings": {
            "default_template": "modern-professional",
            "preferred_ai_tone": "concise-impact",
            "email_notifications": True,
        },
        "created_at": now,
        "updated_at": now,
    }
    res = await db["users"].insert_one(doc)
    doc["_id"] = res.inserted_id
    token = create_access_token(str(res.inserted_id), email)
    return {"access_token": token, "token_type": "bearer", "user": _serialize_user(doc)}


@router.post("/login")
async def login(payload: LoginRequest):
    db = get_db()
    email = payload.email.lower().strip()
    user = await db["users"].find_one({"email": email})
    if not user or not verify_password(payload.password, user.get("password_hash", "")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    token = create_access_token(str(user["_id"]), email)
    return {"access_token": token, "token_type": "bearer", "user": _serialize_user(user)}


@router.post("/logout")
async def logout(current_user: dict[str, Any] = Depends(get_current_user)):
    # Stateless JWT logout acknowledgement; client discards token
    return {"ok": True, "message": "Signed out successfully."}


@router.post("/forgot-password")
async def forgot_password(payload: ForgotPasswordRequest):
    db = get_db()
    email = payload.email.lower().strip()
    user = await db["users"].find_one({"email": email})
    if not user:
        # Generic response to prevent email enumeration
        return {
            "ok": True,
            "message": "If an account exists for that email, a password reset token has been generated.",
        }

    raw_token = secrets.token_urlsafe(18)
    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    expires_at = (datetime.now(timezone.utc) + timedelta(minutes=20)).isoformat()

    await db["users"].update_one(
        {"_id": user["_id"]},
        {"$set": {"reset_token_hash": token_hash, "reset_token_expires": expires_at}},
    )
    return {
        "ok": True,
        "message": "Password reset token generated (valid for 20 minutes).",
        "dev_reset_token": raw_token,
    }


@router.post("/reset-password")
async def reset_password(payload: ResetPasswordRequest):
    db = get_db()
    email = payload.email.lower().strip()
    user = await db["users"].find_one({"email": email})
    if not user or not user.get("reset_token_hash"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password reset token.",
        )

    token_hash = hashlib.sha256(payload.reset_token.strip().encode("utf-8")).hexdigest()
    expires_str = user.get("reset_token_expires", "")
    try:
        expires_dt = datetime.fromisoformat(expires_str)
    except Exception:
        expires_dt = datetime.min.replace(tzinfo=timezone.utc)

    if token_hash != user.get("reset_token_hash") or datetime.now(timezone.utc) > expires_dt:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password reset token.",
        )

    await db["users"].update_one(
        {"_id": user["_id"]},
        {
            "$set": {
                "password_hash": hash_password(payload.new_password),
                "updated_at": datetime.now(timezone.utc).isoformat(),
            },
            "$unset": {"reset_token_hash": "", "reset_token_expires": ""},
        },
    )
    return {"ok": True, "message": "Password has been reset. You can now log in."}


@router.get("/me")
async def get_profile(current_user: dict[str, Any] = Depends(get_current_user)):
    return {"user": _serialize_user(current_user)}


@router.put("/profile")
async def update_profile(
    payload: ProfileUpdateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    db = get_db()
    updates = {
        "full_name": payload.full_name.strip(),
        "phone": payload.phone.strip(),
        "location": payload.location.strip(),
        "target_role": payload.target_role.strip(),
        "experience_level": payload.experience_level,
        "bio": payload.bio.strip(),
        "linkedin": payload.linkedin.strip(),
        "github": payload.github.strip(),
        "portfolio": payload.portfolio.strip(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    await db["users"].update_one({"_id": current_user["_id"]}, {"$set": updates})
    updated = await db["users"].find_one({"_id": current_user["_id"]})
    return {"user": _serialize_user(updated)}


@router.put("/change-password")
async def change_password(
    payload: ChangePasswordRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    if not verify_password(payload.current_password, current_user.get("password_hash", "")):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )
    db = get_db()
    await db["users"].update_one(
        {"_id": current_user["_id"]},
        {
            "$set": {
                "password_hash": hash_password(payload.new_password),
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
        },
    )
    return {"ok": True, "message": "Password updated successfully."}


@router.put("/settings")
async def update_settings(
    payload: UserSettingsUpdateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    db = get_db()
    settings_doc = payload.model_dump()
    await db["users"].update_one(
        {"_id": current_user["_id"]},
        {
            "$set": {
                "settings": settings_doc,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
        },
    )
    updated = await db["users"].find_one({"_id": current_user["_id"]})
    return {"user": _serialize_user(updated)}
