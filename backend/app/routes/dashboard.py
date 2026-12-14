from typing import Any
from fastapi import APIRouter, Depends
from app.core.security import get_current_user
from app.db.database import get_db

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("")
async def get_dashboard(current_user: dict[str, Any] = Depends(get_current_user)):
    db = get_db()
    uid = current_user["_id"]

    resumes = await db["resumes"].find({"user_id": uid}).sort("updated_at", -1).to_list(length=50)
    analyses = await db["ats_analyses"].find({"user_id": uid}).sort("created_at", -1).to_list(length=30)

    total_resumes = len(resumes)
    scored_values = [a["overall_score"] for a in analyses if isinstance(a.get("overall_score"), (int, float))]
    if not scored_values:
        scored_values = [r["latest_ats_score"] for r in resumes if isinstance(r.get("latest_ats_score"), (int, float))]

    avg_ats_score = round(sum(scored_values) / len(scored_values), 1) if scored_values else None

    # Aggregate latest improvement suggestions
    suggestions: list[str] = []
    seen = set()
    for a in analyses[:5]:
        for s in a.get("result", {}).get("improvement_suggestions", []):
            if s not in seen:
                seen.add(s)
                suggestions.append(s)
    if not suggestions:
        suggestions = [
            "Create or upload your resume and run an ATS Score check against a target job description.",
            "Use strong action verbs and quantified achievements (%, ms, revenue, or user count) in every bullet.",
            "Keep your layout single-column with standard headings like Work Experience, Skills, and Education.",
        ]

    # Chart points (chronological)
    chart_data = [
        {
            "label": (a.get("job_title") or a.get("resume_title") or "Check")[:16],
            "score": a.get("overall_score", 0),
            "date": (a.get("created_at") or "")[:10],
        }
        for a in reversed(analyses[:10])
    ]

    recent_resumes = [
        {
            "id": str(r["_id"]),
            "title": r.get("title", "Untitled Resume"),
            "template_id": r.get("template_id", "modern-professional"),
            "latest_ats_score": r.get("latest_ats_score"),
            "version_count": r.get("version_count", 1),
            "updated_at": r.get("updated_at"),
        }
        for r in resumes[:5]
    ]

    return {
        "user": {
            "id": str(uid),
            "full_name": current_user.get("full_name", ""),
            "target_role": current_user.get("target_role", ""),
        },
        "stats": {
            "total_resumes": total_resumes,
            "average_ats_score": avg_ats_score,
            "total_analyses": len(analyses),
        },
        "recent_resumes": recent_resumes,
        "suggestions": suggestions[:5],
        "score_chart": chart_data,
    }
