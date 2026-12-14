from typing import Any, Literal
from pydantic import BaseModel, Field


class ATSAnalyzeSavedRequest(BaseModel):
    resume_id: str
    job_description: str = Field(..., min_length=20, max_length=25000)
    job_title: str = Field(default="", max_length=150)


class JobMatchRequest(BaseModel):
    resume_id: str | None = None
    resume_text: str = Field(default="", max_length=30000)
    job_title: str = Field(default="", max_length=150)
    company_name: str = Field(default="", max_length=150)
    job_description: str = Field(..., min_length=20, max_length=25000)


class SaveTailoredResumeRequest(BaseModel):
    source_resume_id: str
    new_title: str = Field(..., min_length=1, max_length=140)
    tailored_summary: str = ""
    suggested_bullets: list[str] = Field(default_factory=list)
    added_skills: list[str] = Field(default_factory=list)
    job_title: str = ""


class AIGenerateRequest(BaseModel):
    action: Literal[
        "summary",
        "bullets",
        "grammar",
        "achievements",
        "skills",
        "project",
        "experience",
        "customize",
    ]
    input_text: str = Field(default="", max_length=15000)
    target_role: str = Field(default="", max_length=150)
    job_description: str = Field(default="", max_length=15000)
    tone: str = Field(default="concise-impact", max_length=60)
    context: dict[str, Any] = Field(default_factory=dict)
