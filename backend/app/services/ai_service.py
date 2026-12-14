import json
import re
from typing import Any
import httpx
from app.core.config import settings
from app.services.ats_engine import extract_keywords_from_jd, TECH_LEXICON

STRICT_ETHICS_INSTRUCTION = (
    "STRICT RULE: Never invent, fabricate, or hallucinate qualifications, companies, job titles, "
    "degrees, certifications, metrics, or achievements that the user did not supply. Only refine, "
    "structure, and optimize content grounded strictly in the user's provided information."
)

ROLE_SKILL_SUGGESTIONS: dict[str, list[str]] = {
    "frontend": ["React", "TypeScript", "JavaScript (ES6+)", "Tailwind CSS", "Next.js", "HTML5/CSS3", "REST APIs", "Web Accessibility (WCAG)", "Vite", "Jest"],
    "backend": ["Python", "FastAPI", "Node.js", "PostgreSQL", "MongoDB", "Redis", "Docker", "RESTful APIs", "JWT Authentication", "CI/CD"],
    "fullstack": ["React", "TypeScript", "Python", "FastAPI", "Node.js", "MongoDB", "PostgreSQL", "Docker", "Tailwind CSS", "Git"],
    "data": ["Python", "SQL", "Pandas", "NumPy", "Scikit-learn", "PyTorch", "Data Visualization", "Statistical Modeling", "ETL Pipelines", "Git"],
    "ai": ["Python", "FastAPI", "LangChain", "RAG", "LLM Evaluation", "PyTorch", "Vector Databases", "Prompt Engineering", "Docker", "REST APIs"],
    "devops": ["Docker", "Kubernetes", "AWS", "Terraform", "CI/CD", "GitHub Actions", "Linux", "Prometheus", "Nginx", "Python/Bash"],
    "default": ["Python", "SQL", "Git", "REST APIs", "Problem Solving", "Agile Collaboration", "Technical Documentation", "Testing"],
}


def _active_provider() -> str:
    if settings.AI_PROVIDER == "gemini" and settings.GEMINI_API_KEY:
        return "gemini"
    if settings.AI_PROVIDER == "groq" and settings.GROQ_API_KEY:
        return "groq"
    if settings.GEMINI_API_KEY:
        return "gemini"
    if settings.GROQ_API_KEY:
        return "groq"
    return "nlp-fallback"


async def _call_gemini(prompt: str, json_mode: bool = True) -> str:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.GEMINI_MODEL}:generateContent"
    body: dict[str, Any] = {
        "systemInstruction": {"parts": [{"text": STRICT_ETHICS_INSTRUCTION}]},
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.35},
    }
    if json_mode:
        body["generationConfig"]["responseMimeType"] = "application/json"

    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.post(url, params={"key": settings.GEMINI_API_KEY}, json=body)
        resp.raise_for_status()
        data = resp.json()
        return data["candidates"][0]["content"]["parts"][0]["text"]


async def _call_groq(prompt: str, json_mode: bool = True) -> str:
    headers = {
        "Authorization": f"Bearer {settings.GROQ_API_KEY}",
        "Content-Type": "application/json",
    }
    body: dict[str, Any] = {
        "model": settings.GROQ_MODEL,
        "temperature": 0.35,
        "messages": [
            {"role": "system", "content": STRICT_ETHICS_INSTRUCTION},
            {"role": "user", "content": prompt},
        ],
    }
    if json_mode:
        body["response_format"] = {"type": "json_object"}

    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.post("https://api.groq.com/openai/v1/chat/completions", headers=headers, json=body)
        resp.raise_for_status()
        data = resp.json()
        return data["choices"][0]["message"]["content"]


async def _call_llm_json(prompt: str) -> dict[str, Any] | None:
    provider = _active_provider()
    if provider == "nlp-fallback":
        return None
    try:
        raw = await (_call_gemini(prompt, json_mode=True) if provider == "gemini" else _call_groq(prompt, json_mode=True))
        cleaned = raw.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
        return json.loads(cleaned)
    except Exception:
        return None


