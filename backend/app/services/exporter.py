import io
from xml.sax.saxutils import escape
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from reportlab.lib import colors
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import HRFlowable, Paragraph, SimpleDocTemplate, Spacer
from app.schemas.resume import DEFAULT_SECTION_ORDER, ResumeData

TEMPLATE_STYLES = {
    "modern-professional": {
        "accent": "#2563EB",
        "font": "Helvetica",
        "heading_upper": True,
        "center_header": False,
    },
    "classic-ats": {
        "accent": "#0F172A",
        "font": "Times-Roman",
        "heading_upper": True,
        "center_header": True,
    },
    "minimalist": {
        "accent": "#334155",
        "font": "Helvetica",
        "heading_upper": False,
        "center_header": False,
    },
    "software-developer": {
        "accent": "#1D4ED8",
        "font": "Helvetica",
        "heading_upper": True,
        "center_header": False,
    },
    "engineering-fresher": {
        "accent": "#0284C7",
        "font": "Helvetica",
        "heading_upper": True,
        "center_header": True,
    },
    "experienced-professional": {
        "accent": "#0F172A",
        "font": "Times-Roman",
        "heading_upper": True,
        "center_header": False,
    },
}

SECTION_TITLES = {
    "summary": "Professional Summary",
    "skills": "Technical Skills",
    "experience": "Work Experience",
    "internships": "Internships",
    "projects": "Projects",
    "education": "Education",
    "certifications": "Certifications",
    "achievements": "Achievements",
    "languages": "Languages",
    "links": "Relevant Links",
}


