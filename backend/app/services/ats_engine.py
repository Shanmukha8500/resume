import re
from typing import Any

ATS_DISCLAIMER = (
    "Estimated Compatibility Score: This ATS score is an algorithmic estimate evaluating keyword density, "
    "section structure, readability, and job alignment. It is not a guaranteed score from any specific employer's proprietary ATS."
)

STOPWORDS = {
    "about", "above", "across", "after", "against", "along", "among", "around", "because", "before",
    "behind", "below", "between", "beyond", "build", "building", "company", "create", "creating",
    "could", "should", "would", "their", "there", "these", "those", "through", "under", "using",
    "where", "which", "while", "within", "without", "years", "year", "work", "working", "team",
    "teams", "role", "position", "candidate", "ability", "strong", "excellent", "good", "great",
    "required", "preferred", "responsibilities", "qualifications", "experience", "including",
    "looking", "seeking", "join", "must", "will", "with", "from", "that", "this", "have", "your",
    "more", "than", "into", "over", "such", "also", "other", "both", "each", "well", "high",
}

TECH_LEXICON = {
    "python", "javascript", "typescript", "java", "c++", "c#", "go", "golang", "rust", "ruby", "php", "swift", "kotlin",
    "sql", "nosql", "html", "html5", "css", "css3", "sass", "tailwind", "tailwindcss",
    "react", "reactjs", "next.js", "nextjs", "vue", "angular", "svelte", "redux", "zustand",
    "node.js", "nodejs", "express", "fastapi", "django", "flask", "spring", "spring boot", ".net",
    "rest", "restful", "graphql", "grpc", "websockets", "microservices", "serverless",
    "mongodb", "postgresql", "postgres", "mysql", "sqlite", "redis", "dynamodb", "elasticsearch", "kafka", "rabbitmq",
    "docker", "kubernetes", "k8s", "aws", "azure", "gcp", "terraform", "ansible", "jenkins", "github actions", "ci/cd",
    "git", "linux", "nginx", "pandas", "numpy", "scikit-learn", "pytorch", "tensorflow", "keras", "nlp", "llm",
    "generative ai", "rag", "langchain", "openai", "gemini", "spark", "hadoop", "airflow", "tableau", "power bi",
    "jest", "pytest", "cypress", "playwright", "selenium", "unit testing", "integration testing",
    "agile", "scrum", "kanban", "jira", "figma", "oop", "system design", "data structures", "algorithms",
    "oauth", "jwt", "rbac", "security", "performance", "optimization", "scalability", "accessibility",
}

STRONG_ACTION_VERBS = {
    "accelerated", "achieved", "architected", "automated", "built", "collaborated", "consolidated",
    "created", "decreased", "delivered", "deployed", "designed", "developed", "diagnosed", "directed",
    "drove", "eliminated", "engineered", "enhanced", "established", "evaluated", "executed", "expanded",
    "improved", "increased", "initiated", "integrated", "launched", "led", "managed", "mentored",
    "migrated", "modernized", "optimized", "orchestrated", "owned", "pioneered", "prevented",
    "reduced", "refactored", "resolved", "scaled", "shipped", "simplified", "spearheaded", "streamlined",
    "transformed", "validated",
}

DEGREE_SIGNALS = [
    "bachelor", "b.tech", "b.e", "b.s", "bsc", "master", "m.tech", "m.s", "msc", "mba", "phd",
    "computer science", "software engineering", "information technology", "data science", "engineering",
]


def _clamp(val: float, lo: int = 0, hi: int = 100) -> int:
    return max(lo, min(hi, int(round(val))))


def extract_keywords_from_jd(jd_text: str) -> dict[str, list[str]]:
    lower = jd_text.lower()
    matched_tech = []
    for kw in sorted(TECH_LEXICON):
        if re.search(rf"(?<![a-z0-9]){re.escape(kw)}(?![a-z0-9])", lower):
            matched_tech.append(kw)

    # Extract meaningful general domain words by frequency
    tokens = re.findall(r"[a-z][a-z0-9+#.-]{2,}", lower)
    freq: dict[str, int] = {}
    for tok in tokens:
        clean = tok.strip(".,-:")
        if len(clean) < 3 or clean in STOPWORDS or clean in TECH_LEXICON:
            continue
        freq[clean] = freq.get(clean, 0) + 1

    general_kws = [
        k for k, _ in sorted(freq.items(), key=lambda x: (-x[1], x[0]))[:18]
    ]
    all_kws = list(dict.fromkeys(matched_tech + general_kws))[:32]
    return {"technical": matched_tech, "general": general_kws, "all": all_kws}