def _clean_sentence_to_bullet(line: str, verb: str = "Developed") -> str:
    txt = re.sub(r"^[•\-*\d.)\s]+", "", line).strip()
    if not txt:
        return ""
    txt = re.sub(r"^(i |we |my responsibility was to |responsible for |worked on )", "", txt, flags=re.I).strip()
    if not txt:
        return ""
    first_word = txt.split()[0].lower()
    action_starts = {
        "built", "developed", "designed", "implemented", "created", "engineered", "architected",
        "led", "managed", "optimized", "automated", "reduced", "improved", "delivered", "deployed",
        "integrated", "collaborated", "analyzed", "tested", "maintained", "streamlined",
    }
    if first_word in action_starts:
        res = txt[0].upper() + txt[1:]
    else:
        res = f"{verb} {txt[0].lower() + txt[1:] if len(txt) > 1 else txt}"
    if not res.endswith("."):
        res += "."
    return res


def _fallback_ai_content(
    action: str,
    input_text: str,
    target_role: str,
    job_description: str,
    context: dict[str, Any],
) -> dict[str, Any]:
    role_label = target_role.strip() or "Software Professional"
    raw = input_text.strip()
    lines = [ln.strip() for ln in re.split(r"[\n;]+|(?<=\.)\s+", raw) if ln.strip()]

    if action == "summary":
        skills = context.get("skills", [])
        skill_phrase = f" with hands-on skills in {', '.join(skills[:5])}" if skills else ""
        exp_hint = context.get("experience_summary", "")
        base = raw if raw else f"{role_label}{skill_phrase}."
        summary = (
            f"Results-driven {role_label}{skill_phrase}. "
            f"{exp_hint + ' ' if exp_hint else ''}"
            f"{base.rstrip('.')} Committed to clean engineering standards, measurable delivery, and cross-functional collaboration."
        )
        return {
            "result_text": summary.strip(),
            "bullets": [],
            "suggested_skills": [],
            "notes": "Generated using built-in ATS phrasing engine based strictly on your supplied background.",
        }

    if action in {"bullets", "experience", "project", "achievements"}:
        verb_cycle = ["Engineered", "Implemented", "Optimized", "Collaborated on", "Delivered"]
        if action == "achievements":
            verb_cycle = ["Achieved", "Recognized for", "Delivered", "Spearheaded", "Improved"]
        elif action == "project":
            verb_cycle = ["Built", "Architected", "Integrated", "Deployed", "Designed"]

        bullets = [
            _clean_sentence_to_bullet(ln, verb_cycle[idx % len(verb_cycle)])
            for idx, ln in enumerate(lines[:6])
        ]
        bullets = [b for b in bullets if b]
        if not bullets and raw:
            bullets = [_clean_sentence_to_bullet(raw, verb_cycle[0])]
        return {
            "result_text": "\n".join(f"• {b}" for b in bullets),
            "bullets": bullets,
            "suggested_skills": [],
            "notes": "Converted into ATS-friendly action-oriented bullet points without adding unverified claims.",
        }

    if action == "grammar":
        polished_lines = []
        for ln in (lines or [raw]):
            clean = re.sub(r"\s+", " ", ln).strip()
            if clean:
                clean = clean[0].upper() + clean[1:]
                if clean[-1] not in ".!?":
                    clean += "."
                polished_lines.append(clean)
        polished = " ".join(polished_lines)
        return {
            "result_text": polished,
            "bullets": polished_lines,
            "suggested_skills": [],
            "notes": "Polished capitalization, spacing, and sentence clarity.",
        }

    if action == "skills":
        lower_role = role_label.lower()
        bucket = "default"
        for key in ROLE_SKILL_SUGGESTIONS:
            if key != "default" and key in lower_role:
                bucket = key
                break
        jd_tech = extract_keywords_from_jd(job_description)["technical"] if job_description else []
        merged = list(dict.fromkeys([s.title() if len(s) > 3 else s.upper() for s in jd_tech] + ROLE_SKILL_SUGGESTIONS[bucket]))[:12]
        return {
            "result_text": ", ".join(merged),
            "bullets": [],
            "suggested_skills": merged,
            "notes": "Only add skills below that you genuinely possess and can demonstrate in interviews.",
        }

    # customize
    jd_kws = extract_keywords_from_jd(job_description)["all"][:8] if job_description else []
    bullets = [_clean_sentence_to_bullet(ln, "Delivered") for ln in lines[:5]]
    bullets = [b for b in bullets if b]
    kw_note = f" Emphasizes aligned keywords already relevant to your background: {', '.join(jd_kws)}." if jd_kws else ""
    return {
        "result_text": "\n".join(f"• {b}" for b in bullets) if bullets else raw,
        "bullets": bullets,
        "suggested_skills": jd_kws[:6],
        "notes": f"Tailored framing for {role_label}.{kw_note}",
    }