def _hex_to_rgb(hex_color: str) -> RGBColor:
    h = hex_color.lstrip("#")
    return RGBColor(int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def _ordered_sections(data: ResumeData) -> list[str]:
    seen = set()
    order = []
    for key in (data.section_order or DEFAULT_SECTION_ORDER):
        if key in SECTION_TITLES and key not in seen:
            order.append(key)
            seen.add(key)
    for key in DEFAULT_SECTION_ORDER:
        if key not in seen:
            order.append(key)
    return order


def generate_pdf_bytes(data: ResumeData, template_id: str = "modern-professional") -> bytes:
    cfg = TEMPLATE_STYLES.get(template_id, TEMPLATE_STYLES["modern-professional"])
    accent = colors.HexColor(cfg["accent"])
    font_regular = cfg["font"]
    font_bold = "Times-Bold" if font_regular == "Times-Roman" else "Helvetica-Bold"
    align = 1 if cfg["center_header"] else 0

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=LETTER,
        leftMargin=0.6 * inch,
        rightMargin=0.6 * inch,
        topMargin=0.55 * inch,
        bottomMargin=0.55 * inch,
        title=f"{data.personal_info.full_name or 'Resume'}",
    )

    base_styles = getSampleStyleSheet()
    name_style = ParagraphStyle(
        "NameStyle",
        parent=base_styles["Normal"],
        fontName=font_bold,
        fontSize=18,
        leading=22,
        textColor=colors.HexColor("#0F172A"),
        alignment=align,
        spaceAfter=2,
    )
    role_style = ParagraphStyle(
        "RoleStyle",
        parent=base_styles["Normal"],
        fontName=font_bold,
        fontSize=10.5,
        leading=14,
        textColor=accent,
        alignment=align,
        spaceAfter=3,
    )
    contact_style = ParagraphStyle(
        "ContactStyle",
        parent=base_styles["Normal"],
        fontName=font_regular,
        fontSize=9.2,
        leading=13,
        textColor=colors.HexColor("#334155"),
        alignment=align,
        spaceAfter=8,
    )
    heading_style = ParagraphStyle(
        "SectionHeading",
        parent=base_styles["Normal"],
        fontName=font_bold,
        fontSize=11,
        leading=14,
        textColor=accent,
        spaceBefore=8,
        spaceAfter=3,
    )
    subheading_style = ParagraphStyle(
        "SubHeading",
        parent=base_styles["Normal"],
        fontName=font_bold,
        fontSize=10,
        leading=13.5,
        textColor=colors.HexColor("#0F172A"),
        spaceBefore=4,
        spaceAfter=1,
    )
    body_style = ParagraphStyle(
        "BodyText",
        parent=base_styles["Normal"],
        fontName=font_regular,
        fontSize=9.6,
        leading=13.2,
        textColor=colors.HexColor("#1E293B"),
        spaceAfter=2,
    )
    bullet_style = ParagraphStyle(
        "BulletText",
        parent=body_style,
        leftIndent=14,
        firstLineIndent=-9,
        spaceAfter=2,
    )

    story: list = []
    p = data.personal_info
    story.append(Paragraph(escape(p.full_name or "Your Name"), name_style))
    if p.target_role or p.headline:
        story.append(Paragraph(escape(p.target_role or p.headline), role_style))

    contact_parts = list(filter(None, [p.email, p.phone, p.location]))
    link_parts = list(filter(None, [data.links.linkedin, data.links.github, data.links.portfolio]))
    if contact_parts or link_parts:
        story.append(Paragraph(escape("  |  ".join(contact_parts + link_parts)), contact_style))

    def add_section_header(title: str) -> None:
        label = title.upper() if cfg["heading_upper"] else title
        story.append(Paragraph(escape(label), heading_style))
        story.append(HRFlowable(width="100%", thickness=0.8, color=accent, spaceAfter=5))

    for sec in _ordered_sections(data):
        if sec == "summary" and data.summary.strip():
            add_section_header(SECTION_TITLES["summary"])
            story.append(Paragraph(escape(data.summary.strip()), body_style))

        elif sec == "skills":
            skill_rows = [
                ("Languages", data.skills.languages),
                ("Frameworks & Libraries", data.skills.frameworks),
                ("Databases", data.skills.databases),
                ("Cloud & DevOps", data.skills.cloud),
                ("Tools", data.skills.tools),
                ("Core Competencies", data.skills.soft_skills),
            ]
            non_empty = [(lbl, vals) for lbl, vals in skill_rows if vals]
            if non_empty:
                add_section_header(SECTION_TITLES["skills"])
                for lbl, vals in non_empty:
                    story.append(Paragraph(f"<b>{escape(lbl)}:</b> {escape(', '.join(vals))}", body_style))

        elif sec == "experience" and data.experience:
            add_section_header(SECTION_TITLES["experience"])
            for exp in data.experience:
                dates = f"{exp.start_date} – {'Present' if exp.current else exp.end_date}".strip(" –")
                title_line = " | ".join(filter(None, [exp.role, exp.company, exp.location, dates]))
                story.append(Paragraph(escape(title_line), subheading_style))
                for b in exp.bullets:
                    if b.strip():
                        story.append(Paragraph(f"•  {escape(b.strip())}", bullet_style))

        elif sec == "internships" and data.internships:
            add_section_header(SECTION_TITLES["internships"])
            for intern in data.internships:
                dates = f"{intern.start_date} – {intern.end_date}".strip(" –")
                title_line = " | ".join(filter(None, [intern.role, intern.company, intern.location, dates]))
                story.append(Paragraph(escape(title_line), subheading_style))
                for b in intern.bullets:
                    if b.strip():
                        story.append(Paragraph(f"•  {escape(b.strip())}", bullet_style))

        elif sec == "projects" and data.projects:
            add_section_header(SECTION_TITLES["projects"])
            for proj in data.projects:
                stack = f" ({', '.join(proj.tech_stack)})" if proj.tech_stack else ""
                dates = f"{proj.start_date} – {proj.end_date}".strip(" –")
                header_txt = " | ".join(filter(None, [f"{proj.name}{stack}", proj.role, dates, proj.link]))
                story.append(Paragraph(escape(header_txt), subheading_style))
                for b in proj.bullets:
                    if b.strip():
                        story.append(Paragraph(f"•  {escape(b.strip())}", bullet_style))

        elif sec == "education" and data.education:
            add_section_header(SECTION_TITLES["education"])
            for edu in data.education:
                dates = f"{edu.start_date} – {edu.end_date}".strip(" –")
                line = " | ".join(filter(None, [edu.degree, edu.institution, edu.location, dates]))
                story.append(Paragraph(escape(line), subheading_style))
                details = list(filter(None, [f"GPA: {edu.gpa}" if edu.gpa else "", f"Coursework: {edu.coursework}" if edu.coursework else ""]))
                if details:
                    story.append(Paragraph(escape(" | ".join(details)), body_style))

        elif sec == "certifications" and data.certifications:
            add_section_header(SECTION_TITLES["certifications"])
            for cert in data.certifications:
                txt = " | ".join(filter(None, [cert.name, cert.issuer, cert.date, cert.credential_id]))
                story.append(Paragraph(f"•  {escape(txt)}", bullet_style))

        elif sec == "achievements" and data.achievements:
            add_section_header(SECTION_TITLES["achievements"])
            for ach in data.achievements:
                txt = " — ".join(filter(None, [ach.title, ach.issuer, ach.date, ach.description]))
                story.append(Paragraph(f"•  {escape(txt)}", bullet_style))

        elif sec == "languages" and data.languages:
            add_section_header(SECTION_TITLES["languages"])
            txt = ", ".join(f"{l.name} ({l.proficiency})" for l in data.languages if l.name)
            if txt:
                story.append(Paragraph(escape(txt), body_style))

        elif sec == "links":
            extra = [f"{c.get('label', 'Link')}: {c.get('url', '')}" for c in data.links.custom_links if c.get("url")]
            all_l = list(filter(None, [
                f"LinkedIn: {data.links.linkedin}" if data.links.linkedin else "",
                f"GitHub: {data.links.github}" if data.links.github else "",
                f"Portfolio: {data.links.portfolio}" if data.links.portfolio else "",
                f"Website: {data.links.website}" if data.links.website else "",
                *extra,
            ]))
            if all_l:
                add_section_header(SECTION_TITLES["links"])
                for l_item in all_l:
                    story.append(Paragraph(escape(l_item), body_style))

    story.append(Spacer(1, 4))
    doc.build(story)
    return buffer.getvalue()