def analyze_resume_ats(
    resume_text: str,
    job_description: str,
    job_title: str = "",
) -> dict[str, Any]:
    res_lower = resume_text.lower()
    jd_lower = job_description.lower()

    jd_kws = extract_keywords_from_jd(job_description)
    all_jd_keywords = jd_kws["all"]
    tech_jd_keywords = jd_kws["technical"]

    matched_keywords: list[str] = []
    missing_keywords: list[str] = []
    for kw in all_jd_keywords:
        if re.search(rf"(?<![a-z0-9]){re.escape(kw)}(?![a-z0-9])", res_lower):
            matched_keywords.append(kw)
        else:
            missing_keywords.append(kw)

    matched_skills = [k for k in tech_jd_keywords if k in matched_keywords]
    missing_skills = [k for k in tech_jd_keywords if k not in matched_keywords]
    extra_skills = [
        k for k in sorted(TECH_LEXICON)
        if k not in tech_jd_keywords and re.search(rf"(?<![a-z0-9]){re.escape(k)}(?![a-z0-9])", res_lower)
    ][:15]

    # 1. Keyword Match Score
    keyword_score = (
        _clamp((len(matched_keywords) / len(all_jd_keywords)) * 100)
        if all_jd_keywords
        else 70
    )

    # 2. Skills Match Score
    skills_score = (
        _clamp((len(matched_skills) / len(tech_jd_keywords)) * 100)
        if tech_jd_keywords
        else (80 if extra_skills else 55)
    )

    # 3. Job Title Relevance
    inferred_title = job_title.strip()
    if not inferred_title:
        first_line = next((ln.strip() for ln in job_description.splitlines() if ln.strip()), "")
        inferred_title = first_line[:80]
    title_tokens = [t for t in re.findall(r"[a-z0-9]+", inferred_title.lower()) if len(t) >= 3 and t not in STOPWORDS]
    if title_tokens:
        title_hits = sum(1 for t in title_tokens if t in res_lower)
        title_score = _clamp(35 + (title_hits / len(title_tokens)) * 65)
    else:
        title_score = 72

    # 4. Education Relevance
    jd_needs_edu = any(sig in jd_lower for sig in DEGREE_SIGNALS)
    res_has_edu = any(sig in res_lower for sig in DEGREE_SIGNALS) or "education" in res_lower
    if res_has_edu and jd_needs_edu:
        education_score = 92
    elif res_has_edu:
        education_score = 88
    elif not jd_needs_edu:
        education_score = 75
    else:
        education_score = 45

    # 5. Experience Relevance
    jd_years = re.findall(r"(\d+)\+?\s*years?", jd_lower)
    res_years = re.findall(r"(\d+)\+?\s*years?", res_lower)
    has_exp_section = any(h in res_lower for h in ["experience", "employment", "internship", "projects"])
    has_metrics = len(re.findall(r"\b\d+(\.\d+)?(%|x|k|m|ms|seconds|users|clients)\b", res_lower))
    exp_score = 45
    if has_exp_section:
        exp_score += 28
    if has_metrics >= 2:
        exp_score += 18
    elif has_metrics == 1:
        exp_score += 10
    if jd_years and res_years:
        try:
            req_y = int(jd_years[0])
            cand_y = max(int(y) for y in res_years)
            exp_score += 12 if cand_y >= req_y else 4
        except ValueError:
            pass
    elif has_exp_section:
        exp_score += 8
    experience_score = _clamp(exp_score)

    # 6. Section Completeness
    expected_sections = {
        "summary": ["summary", "profile", "objective"],
        "skills": ["skills", "technologies", "tech stack"],
        "experience_or_projects": ["experience", "internship", "projects"],
        "education": ["education", "university", "bachelor", "master", "b.tech"],
    }
    present_sections = {}
    for sec, keys in expected_sections.items():
        present_sections[sec] = any(k in res_lower for k in keys)
    completeness_score = _clamp((sum(1 for v in present_sections.values() if v) / len(expected_sections)) * 100)

    # 7. Contact Information
    has_email = bool(re.search(r"[\w.+-]+@[\w-]+\.[\w.-]+", resume_text))
    has_phone = bool(re.search(r"(\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}", resume_text))
    has_links = any(x in res_lower for x in ["linkedin.com", "github.com", "portfolio", "http"])
    contact_score = _clamp((40 if has_email else 0) + (35 if has_phone else 0) + (25 if has_links else 0))

    # 8. Action Verbs
    used_verbs = sorted({v for v in STRONG_ACTION_VERBS if re.search(rf"\b{re.escape(v)}\b", res_lower)})
    action_verb_score = _clamp(min(100, 30 + len(used_verbs) * 9))

    # 9. Formatting & Readability
    word_count = len(resume_text.split())
    bullet_lines = [ln for ln in resume_text.splitlines() if ln.strip().startswith(("-", "•", "*"))]
    fmt_score = 55
    if 220 <= word_count <= 950:
        fmt_score += 25
    elif 120 <= word_count <= 1300:
        fmt_score += 15
    if len(bullet_lines) >= 4:
        fmt_score += 20
    elif len(bullet_lines) >= 1:
        fmt_score += 10
    formatting_score = _clamp(fmt_score)

    overall_score = _clamp(
        keyword_score * 0.24
        + skills_score * 0.22
        + experience_score * 0.14
        + completeness_score * 0.12
        + formatting_score * 0.10
        + action_verb_score * 0.08
        + title_score * 0.05
        + contact_score * 0.03
        + education_score * 0.02
    )

    # Section-wise evaluation
    section_evaluation = [
        {"section": "Keyword Alignment", "score": keyword_score, "status": "Strong" if keyword_score >= 75 else "Moderate" if keyword_score >= 50 else "Needs Work"},
        {"section": "Technical Skills Match", "score": skills_score, "status": "Strong" if skills_score >= 75 else "Moderate" if skills_score >= 50 else "Needs Work"},
        {"section": "Experience & Impact", "score": experience_score, "status": "Strong" if experience_score >= 75 else "Moderate" if experience_score >= 50 else "Needs Work"},
        {"section": "Section Completeness", "score": completeness_score, "status": "Strong" if completeness_score >= 85 else "Moderate" if completeness_score >= 60 else "Needs Work"},
        {"section": "Action Verbs & Tone", "score": action_verb_score, "status": "Strong" if action_verb_score >= 75 else "Moderate" if action_verb_score >= 50 else "Needs Work"},
        {"section": "Formatting & Readability", "score": formatting_score, "status": "Strong" if formatting_score >= 75 else "Moderate" if formatting_score >= 50 else "Needs Work"},
        {"section": "Contact Information", "score": contact_score, "status": "Complete" if contact_score >= 90 else "Partial"},
        {"section": "Job Title Relevance", "score": title_score, "status": "Strong" if title_score >= 75 else "Moderate"},
        {"section": "Education Relevance", "score": education_score, "status": "Strong" if education_score >= 75 else "Moderate"},
    ]

    # Actionable improvement suggestions
    suggestions: list[str] = []
    if missing_skills:
        suggestions.append(
            f"Add truthful experience or projects demonstrating missing role skills if you possess them: {', '.join(missing_skills[:6])}."
        )
    if missing_keywords and keyword_score < 75:
        suggestions.append(
            f"Incorporate relevant job-description terminology naturally into your summary and bullet points (e.g., {', '.join(missing_keywords[:6])})."
        )
    if has_metrics < 2:
        suggestions.append(
            "Quantify impact in at least 3–4 bullet points using real numbers (latency reduction %, users served, test coverage, or delivery speed)."
        )
    if len(used_verbs) < 5:
        suggestions.append(
            "Start experience and project bullets with strong action verbs such as Architected, Automated, Delivered, Engineered, or Optimized."
        )
    if not present_sections["summary"]:
        suggestions.append("Add a targeted 2–3 sentence Professional Summary tailored to the target job title.")
    if not has_email or not has_phone or not has_links:
        missing_contact = [c for c, ok in [("email", has_email), ("phone", has_phone), ("LinkedIn/GitHub link", has_links)] if not ok]
        suggestions.append(f"Ensure your header clearly includes: {', '.join(missing_contact)}.")
    if word_count < 200:
        suggestions.append("Your resume appears thin (<200 words). Expand project and experience bullets with concrete methods and outcomes.")
    elif word_count > 1050:
        suggestions.append("Consider tightening verbose descriptions so key ATS keywords stay concentrated within 1–2 concise pages.")

    return {
        "overall_score": overall_score,
        "matched_keywords": matched_keywords[:25],
        "missing_keywords": missing_keywords[:20],
        "skills_gap": {
            "matched_skills": matched_skills,
            "missing_skills": missing_skills,
            "additional_resume_skills": extra_skills,
        },
        "action_verbs_found": used_verbs[:15],
        "contact_check": {
            "has_email": has_email,
            "has_phone": has_phone,
            "has_links": has_links,
        },
        "readability": {
            "word_count": word_count,
            "bullet_count": len(bullet_lines),
            "quantified_metrics_count": has_metrics,
        },
        "section_evaluation": section_evaluation,
        "improvement_suggestions": suggestions[:6],
        "disclaimer": ATS_DISCLAIMER,
    }