async def generate_ai_content(
    action: str,
    input_text: str,
    target_role: str = "",
    job_description: str = "",
    tone: str = "concise-impact",
    context: dict[str, Any] | None = None,
) -> dict[str, Any]:
    ctx = context or {}
    provider = _active_provider()

    prompt = f"""Perform action "{action}" for an ATS-friendly resume.
Tone: {tone}
Target Role: {target_role or "Not specified"}
Job Description (if provided): {job_description[:4000] if job_description else "None"}
User Supplied Input: {input_text[:5000] if input_text else "None"}
Additional User Context: {json.dumps(ctx)[:2000]}

Return JSON ONLY with keys:
{{
  "result_text": "string (polished text or bullet list)",
  "bullets": ["array of concise ATS bullet strings without bullet symbols, if applicable"],
  "suggested_skills": ["array of relevant technical skills if action is skills or customize"],
  "notes": "short coaching tip (1 sentence)"
}}
Remember: {STRICT_ETHICS_INSTRUCTION}"""

    llm_data = await _call_llm_json(prompt)
    if llm_data and isinstance(llm_data, dict):
        return {
            "provider": provider,
            "result_text": str(llm_data.get("result_text", "")),
            "bullets": list(llm_data.get("bullets", []) or []),
            "suggested_skills": list(llm_data.get("suggested_skills", []) or []),
            "notes": str(llm_data.get("notes", "")),
        }

    fb = _fallback_ai_content(action, input_text, target_role, job_description, ctx)
    fb["provider"] = "nlp-fallback"
    return fb