def generate_docx_bytes(data: ResumeData, template_id: str = "modern-professional") -> bytes:
    cfg = TEMPLATE_STYLES.get(template_id, TEMPLATE_STYLES["modern-professional"])
    accent_rgb = _hex_to_rgb(cfg["accent"])
    font_name = "Georgia" if cfg["font"] == "Times-Roman" else "Calibri"

    document = Document()
    for section in document.sections:
        section.top_margin = Inches(0.55)
        section.bottom_margin = Inches(0.55)
        section.left_margin = Inches(0.65)
        section.right_margin = Inches(0.65)

    normal_style = document.styles["Normal"]
    normal_style.font.name = font_name
    normal_style.font.size = Pt(10)

    p = data.personal_info
    name_p = document.add_paragraph()
    if cfg["center_header"]:
        name_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    name_p.paragraph_format.space_after = Pt(2)
    name_run = name_p.add_run(p.full_name or "Your Name")
    name_run.bold = True
    name_run.font.size = Pt(18)
    name_run.font.color.rgb = RGBColor(15, 23, 42)

    if p.target_role or p.headline:
        role_p = document.add_paragraph()
        if cfg["center_header"]:
            role_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        role_p.paragraph_format.space_after = Pt(2)
        rr = role_p.add_run(p.target_role or p.headline)
        rr.bold = True
        rr.font.size = Pt(10.5)
        rr.font.color.rgb = accent_rgb

    contact_parts = list(filter(None, [p.email, p.phone, p.location, data.links.linkedin, data.links.github, data.links.portfolio]))
    if contact_parts:
        cp = document.add_paragraph(" | ".join(contact_parts))
        if cfg["center_header"]:
            cp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        cp.paragraph_format.space_after = Pt(8)

    def add_heading(title: str) -> None:
        hp = document.add_paragraph()
        hp.paragraph_format.space_before = Pt(8)
        hp.paragraph_format.space_after = Pt(3)
        run = hp.add_run(title.upper() if cfg["heading_upper"] else title)
        run.bold = True
        run.font.size = Pt(11)
        run.font.color.rgb = accent_rgb

    def add_bullet(text: str) -> None:
        bp = document.add_paragraph(style="List Bullet")
        bp.paragraph_format.space_after = Pt(2)
        bp.add_run(text)

    for sec in _ordered_sections(data):
        if sec == "summary" and data.summary.strip():
            add_heading(SECTION_TITLES["summary"])
            document.add_paragraph(data.summary.strip())

        elif sec == "skills":
            skill_rows = [
                ("Languages", data.skills.languages),
                ("Frameworks & Libraries", data.skills.frameworks),
                ("Databases", data.skills.databases),
                ("Cloud & DevOps", data.skills.cloud),
                ("Tools", data.skills.tools),
                ("Core Competencies", data.skills.soft_skills),
            ]
            non_empty = [(lbl, vals) for lbl, vals in skill_rows if vals]
            if non_empty:
                add_heading(SECTION_TITLES["skills"])
                for lbl, vals in non_empty:
                    sp = document.add_paragraph()
                    sp.paragraph_format.space_after = Pt(2)
                    r1 = sp.add_run(f"{lbl}: ")
                    r1.bold = True
                    sp.add_run(", ".join(vals))

        elif sec == "experience" and data.experience:
            add_heading(SECTION_TITLES["experience"])
            for exp in data.experience:
                dates = f"{exp.start_date} – {'Present' if exp.current else exp.end_date}".strip(" –")
                ep = document.add_paragraph()
                ep.paragraph_format.space_before = Pt(4)
                ep.paragraph_format.space_after = Pt(2)
                r = ep.add_run(" | ".join(filter(None, [exp.role, exp.company, exp.location, dates])))
                r.bold = True
                for b in exp.bullets:
                    if b.strip():
                        add_bullet(b.strip())

        elif sec == "internships" and data.internships:
            add_heading(SECTION_TITLES["internships"])
            for intern in data.internships:
                dates = f"{intern.start_date} – {intern.end_date}".strip(" –")
                ep = document.add_paragraph()
                ep.paragraph_format.space_before = Pt(4)
                ep.paragraph_format.space_after = Pt(2)
                r = ep.add_run(" | ".join(filter(None, [intern.role, intern.company, intern.location, dates])))
                r.bold = True
                for b in intern.bullets:
                    if b.strip():
                        add_bullet(b.strip())

        elif sec == "projects" and data.projects:
            add_heading(SECTION_TITLES["projects"])
            for proj in data.projects:
                stack = f" ({', '.join(proj.tech_stack)})" if proj.tech_stack else ""
                dates = f"{proj.start_date} – {proj.end_date}".strip(" –")
                pp = document.add_paragraph()
                pp.paragraph_format.space_before = Pt(4)
                pp.paragraph_format.space_after = Pt(2)
                r = pp.add_run(" | ".join(filter(None, [f"{proj.name}{stack}", proj.role, dates, proj.link])))
                r.bold = True
                for b in proj.bullets:
                    if b.strip():
                        add_bullet(b.strip())

        elif sec == "education" and data.education:
            add_heading(SECTION_TITLES["education"])
            for edu in data.education:
                dates = f"{edu.start_date} – {edu.end_date}".strip(" –")
                ep = document.add_paragraph()
                ep.paragraph_format.space_after = Pt(2)
                r = ep.add_run(" | ".join(filter(None, [edu.degree, edu.institution, edu.location, dates])))
                r.bold = True
                details = list(filter(None, [f"GPA: {edu.gpa}" if edu.gpa else "", f"Coursework: {edu.coursework}" if edu.coursework else ""]))
                if details:
                    document.add_paragraph(" | ".join(details))

        elif sec == "certifications" and data.certifications:
            add_heading(SECTION_TITLES["certifications"])
            for cert in data.certifications:
                add_bullet(" | ".join(filter(None, [cert.name, cert.issuer, cert.date, cert.credential_id])))

        elif sec == "achievements" and data.achievements:
            add_heading(SECTION_TITLES["achievements"])
            for ach in data.achievements:
                add_bullet(" — ".join(filter(None, [ach.title, ach.issuer, ach.date, ach.description])))

        elif sec == "languages" and data.languages:
            add_heading(SECTION_TITLES["languages"])
            txt = ", ".join(f"{l.name} ({l.proficiency})" for l in data.languages if l.name)
            if txt:
                document.add_paragraph(txt)

        elif sec == "links":
            extra = [f"{c.get('label', 'Link')}: {c.get('url', '')}" for c in data.links.custom_links if c.get("url")]
            all_l = list(filter(None, [
                f"LinkedIn: {data.links.linkedin}" if data.links.linkedin else "",
                f"GitHub: {data.links.github}" if data.links.github else "",
                f"Portfolio: {data.links.portfolio}" if data.links.portfolio else "",
                f"Website: {data.links.website}" if data.links.website else "",
                *extra,
            ]))
            if all_l:
                add_heading(SECTION_TITLES["links"])
                for l_item in all_l:
                    document.add_paragraph(l_item)

    out = io.BytesIO()
    document.save(out)
    return out.getvalue()
