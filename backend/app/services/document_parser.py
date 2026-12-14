import io
import re
import uuid
import pymupdf  # PyMuPDF
from docx import Document
from fastapi import HTTPException, status
from app.schemas.resume import (
    DEFAULT_SECTION_ORDER,
    EducationItem,
    ExperienceItem,
    PersonalInfo,
    ProjectItem,
    RelevantLinks,
    ResumeData,
    TechnicalSkills,
)

KNOWN_SKILLS = [
    "python", "javascript", "typescript", "java", "c++", "c#", "go", "rust", "sql", "html", "css",
    "react", "next.js", "vue", "angular", "node.js", "express", "fastapi", "django", "flask", "spring boot",
    "tailwind css", "redux", "graphql", "rest api", "mongodb", "postgresql", "mysql", "redis", "elasticsearch",
    "docker", "kubernetes", "aws", "azure", "gcp", "terraform", "ci/cd", "git", "github actions", "linux",
    "pandas", "numpy", "scikit-learn", "pytorch", "tensorflow", "langchain", "rag", "llm", "nlp",
    "machine learning", "deep learning", "data analysis", "agile", "scrum", "jira", "figma", "microservices",
]

SECTION_HEADERS = {
    "summary": {"summary", "professional summary", "profile", "objective", "about", "about me"},
    "skills": {"skills", "technical skills", "core competencies", "technologies", "tech stack"},
    "experience": {"experience", "work experience", "employment", "professional experience", "career history"},
    "internships": {"internships", "internship experience"},
    "projects": {"projects", "key projects", "academic projects", "personal projects"},
    "education": {"education", "academic background", "qualifications"},
    "certifications": {"certifications", "licenses & certifications", "certificates"},
    "achievements": {"achievements", "awards", "honors", "accomplishments"},
    "languages": {"languages"},
}


def extract_text_from_upload(file_bytes: bytes, filename: str, max_mb: int = 5) -> tuple[str, str]:
    if not file_bytes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    if len(file_bytes) > max_mb * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File exceeds maximum allowed size of {max_mb} MB.",
        )

    lower = (filename or "").lower()
    if lower.endswith(".pdf"):
        try:
            doc = pymupdf.open(stream=file_bytes, filetype="pdf")
            pages = [page.get_text("text") for page in doc]
            doc.close()
            text = "\n".join(pages).strip()
            if not text:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Could not extract readable text from PDF (it may be scanned/image-only).",
                )
            return text, "pdf"
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid or corrupted PDF file: {exc}",
            )

    if lower.endswith(".docx"):
        try:
            doc = Document(io.BytesIO(file_bytes))
            parts: list[str] = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
            for table in doc.tables:
                for row in table.rows:
                    row_txt = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                    if row_txt:
                        parts.append(row_txt)
            text = "\n".join(parts).strip()
            if not text:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Could not extract text from the uploaded DOCX file.",
                )
            return text, "docx"
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid or corrupted DOCX file: {exc}",
            )

    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Unsupported file format. Please upload a .pdf or .docx resume.",
    )


