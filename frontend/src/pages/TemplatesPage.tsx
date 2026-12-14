import React, { useEffect, useState } from 'react';
import { LayoutTemplate, Check, ArrowRight } from 'lucide-react';
import { RESUME_TEMPLATES } from '../data/templates';
import { resumesApi } from '../services/api';
import { ResumePreview } from '../components/ResumePreview';
import type { ResumeData, ResumeRecord } from '../types';

interface TemplatesPageProps {
  onUseTemplate: (templateId: string, resumeId: string | null) => void;
}

const SAMPLE_DATA: ResumeData = {
  personal_info: {
    full_name: 'Aarav Mehta',
    email: 'aarav.mehta@example.com',
    phone: '+91 98765 43210',
    location: 'Bengaluru, India',
    target_role: 'Full-Stack Software Engineer',
    headline: 'Python · FastAPI · React · MongoDB',
  },
  summary:
    'Full-Stack Software Engineer with experience building scalable REST APIs and responsive React applications. Focused on clean architecture, automated testing, and measurable performance improvements.',
  education: [
    {
      id: 'e1',
      degree: 'B.Tech in Computer Science & Engineering',
      institution: 'National Institute of Technology',
      location: 'India',
      start_date: '2020',
      end_date: '2024',
      gpa: '8.9 / 10',
      coursework: 'Data Structures, DBMS, Operating Systems, Distributed Systems',
    },
  ],
  skills: {
    languages: ['Python', 'TypeScript', 'JavaScript', 'SQL'],
    frameworks: ['React', 'FastAPI', 'Tailwind CSS', 'Node.js'],
    databases: ['MongoDB', 'PostgreSQL', 'Redis'],
    cloud: ['Docker', 'AWS', 'GitHub Actions'],
    tools: ['Git', 'Pytest', 'Postman'],
    soft_skills: ['System Design', 'Agile Collaboration'],
  },
  experience: [
    {
      id: 'ex1',
      company: 'CloudPulse Tech',
      role: 'Software Engineer',
      location: 'Bengaluru',
      start_date: 'Jun 2024',
      end_date: 'Present',
      current: true,
      bullets: [
        'Engineered FastAPI microservices with MongoDB indexing, cutting p95 API latency by 42%.',
        'Built reusable React + TypeScript analytics views serving 18,000+ monthly active users.',
      ],
    },
  ],
  internships: [],
  projects: [
    {
      id: 'p1',
      name: 'SmartQueue Task Orchestrator',
      role: 'Creator',
      tech_stack: ['Python', 'Redis', 'React'],
      link: 'https://github.com/example/smartqueue',
      start_date: '2023',
      end_date: '2024',
      bullets: ['Designed a distributed worker queue processing 5,000+ background jobs daily with retry telemetry.'],
    },
  ],
  certifications: [
    { id: 'c1', name: 'AWS Certified Cloud Practitioner', issuer: 'Amazon Web Services', date: '2024', credential_id: '', url: '' },
  ],
  achievements: [
    { id: 'a1', title: 'National Hackathon Top 5 Finalist', issuer: 'TechFest', date: '2023', description: 'Built an accessible document parser in 36 hours.' },
  ],
  languages: [{ id: 'l1', name: 'English', proficiency: 'Fluent' }],
  links: {
    linkedin: 'linkedin.com/in/aaravmehta',
    github: 'github.com/aaravmehta',
    portfolio: '',
    website: '',
    custom_links: [],
  },
  section_order: ['summary', 'skills', 'experience', 'projects', 'education', 'certifications', 'achievements', 'languages'],
};

export const TemplatesPage: React.FC<TemplatesPageProps> = ({ onUseTemplate }) => {
  const [selectedTpl, setSelectedTpl] = useState(RESUME_TEMPLATES[0].id);
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState<string>('');

  useEffect(() => {
    resumesApi.list().then((res) => {
      setResumes(res.resumes);
      if (res.resumes[0]) setSelectedResumeId(res.resumes[0].id);
    });
  }, []);

  const activeResume = resumes.find((r) => r.id === selectedResumeId);
  const previewData = activeResume ? activeResume.data : SAMPLE_DATA;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F172A] flex items-center gap-2">
            <LayoutTemplate className="w-6 h-6 text-[#2563EB]" />
            <span>ATS-Friendly Resume Templates</span>
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            6 single-column, ATS-parseable templates. Switch templates anytime without losing your resume data.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {resumes.length > 0 && (
            <select
              value={selectedResumeId}
              onChange={(e) => setSelectedResumeId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            >
              <option value="">Preview with Sample Data</option>
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  Preview: {r.title}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => onUseTemplate(selectedTpl, selectedResumeId || null)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold"
          >
            <span>Use This Template</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-5 grid sm:grid-cols-2 xl:grid-cols-1 gap-3">
          {RESUME_TEMPLATES.map((tpl) => {
            const active = selectedTpl === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setSelectedTpl(tpl.id)}
                className={`text-left p-4 rounded-2xl border transition-all ${
                  active
                    ? 'bg-blue-50/70 border-[#2563EB] ring-2 ring-blue-500/20'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">{tpl.name}</span>
                  {active ? (
                    <span className="w-5 h-5 rounded-full bg-[#2563EB] text-white flex items-center justify-center">
                      <Check className="w-3 h-3" />
                    </span>
                  ) : (
                    <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                      {tpl.audience}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{tpl.description}</p>
              </button>
            );
          })}
        </div>

        <div className="xl:col-span-7">
          <ResumePreview data={previewData} templateId={selectedTpl} />
        </div>
      </div>
    </div>
  );
};
