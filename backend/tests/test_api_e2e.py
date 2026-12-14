import io
import uuid
from fastapi.testclient import TestClient
from docx import Document
import pymupdf
from app.main import app


def run_e2e():
    unique_email = f"test_{uuid.uuid4().hex[:8]}@example.com"
    with TestClient(app) as client:
        # 1. Health
        r = client.get("/api/health")
        assert r.status_code == 200 and r.json()["ok"] is True

        # 2. Register
        r = client.post(
            "/api/auth/register",
            json={
                "full_name": "Test Engineer",
                "email": unique_email,
                "password": "Password123!",
                "experience_level": "mid",
                "target_role": "Backend Engineer",
            },
        )
        assert r.status_code == 201, r.text
        token = r.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # 3. Login + Me
        r = client.post("/api/auth/login", json={"email": unique_email, "password": "Password123!"})
        assert r.status_code == 200
        r = client.get("/api/auth/me", headers=headers)
        assert r.status_code == 200 and r.json()["user"]["email"] == unique_email

        # 4. Create Resume with all sections
        resume_payload = {
            "title": "Backend SWE Master",
            "template_id": "software-developer",
            "data": {
                "personal_info": {
                    "full_name": "Test Engineer",
                    "email": unique_email,
                    "phone": "+1 555-234-5678",
                    "location": "Austin, TX",
                    "target_role": "Backend Python Engineer",
                    "headline": "FastAPI · MongoDB · Docker",
                },
                "summary": "Backend Engineer experienced with Python, FastAPI, MongoDB, and Docker building scalable APIs.",
                "skills": {
                    "languages": ["Python", "SQL", "TypeScript"],
                    "frameworks": ["FastAPI", "React"],
                    "databases": ["MongoDB", "PostgreSQL", "Redis"],
                    "cloud": ["Docker", "AWS"],
                    "tools": ["Git", "Pytest"],
                    "soft_skills": ["System Design"],
                },
                "experience": [
                    {
                        "id": "exp1",
                        "company": "Acme Cloud",
                        "role": "Software Engineer",
                        "location": "Remote",
                        "start_date": "Jan 2023",
                        "end_date": "Present",
                        "current": True,
                        "bullets": [
                            "Engineered FastAPI microservices handling 10k req/min and reduced p95 latency by 38%.",
                            "Automated CI/CD pipelines with Docker and GitHub Actions.",
                        ],
                    }
                ],
                "education": [
                    {
                        "id": "edu1",
                        "degree": "B.S. Computer Science",
                        "institution": "State University",
                        "start_date": "2019",
                        "end_date": "2023",
                        "gpa": "3.8",
                    }
                ],
                "links": {"linkedin": "linkedin.com/in/test", "github": "github.com/test"},
            },
        }
        r = client.post("/api/resumes", json=resume_payload, headers=headers)
        assert r.status_code == 201, r.text
        resume_id = r.json()["resume"]["id"]

        # 5. Export PDF & DOCX and verify readable contents with PyMuPDF & python-docx
        pdf_res = client.get(f"/api/resumes/{resume_id}/export?format=pdf", headers=headers)
        assert pdf_res.status_code == 200
        pdf_doc = pymupdf.open(stream=pdf_res.content, filetype="pdf")
        pdf_text = "\n".join(page.get_text("text") for page in pdf_doc)
        pdf_doc.close()
        assert "Test Engineer" in pdf_text and "FastAPI" in pdf_text

        docx_res = client.get(f"/api/resumes/{resume_id}/export?format=docx", headers=headers)
        assert docx_res.status_code == 200
        d = Document(io.BytesIO(docx_res.content))
        docx_text = "\n".join(p.text for p in d.paragraphs)
        assert "Test Engineer" in docx_text and "Acme Cloud" in docx_text

        # 6. Upload existing DOCX into resume builder
        r = client.post(
            "/api/resumes/upload",
            headers=headers,
            files={"file": ("uploaded.docx", docx_res.content, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
        )
        assert r.status_code == 201, r.text
        uploaded_resume_id = r.json()["resume"]["id"]

        # 7. ATS Score Analyzer (saved + uploaded PDF)
        jd_text = (
            "We are hiring a Backend Python Engineer skilled in Python, FastAPI, MongoDB, PostgreSQL, "
            "Docker, AWS, REST APIs, Redis, and unit testing with pytest."
        )
        r = client.post(
            "/api/ats/analyze-saved",
            json={"resume_id": resume_id, "job_title": "Backend Python Engineer", "job_description": jd_text},
            headers=headers,
        )
        assert r.status_code == 200, r.text
        assert r.json()["analysis"]["overall_score"] >= 60

        r = client.post(
            "/api/ats/analyze-upload",
            headers=headers,
            data={"job_title": "Backend Python Engineer", "job_description": jd_text},
            files={"file": ("test.pdf", pdf_res.content, "application/pdf")},
        )
        assert r.status_code == 200, r.text

        # 8. AI Content Assistant + Job Matcher + Save Tailored Copy
        r = client.post(
            "/api/ai/generate",
            json={"action": "bullets", "input_text": "Built python api and sped up database queries by 30%", "target_role": "Backend Engineer"},
            headers=headers,
        )
        assert r.status_code == 200 and len(r.json()["bullets"]) >= 1

        r = client.post(
            "/api/ai/job-match",
            json={"resume_id": resume_id, "job_title": "Backend Python Engineer", "company_name": "TechCo", "job_description": jd_text},
            headers=headers,
        )
        assert r.status_code == 200, r.text
        match_data = r.json()["match"]

        r = client.post(
            "/api/ai/save-tailored",
            json={
                "source_resume_id": resume_id,
                "new_title": "Backend Engineer - TechCo",
                "tailored_summary": match_data["customized_summary"],
                "suggested_bullets": match_data["job_specific_bullets"],
                "added_skills": [],
                "job_title": "Backend Python Engineer",
            },
            headers=headers,
        )
        assert r.status_code == 201, r.text
        tailored_id = r.json()["resume"]["id"]

        # 9. Duplicate, Rename, Versions, Dashboard, Forgot/Reset Password, Cleanup
        r = client.post(f"/api/resumes/{resume_id}/duplicate", headers=headers)
        assert r.status_code == 201
        dup_id = r.json()["resume"]["id"]

        r = client.patch(f"/api/resumes/{dup_id}/rename", json={"title": "Renamed Resume"}, headers=headers)
        assert r.status_code == 200 and r.json()["resume"]["title"] == "Renamed Resume"

        r = client.get(f"/api/resumes/{resume_id}/versions", headers=headers)
        assert r.status_code == 200 and len(r.json()["versions"]) >= 1

        r = client.get("/api/dashboard", headers=headers)
        assert r.status_code == 200 and r.json()["stats"]["total_resumes"] >= 3

        # Forgot & reset password
        r = client.post("/api/auth/forgot-password", json={"email": unique_email})
        assert r.status_code == 200 and r.json().get("dev_reset_token")
        reset_tok = r.json()["dev_reset_token"]
        r = client.post(
            "/api/auth/reset-password",
            json={"email": unique_email, "reset_token": reset_tok, "new_password": "NewPassword456!"},
        )
        assert r.status_code == 200

        # Cleanup test resumes
        for rid in [resume_id, uploaded_resume_id, tailored_id, dup_id]:
            client.delete(f"/api/resumes/{rid}", headers=headers)

    print("ALL E2E API, MONGODB, AI, ATS, PDF & DOCX TESTS PASSED!")


if __name__ == "__main__":
    run_e2e()