def parse_resume_text_to_data(text: str) -> ResumeData:
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    email_match = re.search(r"[\w.+-]+@[\w-]+\.[\w.-]+", text)
    phone_match = re.search(r"(\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}", text)
    linkedin_match = re.search(r"(https?://)?(www\.)?linkedin\.com/in/[\w-]+/?", text, re.I)
    github_match = re.search(r"(https?://)?(www\.)?github\.com/[\w-]+/?", text, re.I)

    full_name = ""
    if lines:
        first = lines[0]
        if "@" not in first and len(first.split()) <= 5 and not any(ch.isdigit() for ch in first):
            full_name = first

    # Bucket lines by recognized sections
    buckets: dict[str, list[str]] = {k: [] for k in SECTION_HEADERS}
    current_section: str | None = None
    for ln in lines[1:]:
        normalized = re.sub(r"[^a-z &]", "", ln.lower()).strip()
        matched_sec = None
        if len(ln.split()) <= 4:
            for sec_key, aliases in SECTION_HEADERS.items():
                if normalized in aliases:
                    matched_sec = sec_key
                    break
        if matched_sec:
            current_section = matched_sec
            continue
        if current_section:
            buckets[current_section].append(ln)

    summary_text = " ".join(buckets["summary"])[:900]
    lower_all = text.lower()
    detected_skills = [s.title() if len(s) > 3 else s.upper() for s in KNOWN_SKILLS if re.search(rf"\b{re.escape(s)}\b", lower_all)]

    # Split skills roughly into tools/languages/frameworks
    lang_set = {"python", "javascript", "typescript", "java", "c++", "c#", "go", "rust", "sql", "html", "css"}
    db_set = {"mongodb", "postgresql", "mysql", "redis", "elasticsearch"}
    cloud_set = {"aws", "azure", "gcp", "docker", "kubernetes", "terraform", "ci/cd", "linux", "github actions"}
    skills_obj = TechnicalSkills(
        languages=[s for s in detected_skills if s.lower() in lang_set],
        databases=[s for s in detected_skills if s.lower() in db_set],
        cloud=[s for s in detected_skills if s.lower() in cloud_set],
        frameworks=[s for s in detected_skills if s.lower() not in lang_set | db_set | cloud_set][:12],
    )

    exp_items: list[ExperienceItem] = []
    if buckets["experience"]:
        bullets = [ln.lstrip("•-* ").strip() for ln in buckets["experience"][1:] if len(ln.strip()) > 12][:6]
        exp_items.append(
            ExperienceItem(
                id=str(uuid.uuid4())[:8],
                company="Extracted Experience",
                role=buckets["experience"][0][:80],
                bullets=bullets or [buckets["experience"][0]],
            )
        )

    edu_items: list[EducationItem] = []
    if buckets["education"]:
        edu_items.append(
            EducationItem(
                id=str(uuid.uuid4())[:8],
                degree=buckets["education"][0][:100],
                institution=buckets["education"][1][:100] if len(buckets["education"]) > 1 else "",
            )
        )

    proj_items: list[ProjectItem] = []
    if buckets["projects"]:
        proj_items.append(
            ProjectItem(
                id=str(uuid.uuid4())[:8],
                name=buckets["projects"][0][:80],
                bullets=[ln.lstrip("•-* ").strip() for ln in buckets["projects"][1:4]],
            )
        )

    return ResumeData(
        personal_info=PersonalInfo(
            full_name=full_name,
            email=email_match.group(0) if email_match else "",
            phone=phone_match.group(0) if phone_match else "",
        ),
        summary=summary_text,
        education=edu_items,
        skills=skills_obj,
        experience=exp_items,
        projects=proj_items,
        links=RelevantLinks(
            linkedin=linkedin_match.group(0) if linkedin_match else "",
            github=github_match.group(0) if github_match else "",
        ),
        section_order=list(DEFAULT_SECTION_ORDER),
    )


def resume_data_to_plain_text(data: ResumeData) -> str:
    parts: list[str] = []
    p = data.personal_info
    header = " | ".join(filter(None, [p.full_name, p.target_role, p.email, p.phone, p.location]))
    if header:
        parts.append(header)
    links = " | ".join(filter(None, [data.links.linkedin, data.links.github, data.links.portfolio, data.links.website]))
    if links:
        parts.append(links)

    if data.summary:
        parts.append(f"PROFESSIONAL SUMMARY\n{data.summary}")

    all_skills = (
        data.skills.languages
        + data.skills.frameworks
        + data.skills.databases
        + data.skills.tools
        + data.skills.cloud
        + data.skills.soft_skills
    )
    if all_skills:
        parts.append("TECHNICAL SKILLS\n" + ", ".join(all_skills))

    if data.experience:
        lines = ["WORK EXPERIENCE"]
        for exp in data.experience:
            lines.append(f"{exp.role} at {exp.company} ({exp.start_date} - {'Present' if exp.current else exp.end_date})")
            for b in exp.bullets:
                lines.append(f"- {b}")
        parts.append("\n".join(lines))

    if data.internships:
        lines = ["INTERNSHIPS"]
        for intern in data.internships:
            lines.append(f"{intern.role} at {intern.company} ({intern.start_date} - {intern.end_date})")
            for b in intern.bullets:
                lines.append(f"- {b}")
        parts.append("\n".join(lines))

    if data.projects:
        lines = ["PROJECTS"]
        for proj in data.projects:
            stack = f" [{', '.join(proj.tech_stack)}]" if proj.tech_stack else ""
            lines.append(f"{proj.name}{stack}")
            for b in proj.bullets:
                lines.append(f"- {b}")
        parts.append("\n".join(lines))

    if data.education:
        lines = ["EDUCATION"]
        for edu in data.education:
            lines.append(f"{edu.degree} - {edu.institution} ({edu.start_date} - {edu.end_date}) {edu.gpa}")
        parts.append("\n".join(lines))

    if data.certifications:
        lines = ["CERTIFICATIONS"] + [f"{c.name} - {c.issuer} ({c.date})" for c in data.certifications]
        parts.append("\n".join(lines))

    if data.achievements:
        lines = ["ACHIEVEMENTS"] + [f"{a.title}: {a.description}" for a in data.achievements]
        parts.append("\n".join(lines))

    if data.languages:
        parts.append("LANGUAGES\n" + ", ".join(f"{l.name} ({l.proficiency})" for l in data.languages))

    return "\n\n".join(parts)
