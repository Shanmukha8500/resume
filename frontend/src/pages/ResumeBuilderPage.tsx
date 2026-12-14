import React, { useEffect, useState } from 'react';
import {
  Save,
  FileDown,
  Printer,
  Sparkles,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  Check,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { aiApi, resumesApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { createEmptyResumeData, DEFAULT_SECTION_ORDER, RESUME_TEMPLATES } from '../data/templates';
import { ResumePreview } from '../components/ResumePreview';
import type { ResumeData, ResumeRecord } from '../types';

interface ResumeBuilderPageProps {
  activeResumeId: string | null;
  initialTemplateId?: string;
  onResumeSaved: (resume: ResumeRecord) => void;
}

const BUILDER_STEPS = [
  { key: 'personal', label: '1. Personal' },
  { key: 'summary', label: '2. Summary' },
  { key: 'education', label: '3. Education' },
  { key: 'skills', label: '4. Skills' },
  { key: 'experience', label: '5. Experience' },
  { key: 'internships', label: '6. Internships' },
  { key: 'projects', label: '7. Projects' },
  { key: 'certifications', label: '8. Certifications' },
  { key: 'achievements', label: '9. Achievements' },
  { key: 'languages', label: '10. Languages' },
  { key: 'links', label: '11. Links & Order' },
] as const;

type StepKey = (typeof BUILDER_STEPS)[number]['key'];

const uid = () => Math.random().toString(36).slice(2, 10);

export const ResumeBuilderPage: React.FC<ResumeBuilderPageProps> = ({
  activeResumeId,
  initialTemplateId,
  onResumeSaved,
}) => {
  const { user } = useAuth();
  const [resumeId, setResumeId] = useState<string | null>(activeResumeId);
  const [title, setTitle] = useState('My ATS Resume');
  const [templateId, setTemplateId] = useState(
    initialTemplateId || user?.settings?.default_template || 'modern-professional'
  );
  const [data, setData] = useState<ResumeData>(() =>
    createEmptyResumeData(user?.full_name || '', user?.email || '', user?.target_role || '')
  );
  const [step, setStep] = useState<StepKey>('personal');
  const [changeNote, setChangeNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState<'pdf' | 'docx' | null>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aiBusyKey, setAiBusyKey] = useState<string | null>(null);
  const [aiPreview, setAiPreview] = useState<{
    target: string;
    resultText: string;
    bullets: string[];
    skills: string[];
    notes: string;
    applyFn: (editedText: string) => void;
    regenFn: () => void;
  } | null>(null);

  useEffect(() => {
    if (!activeResumeId) {
      setResumeId(null);
      setTitle('My ATS Resume');
      setTemplateId(initialTemplateId || user?.settings?.default_template || 'modern-professional');
      setData(createEmptyResumeData(user?.full_name || '', user?.email || '', user?.target_role || ''));
      return;
    }

    setLoading(true);
    resumesApi
      .get(activeResumeId)
      .then((res) => {
        setResumeId(res.resume.id);
        setTitle(res.resume.title);
        setTemplateId(initialTemplateId || res.resume.template_id);
        setData(res.resume.data);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load resume.'))
      .finally(() => setLoading(false));
  }, [activeResumeId, initialTemplateId]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const handleSave = async (): Promise<ResumeRecord | null> => {
    setSaving(true);
    setError(null);
    try {
      if (resumeId) {
        const res = await resumesApi.update(resumeId, {
          title,
          template_id: templateId,
          data,
          change_note: changeNote.trim() || 'Updated resume in builder',
          save_version: true,
        });
        setChangeNote('');
        onResumeSaved(res.resume);
        showToast(`Saved "${res.resume.title}" (v${res.resume.version_count})`);
        return res.resume;
      } else {
        const res = await resumesApi.create({
          title,
          template_id: templateId,
          data,
          change_note: changeNote.trim() || 'Initial draft',
        });
        setResumeId(res.resume.id);
        setChangeNote('');
        onResumeSaved(res.resume);
        showToast(`Created "${res.resume.title}"`);
        return res.resume;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async (fmt: 'pdf' | 'docx') => {
    setExporting(fmt);
    setError(null);
    try {
      let currentId = resumeId;
      if (!currentId) {
        const created = await handleSave();
        if (!created) return;
        currentId = created.id;
      } else {
        await resumesApi.update(currentId, {
          title,
          template_id: templateId,
          data,
          save_version: false,
        });
      }
      const safeFile = title.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'resume';
      await resumesApi.downloadExport(currentId, fmt, templateId, safeFile);
      showToast(`Downloaded ${fmt.toUpperCase()} file`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(null);
    }
  };

  const runAiAssist = async (
    key: string,
    action: 'summary' | 'bullets' | 'grammar' | 'achievements' | 'skills' | 'project' | 'experience',
    inputText: string,
    applyFn: (editedText: string, bullets: string[], skills: string[]) => void,
    extraContext: Record<string, unknown> = {}
  ) => {
    setAiBusyKey(key);
    setError(null);
    try {
      const res = await aiApi.generate({
        action,
        input_text: inputText,
        target_role: data.personal_info.target_role,
        tone: user?.settings?.preferred_ai_tone || 'concise-impact',
        context: extraContext,
      });
      setAiPreview({
        target: key,
        resultText: res.result_text,
        bullets: res.bullets,
        skills: res.suggested_skills,
        notes: res.notes,
        applyFn: (edited) => {
          const parsedBullets = edited
            .split('\n')
            .map((l) => l.replace(/^[•\-*\s]+/, '').trim())
            .filter(Boolean);
          applyFn(edited, parsedBullets, res.suggested_skills);
          setAiPreview(null);
        },
        regenFn: () => runAiAssist(key, action, inputText, applyFn, extraContext),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI generation failed.');
    } finally {
      setAiBusyKey(null);
    }
  };

  const moveSectionOrder = (secKey: string, dir: -1 | 1) => {
    const current = Array.from(new Set([...(data.section_order || []), ...DEFAULT_SECTION_ORDER]));
    const idx = current.indexOf(secKey);
    const swapIdx = idx + dir;
    if (idx < 0 || swapIdx < 0 || swapIdx >= current.length) return;
    [current[idx], current[swapIdx]] = [current[swapIdx], current[idx]];
    setData({ ...data, section_order: current });
  };

  const stepIndex = BUILDER_STEPS.findIndex((s) => s.key === step);

  if (loading) {
    return <div className="py-12 text-center text-slate-500">Loading resume editor...</div>;
  }

  return (
    <div className="space-y-4">
      {/* Top Action Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Resume Title"
            className="font-bold text-slate-900 text-base px-3 py-1.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2563EB] min-w-[200px]"
          />
          <select
            value={templateId}
            onChange={(e) => setTemplateId(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 bg-slate-50"
            aria-label="Select Resume Template"
          >
            {RESUME_TEMPLATES.map((t) => (
              <option key={t.id} value={t.id}>
                Template: {t.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleExport('pdf')}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-sm font-semibold"
          >
            <FileDown className="w-4 h-4" />
            <span>{exporting === 'pdf' ? 'PDF...' : 'PDF'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleExport('docx')}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold"
          >
            <FileDown className="w-4 h-4" />
            <span>{exporting === 'docx' ? 'DOCX...' : 'DOCX'}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold"
          >
            <Printer className="w-4 h-4" />
            <span className="hidden sm:inline">Print</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800 font-medium">
          {toast}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Stepper Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2 shadow-sm flex items-center gap-1.5 overflow-x-auto">
        {BUILDER_STEPS.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => setStep(s.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              step === s.key
                ? 'bg-[#2563EB] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Main Split Editor + Live Preview */}
      <div className="grid xl:grid-cols-12 gap-6 items-start">
        {/* Left Editor */}
        <div className="xl:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
          {/* AI Suggestion Drawer */}
          {aiPreview && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2563EB] uppercase">
                  <Sparkles className="w-3.5 h-3.5" /> AI Suggestion (Editable)
                </span>
                <button
                  type="button"
                  onClick={aiPreview.regenFn}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Regenerate
                </button>
              </div>
              <textarea
                rows={4}
                value={aiPreview.resultText}
                onChange={(e) => setAiPreview({ ...aiPreview, resultText: e.target.value })}
                className="w-full rounded-lg border border-blue-200 bg-white p-2.5 text-sm"
              />
              {aiPreview.notes && <p className="text-xs text-slate-600">{aiPreview.notes}</p>}
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setAiPreview(null)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-white"
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={() => aiPreview.applyFn(aiPreview.resultText)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold"
                >
                  <Check className="w-3.5 h-3.5" /> Apply to Resume
                </button>
              </div>
            </div>
          )}

          {/* STEP 1: PERSONAL INFO */}
          {step === 'personal' && (
            <div className="space-y-4">
              <h2 className="font-bold text-lg text-[#0F172A]">Personal Information</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Full Name</label>
                  <input
                    type="text"
                    value={data.personal_info.full_name}
                    onChange={(e) =>
                      setData({ ...data, personal_info: { ...data.personal_info, full_name: e.target.value } })
                    }
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Target Job Title</label>
                  <input
                    type="text"
                    value={data.personal_info.target_role}
                    onChange={(e) =>
                      setData({ ...data, personal_info: { ...data.personal_info, target_role: e.target.value } })
                    }
                    placeholder="e.g. Full-Stack Software Engineer"
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Email</label>
                  <input
                    type="email"
                    value={data.personal_info.email}
                    onChange={(e) =>
                      setData({ ...data, personal_info: { ...data.personal_info, email: e.target.value } })
                    }
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Phone</label>
                  <input
                    type="text"
                    value={data.personal_info.phone}
                    onChange={(e) =>
                      setData({ ...data, personal_info: { ...data.personal_info, phone: e.target.value } })
                    }
                    placeholder="+1 (555) 123-4567"
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-600">Location</label>
                  <input
                    type="text"
                    value={data.personal_info.location}
                    onChange={(e) =>
                      setData({ ...data, personal_info: { ...data.personal_info, location: e.target.value } })
                    }
                    placeholder="Bengaluru, India / San Francisco, CA"
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: SUMMARY */}
          {step === 'summary' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-lg text-[#0F172A]">Professional Summary</h2>
                <button
                  type="button"
                  disabled={aiBusyKey === 'summary'}
                  onClick={() =>
                    runAiAssist(
                      'summary',
                      'summary',
                      data.summary,
                      (edited) => setData({ ...data, summary: edited }),
                      {
                        skills: [
                          ...data.skills.languages,
                          ...data.skills.frameworks,
                          ...data.skills.tools,
                        ],
                      }
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-[#2563EB] text-xs font-semibold hover:bg-blue-100"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{aiBusyKey === 'summary' ? 'Generating...' : 'AI Generate Summary'}</span>
                </button>
              </div>
              <textarea
                rows={5}
                value={data.summary}
                onChange={(e) => setData({ ...data, summary: e.target.value })}
                placeholder="Write a concise 2-4 sentence summary highlighting your core stack, domain experience, and career focus..."
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          )}

          {/* STEP 3: EDUCATION */}
          {step === 'education' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-lg text-[#0F172A]">Education</h2>
                <button
                  type="button"
                  onClick={() =>
                    setData({
                      ...data,
                      education: [
                        ...data.education,
                        { id: uid(), degree: '', institution: '', location: '', start_date: '', end_date: '', gpa: '', coursework: '' },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Education
                </button>
              </div>
              {data.education.map((edu, idx) => (
                <div key={edu.id || idx} className="p-4 rounded-xl border border-slate-200 space-y-3 bg-slate-50/50">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-slate-500">Education #{idx + 1}</span>
                    <button
                      type="button"
                      onClick={() => setData({ ...data, education: data.education.filter((_, i) => i !== idx) })}
                      className="text-rose-600 hover:text-rose-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <input
                      placeholder="Degree (e.g., B.Tech Computer Science)"
                      value={edu.degree}
                      onChange={(e) => {
                        const next = [...data.education];
                        next[idx] = { ...edu, degree: e.target.value };
                        setData({ ...data, education: next });
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    />
                    <input
                      placeholder="Institution / University"
                      value={edu.institution}
                      onChange={(e) => {
                        const next = [...data.education];
                        next[idx] = { ...edu, institution: e.target.value };
                        setData({ ...data, education: next });
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    />
                    <input
                      placeholder="Start Date (e.g., Aug 2021)"
                      value={edu.start_date}
                      onChange={(e) => {
                        const next = [...data.education];
                        next[idx] = { ...edu, start_date: e.target.value };
                        setData({ ...data, education: next });
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    />
                    <input
                      placeholder="End Date (e.g., May 2025)"
                      value={edu.end_date}
                      onChange={(e) => {
                        const next = [...data.education];
                        next[idx] = { ...edu, end_date: e.target.value };
                        setData({ ...data, education: next });
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    />
                    <input
                      placeholder="GPA / Percentage (Optional)"
                      value={edu.gpa}
                      onChange={(e) => {
                        const next = [...data.education];
                        next[idx] = { ...edu, gpa: e.target.value };
                        setData({ ...data, education: next });
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    />
                    <input
                      placeholder="Relevant Coursework"
                      value={edu.coursework}
                      onChange={(e) => {
                        const next = [...data.education];
                        next[idx] = { ...edu, coursework: e.target.value };
                        setData({ ...data, education: next });
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* STEP 4: SKILLS */}
          {step === 'skills' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-lg text-[#0F172A]">Technical Skills (comma-separated)</h2>
                <button
                  type="button"
                  disabled={aiBusyKey === 'skills'}
                  onClick={() =>
                    runAiAssist('skills', 'skills', '', (_edited, _b, skills) => {
                      if (skills.length) {
                        setData({
                          ...data,
                          skills: {
                            ...data.skills,
                            tools: Array.from(new Set([...data.skills.tools, ...skills])),
                          },
                        });
                      }
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-[#2563EB] text-xs font-semibold"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Suggest Skills
                </button>
              </div>
              {(
                [
                  ['languages', 'Programming Languages'],
                  ['frameworks', 'Frameworks & Libraries'],
                  ['databases', 'Databases'],
                  ['cloud', 'Cloud & DevOps'],
                  ['tools', 'Tools & Platforms'],
                  ['soft_skills', 'Core Competencies'],
                ] as const
              ).map(([field, label]) => (
                <div key={field}>
                  <label className="text-xs font-semibold text-slate-600">{label}</label>
                  <input
                    type="text"
                    value={data.skills[field].join(', ')}
                    onChange={(e) =>
                      setData({
                        ...data,
                        skills: {
                          ...data.skills,
                          [field]: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        },
                      })
                    }
                    placeholder="e.g. Python, TypeScript, SQL"
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              ))}
            </div>
          )}

          {/* STEP 5: EXPERIENCE */}
          {step === 'experience' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-lg text-[#0F172A]">Work Experience</h2>
                <button
                  type="button"
                  onClick={() =>
                    setData({
                      ...data,
                      experience: [
                        ...data.experience,
                        { id: uid(), company: '', role: '', location: '', start_date: '', end_date: '', current: false, bullets: [''] },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Experience
                </button>
              </div>
              {data.experience.map((exp, idx) => (
                <div key={exp.id || idx} className="p-4 rounded-xl border border-slate-200 space-y-3 bg-slate-50/50">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-slate-500">Experience #{idx + 1}</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          runAiAssist(`exp-${idx}`, 'experience', exp.bullets.join('\n'), (_ed, bullets) => {
                            const next = [...data.experience];
                            next[idx] = { ...exp, bullets };
                            setData({ ...data, experience: next });
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-[#2563EB] text-xs font-semibold"
                      >
                        <Sparkles className="w-3 h-3" /> AI Rewrite
                      </button>
                      <button
                        type="button"
                        onClick={() => setData({ ...data, experience: data.experience.filter((_, i) => i !== idx) })}
                        className="text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <input
                      placeholder="Role / Title"
                      value={exp.role}
                      onChange={(e) => {
                        const next = [...data.experience];
                        next[idx] = { ...exp, role: e.target.value };
                        setData({ ...data, experience: next });
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    />
                    <input
                      placeholder="Company"
                      value={exp.company}
                      onChange={(e) => {
                        const next = [...data.experience];
                        next[idx] = { ...exp, company: e.target.value };
                        setData({ ...data, experience: next });
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    />
                    <input
                      placeholder="Start Date"
                      value={exp.start_date}
                      onChange={(e) => {
                        const next = [...data.experience];
                        next[idx] = { ...exp, start_date: e.target.value };
                        setData({ ...data, experience: next });
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    />
                    <input
                      placeholder="End Date (or Present)"
                      value={exp.end_date}
                      disabled={exp.current}
                      onChange={(e) => {
                        const next = [...data.experience];
                        next[idx] = { ...exp, end_date: e.target.value };
                        setData({ ...data, experience: next });
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white disabled:bg-slate-100"
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600">
                    <input
                      type="checkbox"
                      checked={exp.current}
                      onChange={(e) => {
                        const next = [...data.experience];
                        next[idx] = { ...exp, current: e.target.checked };
                        setData({ ...data, experience: next });
                      }}
                    />
                    Currently working here
                  </label>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Impact Bullets (one per line)</label>
                    <textarea
                      rows={4}
                      value={exp.bullets.join('\n')}
                      onChange={(e) => {
                        const next = [...data.experience];
                        next[idx] = { ...exp, bullets: e.target.value.split('\n') };
                        setData({ ...data, experience: next });
                      }}
                      placeholder="Built REST APIs using FastAPI reducing latency by 35%..."
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* STEP 6: INTERNSHIPS */}
          {step === 'internships' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-lg text-[#0F172A]">Internships</h2>
                <button
                  type="button"
                  onClick={() =>
                    setData({
                      ...data,
                      internships: [
                        ...data.internships,
                        { id: uid(), company: '', role: '', location: '', start_date: '', end_date: '', bullets: [''] },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Internship
                </button>
              </div>
              {data.internships.map((intern, idx) => (
                <div key={intern.id || idx} className="p-4 rounded-xl border border-slate-200 space-y-3 bg-slate-50/50">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-slate-500">Internship #{idx + 1}</span>
                    <button
                      type="button"
                      onClick={() => setData({ ...data, internships: data.internships.filter((_, i) => i !== idx) })}
                      className="text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <input
                      placeholder="Intern Role"
                      value={intern.role}
                      onChange={(e) => {
                        const next = [...data.internships];
                        next[idx] = { ...intern, role: e.target.value };
                        setData({ ...data, internships: next });
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    />
                    <input
                      placeholder="Organization"
                      value={intern.company}
                      onChange={(e) => {
                        const next = [...data.internships];
                        next[idx] = { ...intern, company: e.target.value };
                        setData({ ...data, internships: next });
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    />
                    <input
                      placeholder="Start Date"
                      value={intern.start_date}
                      onChange={(e) => {
                        const next = [...data.internships];
                        next[idx] = { ...intern, start_date: e.target.value };
                        setData({ ...data, internships: next });
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    />
                    <input
                      placeholder="End Date"
                      value={intern.end_date}
                      onChange={(e) => {
                        const next = [...data.internships];
                        next[idx] = { ...intern, end_date: e.target.value };
                        setData({ ...data, internships: next });
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    />
                  </div>
                  <textarea
                    rows={3}
                    value={intern.bullets.join('\n')}
                    onChange={(e) => {
                      const next = [...data.internships];
                      next[idx] = { ...intern, bullets: e.target.value.split('\n') };
                      setData({ ...data, internships: next });
                    }}
                    placeholder="Key contributions (one bullet per line)..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  />
                </div>
              ))}
            </div>
          )}

          {/* STEP 7: PROJECTS */}
          {step === 'projects' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-lg text-[#0F172A]">Projects</h2>
                <button
                  type="button"
                  onClick={() =>
                    setData({
                      ...data,
                      projects: [
                        ...data.projects,
                        { id: uid(), name: '', role: '', tech_stack: [], link: '', start_date: '', end_date: '', bullets: [''] },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Project
                </button>
              </div>
              {data.projects.map((proj, idx) => (
                <div key={proj.id || idx} className="p-4 rounded-xl border border-slate-200 space-y-3 bg-slate-50/50">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-slate-500">Project #{idx + 1}</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          runAiAssist(`proj-${idx}`, 'project', proj.bullets.join('\n'), (_ed, bullets) => {
                            const next = [...data.projects];
                            next[idx] = { ...proj, bullets };
                            setData({ ...data, projects: next });
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-[#2563EB] text-xs font-semibold"
                      >
                        <Sparkles className="w-3 h-3" /> Improve Project
                      </button>
                      <button
                        type="button"
                        onClick={() => setData({ ...data, projects: data.projects.filter((_, i) => i !== idx) })}
                        className="text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <input
                      placeholder="Project Name"
                      value={proj.name}
                      onChange={(e) => {
                        const next = [...data.projects];
                        next[idx] = { ...proj, name: e.target.value };
                        setData({ ...data, projects: next });
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    />
                    <input
                      placeholder="Tech Stack (comma-separated)"
                      value={proj.tech_stack.join(', ')}
                      onChange={(e) => {
                        const next = [...data.projects];
                        next[idx] = {
                          ...proj,
                          tech_stack: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                        };
                        setData({ ...data, projects: next });
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    />
                    <input
                      placeholder="GitHub / Live URL"
                      value={proj.link}
                      onChange={(e) => {
                        const next = [...data.projects];
                        next[idx] = { ...proj, link: e.target.value };
                        setData({ ...data, projects: next });
                      }}
                      className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    />
                  </div>
                  <textarea
                    rows={3}
                    value={proj.bullets.join('\n')}
                    onChange={(e) => {
                      const next = [...data.projects];
                      next[idx] = { ...proj, bullets: e.target.value.split('\n') };
                      setData({ ...data, projects: next });
                    }}
                    placeholder="Project achievements (one bullet per line)..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  />
                </div>
              ))}
            </div>
          )}

          {/* STEP 8: CERTIFICATIONS */}
          {step === 'certifications' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-lg text-[#0F172A]">Certifications</h2>
                <button
                  type="button"
                  onClick={() =>
                    setData({
                      ...data,
                      certifications: [
                        ...data.certifications,
                        { id: uid(), name: '', issuer: '', date: '', credential_id: '', url: '' },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Certification
                </button>
              </div>
              {data.certifications.map((cert, idx) => (
                <div key={cert.id || idx} className="p-3.5 rounded-xl border border-slate-200 grid sm:grid-cols-2 gap-2.5 bg-slate-50/50">
                  <input
                    placeholder="Certification Name"
                    value={cert.name}
                    onChange={(e) => {
                      const next = [...data.certifications];
                      next[idx] = { ...cert, name: e.target.value };
                      setData({ ...data, certifications: next });
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  />
                  <input
                    placeholder="Issuer (e.g., AWS, Google)"
                    value={cert.issuer}
                    onChange={(e) => {
                      const next = [...data.certifications];
                      next[idx] = { ...cert, issuer: e.target.value };
                      setData({ ...data, certifications: next });
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  />
                  <input
                    placeholder="Date"
                    value={cert.date}
                    onChange={(e) => {
                      const next = [...data.certifications];
                      next[idx] = { ...cert, date: e.target.value };
                      setData({ ...data, certifications: next });
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  />
                  <div className="flex gap-2">
                    <input
                      placeholder="Credential ID"
                      value={cert.credential_id}
                      onChange={(e) => {
                        const next = [...data.certifications];
                        next[idx] = { ...cert, credential_id: e.target.value };
                        setData({ ...data, certifications: next });
                      }}
                      className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setData({ ...data, certifications: data.certifications.filter((_, i) => i !== idx) })}
                      className="text-rose-600 px-2"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* STEP 9: ACHIEVEMENTS */}
          {step === 'achievements' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-lg text-[#0F172A]">Achievements &amp; Awards</h2>
                <button
                  type="button"
                  onClick={() =>
                    setData({
                      ...data,
                      achievements: [...data.achievements, { id: uid(), title: '', issuer: '', date: '', description: '' }],
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Achievement
                </button>
              </div>
              {data.achievements.map((ach, idx) => (
                <div key={ach.id || idx} className="p-3.5 rounded-xl border border-slate-200 space-y-2.5 bg-slate-50/50">
                  <div className="flex gap-2">
                    <input
                      placeholder="Title (e.g., Smart India Hackathon Finalist)"
                      value={ach.title}
                      onChange={(e) => {
                        const next = [...data.achievements];
                        next[idx] = { ...ach, title: e.target.value };
                        setData({ ...data, achievements: next });
                      }}
                      className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setData({ ...data, achievements: data.achievements.filter((_, i) => i !== idx) })}
                      className="text-rose-600 px-2"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <input
                    placeholder="Description / Impact"
                    value={ach.description}
                    onChange={(e) => {
                      const next = [...data.achievements];
                      next[idx] = { ...ach, description: e.target.value };
                      setData({ ...data, achievements: next });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  />
                </div>
              ))}
            </div>
          )}

          {/* STEP 10: LANGUAGES */}
          {step === 'languages' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-lg text-[#0F172A]">Languages</h2>
                <button
                  type="button"
                  onClick={() =>
                    setData({
                      ...data,
                      languages: [...data.languages, { id: uid(), name: '', proficiency: 'Fluent' }],
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Language
                </button>
              </div>
              {data.languages.map((lang, idx) => (
                <div key={lang.id || idx} className="flex gap-2 items-center">
                  <input
                    placeholder="Language (e.g., English)"
                    value={lang.name}
                    onChange={(e) => {
                      const next = [...data.languages];
                      next[idx] = { ...lang, name: e.target.value };
                      setData({ ...data, languages: next });
                    }}
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <select
                    value={lang.proficiency}
                    onChange={(e) => {
                      const next = [...data.languages];
                      next[idx] = { ...lang, proficiency: e.target.value };
                      setData({ ...data, languages: next });
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  >
                    <option value="Native">Native</option>
                    <option value="Fluent">Fluent</option>
                    <option value="Professional">Professional</option>
                    <option value="Conversational">Conversational</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setData({ ...data, languages: data.languages.filter((_, i) => i !== idx) })}
                    className="text-rose-600 p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* STEP 11: LINKS & SECTION REORDER */}
          {step === 'links' && (
            <div className="space-y-5">
              <div className="space-y-3">
                <h2 className="font-bold text-lg text-[#0F172A]">Relevant Links</h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    placeholder="LinkedIn URL"
                    value={data.links.linkedin}
                    onChange={(e) => setData({ ...data, links: { ...data.links, linkedin: e.target.value } })}
                    className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                  <input
                    placeholder="GitHub URL"
                    value={data.links.github}
                    onChange={(e) => setData({ ...data, links: { ...data.links, github: e.target.value } })}
                    className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                  <input
                    placeholder="Portfolio URL"
                    value={data.links.portfolio}
                    onChange={(e) => setData({ ...data, links: { ...data.links, portfolio: e.target.value } })}
                    className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                  <input
                    placeholder="Personal Website"
                    value={data.links.website}
                    onChange={(e) => setData({ ...data, links: { ...data.links, website: e.target.value } })}
                    className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-3 border-t border-slate-200">
                <h3 className="font-bold text-sm text-[#0F172A]">Reorder Resume Sections</h3>
                <p className="text-xs text-slate-500">
                  Adjust the top-to-bottom order of sections in both the live preview and PDF/DOCX exports.
                </p>
                <div className="space-y-1.5">
                  {Array.from(new Set([...(data.section_order || []), ...DEFAULT_SECTION_ORDER])).map(
                    (secKey, idx, arr) => (
                      <div
                        key={secKey}
                        className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-sm"
                      >
                        <span className="capitalize font-medium text-slate-800">{secKey}</span>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveSectionOrder(secKey, -1)}
                            className="p-1 rounded hover:bg-slate-200 disabled:opacity-30"
                            aria-label={`Move ${secKey} up`}
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === arr.length - 1}
                            onClick={() => moveSectionOrder(secKey, 1)}
                            className="p-1 rounded hover:bg-slate-200 disabled:opacity-30"
                            aria-label={`Move ${secKey} down`}
                          >
                            <ArrowDown className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )
                  )}
                </div>
              </div>

              <div className="pt-2">
                <label className="text-xs font-semibold text-slate-600">Version Note (Optional)</label>
                <input
                  type="text"
                  value={changeNote}
                  onChange={(e) => setChangeNote(e.target.value)}
                  placeholder="e.g., Added cloud project and reordered skills"
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>
          )}

          {/* Step Navigation Footer */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
            <button
              type="button"
              disabled={stepIndex <= 0}
              onClick={() => setStep(BUILDER_STEPS[stepIndex - 1].key)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" /> Previous
            </button>
            <button
              type="button"
              disabled={stepIndex >= BUILDER_STEPS.length - 1}
              onClick={() => setStep(BUILDER_STEPS[stepIndex + 1].key)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white disabled:opacity-40"
            >
              Next Step <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Right Live Resume Preview */}
        <div className="xl:col-span-6 sticky top-4">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Live ATS Single-Column Preview
            </span>
            <span className="text-xs text-slate-500">
              {RESUME_TEMPLATES.find((t) => t.id === templateId)?.name}
            </span>
          </div>
          <ResumePreview data={data} templateId={templateId} printable />
        </div>
      </div>
    </div>
  );
};