async def match_resume_with_job_description(
    resume_text: str,
    job_description: str,
    job_title: str = "",
) -> dict[str, Any]:
    res_lower = resume_text.lower()
    jd_kws = extract_keywords_from_jd(job_description)
    tech_kws = jd_kws["technical"]
    important_kws = jd_kws["all"]

    matched_skills = [k for k in tech_kws if re.search(rf"(?<![a-z0-9]){re.escape(k)}(?![a-z0-9])", res_lower)]
    missing_skills = [k for k in tech_kws if k not in matched_skills]

    # Heuristic extraction of required vs preferred from JD lines
    req_lines: list[str] = []
    pref_lines: list[str] = []
    mode = "required"
    for ln in job_description.splitlines():
        s = ln.strip()
        if not s:
            continue
        low = s.lower()
        if any(h in low for h in ["preferred", "nice to have", "bonus", "plus"]):
            mode = "preferred"
            continue
        if any(h in low for h in ["required", "requirements", "must have", "qualifications", "responsibilities"]):
            mode = "required"
            continue
        if s.startswith(("-", "•", "*")) or len(s) > 25:
            clean = s.lstrip("•-* ").strip()
            if mode == "preferred" and len(pref_lines) < 6:
                pref_lines.append(clean)
            elif len(req_lines) < 8:
                req_lines.append(clean)

    provider = _active_provider()
    if provider != "nlp-fallback":
        prompt = f"""Compare this candidate resume with the job description and return JSON ONLY:
{{
  "required_skills": ["array of core required skills from JD"],
  "preferred_qualifications": ["array of preferred/nice-to-have items from JD"],
  "important_keywords": ["top 12-18 ATS keywords from JD"],
  "missing_skills": ["skills/keywords from JD not clearly present in resume"],
  "recommendations": ["4 concrete, truthful recommendations to tailor this resume"],
  "customized_summary": "a tailored 3-sentence summary grounded ONLY in the candidate's actual resume experience",
  "job_specific_bullets": ["3-5 tailored resume bullet points reframing the candidate's existing projects/experience for this role"]
}}
{STRICT_ETHICS_INSTRUCTION}

Job Title: {job_title or "Target Role"}
Job Description:
{job_description[:5000]}

Candidate Resume:
{resume_text[:5000]}"""

        ai_res = await _call_llm_json(prompt)
        if ai_res and isinstance(ai_res, dict):
            return {
                "provider": provider,
                "required_skills": ai_res.get("required_skills", tech_kws[:10]),
                "preferred_qualifications": ai_res.get("preferred_qualifications", pref_lines),
                "important_keywords": ai_res.get("important_keywords", important_kws[:16]),
                "missing_skills": ai_res.get("missing_skills", missing_skills),
                "recommendations": ai_res.get("recommendations", []),
                "customized_summary": ai_res.get("customized_summary", ""),
                "job_specific_bullets": ai_res.get("job_specific_bullets", []),
            }

    # Deterministic NLP Fallback
    role_name = job_title.strip() or "the target role"
    candidate_skills_present = [
        k for k in sorted(TECH_LEXICON)
        if re.search(rf"(?<![a-z0-9]){re.escape(k)}(?![a-z0-9])", res_lower)
    ]
    top_present = candidate_skills_present[:6]
    custom_summary = (
        f"Detail-oriented candidate targeting {role_name}"
        f"{', bringing practical experience with ' + ', '.join(top_present) if top_present else ''}. "
        f"Proven track record of building reliable solutions, collaborating across teams, and aligning technical execution with business goals."
    )

    # Reframe existing candidate bullets or lines without inventing facts
    existing_bullets = [
        ln.lstrip("•-* ").strip()
        for ln in resume_text.splitlines()
        if ln.strip().startswith(("-", "•", "*")) and len(ln.strip()) > 20
    ][:4]
    job_bullets = [
        _clean_sentence_to_bullet(b, "Delivered")
        for b in existing_bullets
    ]
    if not job_bullets:
        job_bullets = [
            f"Highlighted existing expertise in {', '.join(matched_skills[:4]) or 'core engineering workflows'} aligned with {role_name} objectives."
        ]

    recommendations = []
    if missing_skills:
        recommendations.append(
            f"Review missing JD technologies ({', '.join(missing_skills[:6])}) and surface any genuine experience you have with them."
        )
    if matched_skills:
        recommendations.append(
            f"Place your matched strengths ({', '.join(matched_skills[:5])}) prominently in your Professional Summary and top experience bullets."
        )
    recommendations.append("Mirror exact phrasing from the job description where it accurately describes your past work.")
    recommendations.append("Save this tailored version as a separate copy so your master resume stays intact.")

    return {
        "provider": "nlp-fallback",
        "required_skills": tech_kws[:12] or req_lines[:6],
        "preferred_qualifications": pref_lines[:6] or ["Experience with agile collaboration and automated testing"],
        "important_keywords": important_kws[:18],
        "missing_skills": missing_skills[:12],
        "recommendations": recommendations,
        "customized_summary": custom_summary,
        "job_specific_bullets": job_bullets,
    }
