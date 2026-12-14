from typing import Literal
from pydantic import BaseModel, Field

DEFAULT_SECTION_ORDER = [
    "summary",
    "skills",
    "experience",
    "internships",
    "projects",
    "education",
    "certifications",
    "achievements",
    "languages",
    "links",
]

VALID_TEMPLATES = {
    "modern-professional",
    "classic-ats",
    "minimalist",
    "software-developer",
    "engineering-fresher",
    "experienced-professional",
}


class PersonalInfo(BaseModel):
    full_name: str = ""
    email: str = ""
    phone: str = ""
    location: str = ""
    target_role: str = ""
    headline: str = ""


class EducationItem(BaseModel):
    id: str = ""
    degree: str = ""
    institution: str = ""
    location: str = ""
    start_date: str = ""
    end_date: str = ""
    gpa: str = ""
    coursework: str = ""


class TechnicalSkills(BaseModel):
    languages: list[str] = Field(default_factory=list)
    frameworks: list[str] = Field(default_factory=list)
    databases: list[str] = Field(default_factory=list)
    tools: list[str] = Field(default_factory=list)
    cloud: list[str] = Field(default_factory=list)
    soft_skills: list[str] = Field(default_factory=list)


class ExperienceItem(BaseModel):
    id: str = ""
    company: str = ""
    role: str = ""
    location: str = ""
    start_date: str = ""
    end_date: str = ""
    current: bool = False
    bullets: list[str] = Field(default_factory=list)


class InternshipItem(BaseModel):
    id: str = ""
    company: str = ""
    role: str = ""
    location: str = ""
    start_date: str = ""
    end_date: str = ""
    bullets: list[str] = Field(default_factory=list)


class ProjectItem(BaseModel):
    id: str = ""
    name: str = ""
    role: str = ""
    tech_stack: list[str] = Field(default_factory=list)
    link: str = ""
    start_date: str = ""
    end_date: str = ""
    bullets: list[str] = Field(default_factory=list)


class CertificationItem(BaseModel):
    id: str = ""
    name: str = ""
    issuer: str = ""
    date: str = ""
    credential_id: str = ""
    url: str = ""


class AchievementItem(BaseModel):
    id: str = ""
    title: str = ""
    issuer: str = ""
    date: str = ""
    description: str = ""


class LanguageItem(BaseModel):
    id: str = ""
    name: str = ""
    proficiency: str = "Professional"


class RelevantLinks(BaseModel):
    linkedin: str = ""
    github: str = ""
    portfolio: str = ""
    website: str = ""
    custom_links: list[dict[str, str]] = Field(default_factory=list)


class ResumeData(BaseModel):
    personal_info: PersonalInfo = Field(default_factory=PersonalInfo)
    summary: str = ""
    education: list[EducationItem] = Field(default_factory=list)
    skills: TechnicalSkills = Field(default_factory=TechnicalSkills)
    experience: list[ExperienceItem] = Field(default_factory=list)
    internships: list[InternshipItem] = Field(default_factory=list)
    projects: list[ProjectItem] = Field(default_factory=list)
    certifications: list[CertificationItem] = Field(default_factory=list)
    achievements: list[AchievementItem] = Field(default_factory=list)
    languages: list[LanguageItem] = Field(default_factory=list)
    links: RelevantLinks = Field(default_factory=RelevantLinks)
    section_order: list[str] = Field(default_factory=lambda: list(DEFAULT_SECTION_ORDER))


class ResumeCreateRequest(BaseModel):
    title: str = Field(default="Untitled ATS Resume", min_length=1, max_length=140)
    template_id: str = Field(default="modern-professional")
    data: ResumeData = Field(default_factory=ResumeData)
    change_note: str = Field(default="Initial version", max_length=200)


class ResumeUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=140)
    template_id: str | None = None
    data: ResumeData | None = None
    change_note: str = Field(default="Updated resume", max_length=200)
    save_version: bool = True


class ResumeRenameRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=140)


class ExportFormatQuery(BaseModel):
    format: Literal["pdf", "docx"] = "pdf"
