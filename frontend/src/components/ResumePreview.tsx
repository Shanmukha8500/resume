import React from 'react';
import { RESUME_TEMPLATES, DEFAULT_SECTION_ORDER } from '../data/templates';
import type { ResumeData } from '../types';

interface ResumePreviewProps {
  data: ResumeData;
  templateId: string;
  printable?: boolean;
}

export const ResumePreview: React.FC<ResumePreviewProps> = ({
  data,
  templateId,
  printable = false,
}) => {
  const tpl = RESUME_TEMPLATES.find((t) => t.id === templateId) || RESUME_TEMPLATES[0];
  const p = data.personal_info;

  const order = Array.from(new Set([...(data.section_order || []), ...DEFAULT_SECTION_ORDER]));

  const contactItems = [
    p.email,
    p.phone,
    p.location,
    data.links.linkedin,
    data.links.github,
    data.links.portfolio,
  ].filter(Boolean);

  const skillGroups = [
    { label: 'Languages', items: data.skills.languages },
    { label: 'Frameworks & Libraries', items: data.skills.frameworks },
    { label: 'Databases', items: data.skills.databases },
    { label: 'Cloud & DevOps', items: data.skills.cloud },
    { label: 'Tools', items: data.skills.tools },
    { label: 'Core Competencies', items: data.skills.soft_skills },
  ].filter((g) => g.items.length > 0);

  const renderSectionHeader = (title: string) => (
    <div
      className={`mt-4 mb-1.5 pb-1 border-b text-[11px] font-bold tracking-wider ${
        tpl.uppercaseHeadings ? 'uppercase' : ''
      }`}
      style={{ color: tpl.accentColor, borderColor: tpl.accentColor }}
    >
      {title}
    </div>
  );

  return (
    <div
      id={printable ? 'printable-resume-sheet' : undefined}
      className={`bg-white text-slate-900 rounded-lg border border-slate-200 shadow-sm p-7 md:p-9 leading-relaxed text-[12.5px] ${tpl.fontClass}`}
    >
      {/* Header */}
      <header className={tpl.centerHeader ? 'text-center' : 'text-left'}>
        <h1 className="text-[22px] font-bold text-slate-950 tracking-tight">
          {p.full_name || 'Your Full Name'}
        </h1>
        {(p.target_role || p.headline) && (
          <p className="text-[13px] font-semibold mt-0.5" style={{ color: tpl.accentColor }}>
            {p.target_role || p.headline}
          </p>
        )}
        {contactItems.length > 0 && (
          <p className="text-[11.5px] text-slate-600 mt-1 break-words">
            {contactItems.join('  |  ')}
          </p>
        )}
      </header>

      {/* Ordered ATS Single-Column Sections */}
      {order.map((sec) => {
        if (sec === 'summary' && data.summary.trim()) {
          return (
            <section key={sec}>
              {renderSectionHeader('Professional Summary')}
              <p className="text-slate-800 whitespace-pre-line">{data.summary}</p>
            </section>
          );
        }

        if (sec === 'skills' && skillGroups.length > 0) {
          return (
            <section key={sec}>
              {renderSectionHeader('Technical Skills')}
              <div className="space-y-1">
                {skillGroups.map((g) => (
                  <p key={g.label} className="text-slate-800">
                    <strong className="text-slate-950">{g.label}:</strong> {g.items.join(', ')}
                  </p>
                ))}
              </div>
            </section>
          );
        }

        if (sec === 'experience' && data.experience.length > 0) {
          return (
            <section key={sec}>
              {renderSectionHeader('Work Experience')}
              <div className="space-y-2.5">
                {data.experience.map((exp, idx) => (
                  <div key={exp.id || idx}>
                    <div className="flex flex-wrap justify-between gap-2 font-semibold text-slate-950">
                      <span>
                        {exp.role || 'Role'}
                        {exp.company ? ` — ${exp.company}` : ''}
                        {exp.location ? `, ${exp.location}` : ''}
                      </span>
                      <span className="text-slate-600 font-normal text-[11.5px]">
                        {[exp.start_date, exp.current ? 'Present' : exp.end_date].filter(Boolean).join(' – ')}
                      </span>
                    </div>
                    {exp.bullets.filter((b) => b.trim()).length > 0 && (
                      <ul className="list-disc pl-5 mt-1 space-y-0.5 text-slate-800">
                        {exp.bullets.filter((b) => b.trim()).map((b, bi) => (
                          <li key={bi}>{b}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </section>
          );
        }

        if (sec === 'internships' && data.internships.length > 0) {
          return (
            <section key={sec}>
              {renderSectionHeader('Internships')}
              <div className="space-y-2.5">
                {data.internships.map((intern, idx) => (
                  <div key={intern.id || idx}>
                    <div className="flex flex-wrap justify-between gap-2 font-semibold text-slate-950">
                      <span>
                        {intern.role || 'Intern'}
                        {intern.company ? ` — ${intern.company}` : ''}
                        {intern.location ? `, ${intern.location}` : ''}
                      </span>
                      <span className="text-slate-600 font-normal text-[11.5px]">
                        {[intern.start_date, intern.end_date].filter(Boolean).join(' – ')}
                      </span>
                    </div>
                    {intern.bullets.filter((b) => b.trim()).length > 0 && (
                      <ul className="list-disc pl-5 mt-1 space-y-0.5 text-slate-800">
                        {intern.bullets.filter((b) => b.trim()).map((b, bi) => (
                          <li key={bi}>{b}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </section>
          );
        }

        if (sec === 'projects' && data.projects.length > 0) {
          return (
            <section key={sec}>
              {renderSectionHeader('Projects')}
              <div className="space-y-2.5">
                {data.projects.map((proj, idx) => (
                  <div key={proj.id || idx}>
                    <div className="flex flex-wrap justify-between gap-2 font-semibold text-slate-950">
                      <span>
                        {proj.name || 'Project'}
                        {proj.tech_stack.length > 0 ? (
                          <span className="font-normal text-slate-600"> ({proj.tech_stack.join(', ')})</span>
                        ) : null}
                      </span>
                      <span className="text-slate-600 font-normal text-[11.5px]">
                        {[proj.start_date, proj.end_date].filter(Boolean).join(' – ')}
                      </span>
                    </div>
                    {proj.link && <div className="text-[11px] text-blue-700 break-all">{proj.link}</div>}
                    {proj.bullets.filter((b) => b.trim()).length > 0 && (
                      <ul className="list-disc pl-5 mt-1 space-y-0.5 text-slate-800">
                        {proj.bullets.filter((b) => b.trim()).map((b, bi) => (
                          <li key={bi}>{b}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </section>
          );
        }

        if (sec === 'education' && data.education.length > 0) {
          return (
            <section key={sec}>
              {renderSectionHeader('Education')}
              <div className="space-y-2">
                {data.education.map((edu, idx) => (
                  <div key={edu.id || idx}>
                    <div className="flex flex-wrap justify-between gap-2 font-semibold text-slate-950">
                      <span>
                        {edu.degree}
                        {edu.institution ? ` — ${edu.institution}` : ''}
                      </span>
                      <span className="text-slate-600 font-normal text-[11.5px]">
                        {[edu.start_date, edu.end_date].filter(Boolean).join(' – ')}
                      </span>
                    </div>
                    {(edu.gpa || edu.coursework || edu.location) && (
                      <p className="text-[11.5px] text-slate-600">
                        {[
                          edu.location,
                          edu.gpa ? `GPA: ${edu.gpa}` : '',
                          edu.coursework ? `Coursework: ${edu.coursework}` : '',
                        ]
                          .filter(Boolean)
                          .join(' | ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          );
        }

        if (sec === 'certifications' && data.certifications.length > 0) {
          return (
            <section key={sec}>
              {renderSectionHeader('Certifications')}
              <ul className="list-disc pl-5 space-y-0.5 text-slate-800">
                {data.certifications.map((c, idx) => (
                  <li key={c.id || idx}>
                    <strong>{c.name}</strong>
                    {c.issuer ? ` — ${c.issuer}` : ''}
                    {c.date ? ` (${c.date})` : ''}
                    {c.credential_id ? ` · ID: ${c.credential_id}` : ''}
                  </li>
                ))}
              </ul>
            </section>
          );
        }

        if (sec === 'achievements' && data.achievements.length > 0) {
          return (
            <section key={sec}>
              {renderSectionHeader('Achievements')}
              <ul className="list-disc pl-5 space-y-0.5 text-slate-800">
                {data.achievements.map((a, idx) => (
                  <li key={a.id || idx}>
                    <strong>{a.title}</strong>
                    {a.issuer ? ` (${a.issuer}${a.date ? `, ${a.date}` : ''})` : ''}
                    {a.description ? ` — ${a.description}` : ''}
                  </li>
                ))}
              </ul>
            </section>
          );
        }

        if (sec === 'languages' && data.languages.length > 0) {
          return (
            <section key={sec}>
              {renderSectionHeader('Languages')}
              <p className="text-slate-800">
                {data.languages.filter((l) => l.name).map((l) => `${l.name} (${l.proficiency})`).join(', ')}
              </p>
            </section>
          );
        }

        if (sec === 'links') {
          const linksList = [
            data.links.website ? `Website: ${data.links.website}` : '',
            ...(data.links.custom_links || []).filter((c) => c.url).map((c) => `${c.label || 'Link'}: ${c.url}`),
          ].filter(Boolean);
          if (linksList.length === 0) return null;
          return (
            <section key={sec}>
              {renderSectionHeader('Relevant Links')}
              <p className="text-slate-800 break-all">{linksList.join(' | ')}</p>
            </section>
          );
        }

        return null;
      })}
    </div>
  );
};
