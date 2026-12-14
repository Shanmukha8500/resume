import React, { useEffect, useState } from 'react';
import { Briefcase, Sparkles, CopyPlus, CheckCircle2, AlertTriangle } from 'lucide-react';
import { aiApi, resumesApi } from '../services/api';
import type { JobMatchResult, ResumeRecord } from '../types';

interface JobMatcherPageProps {
  onOpenResume: (resumeId: string) => void;
}

export const JobMatcherPage: React.FC<JobMatcherPageProps> = ({ onOpenResume }) => {
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [savingCopy, setSavingCopy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    estimated_ats_score: number;
    disclaimer: string;
    match: JobMatchResult;
  } | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    resumesApi.list().then((res) => {
      setResumes(res.resumes);
      if (res.resumes[0]) setSelectedResumeId(res.resumes[0].id);
    });
  }, []);

  const handleMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(null);
    setLoading(true);
    try {
      const res = await aiApi.jobMatch({
        resume_id: selectedResumeId || undefined,
        job_title: jobTitle,
        company_name: companyName,
        job_description: jobDescription,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Job matching failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveTailored = async () => {
    if (!result || !selectedResumeId) return;
    setSavingCopy(true);
    setError(null);
    try {
      const newTitle = `${jobTitle || 'Tailored'} Resume${companyName ? ` - ${companyName}` : ''}`;
      const res = await aiApi.saveTailored({
        source_resume_id: selectedResumeId,
        new_title: newTitle,
        tailored_summary: result.match.customized_summary,
        suggested_bullets: result.match.job_specific_bullets,
        added_skills: [],
        job_title: jobTitle,
      });
      setSavedNotice(`Saved tailored copy "${res.resume.title}" without changing your original resume.`);
      onOpenResume(res.resume.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save tailored resume copy.');
    } finally {
      setSavingCopy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <h1 className="text-2xl font-extrabold text-[#0F172A] flex items-center gap-2">
          <Briefcase className="w-6 h-6 text-[#2563EB]" />
          <span>Job Description Matcher</span>
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Extract required skills, uncover missing keywords, and generate a tailored resume copy without altering your master resume.
        </p>
      </div>

      <form onSubmit={handleMatch} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-semibold text-slate-600">Base Resume</label>
            <select
              value={selectedResumeId}
              onChange={(e) => setSelectedResumeId(e.target.value)}
              className="mt-1 w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
            >
              {resumes.length === 0 && <option value="">Create a resume first</option>}
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Target Job Title</label>
            <input
              type="text"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="e.g., Full-Stack Developer"
              className="mt-1 w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Company (Optional)</label>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="e.g., Stripe"
              className="mt-1 w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-600">Job Description</label>
          <textarea
            rows={5}
            required
            minLength={20}
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Paste the job posting requirements, responsibilities, and preferred qualifications..."
            className="mt-1 w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}
        {savedNotice && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800">
            {savedNotice}
          </div>
        )}

        <button
          type="submit"
          disabled={loading || !selectedResumeId}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-semibold text-sm disabled:opacity-60"
        >
          <Sparkles className="w-4 h-4" />
          <span>{loading ? 'Matching Resume...' : 'Analyze & Match Job'}</span>
        </button>
      </form>

      {result && (
        <div className="space-y-6">
          <div className="bg-[#0F172A] text-white rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs text-blue-300 font-semibold uppercase">
                Current Estimated Match Score
              </div>
              <div className="text-3xl font-extrabold mt-1">{result.estimated_ats_score}/100</div>
              <p className="text-xs text-slate-300 mt-1 max-w-xl">{result.disclaimer}</p>
            </div>
            <button
              type="button"
              disabled={savingCopy}
              onClick={handleSaveTailored}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#2563EB] hover:bg-blue-500 font-semibold text-sm text-white"
            >
              <CopyPlus className="w-4 h-4" />
              <span>{savingCopy ? 'Creating Tailored Copy...' : 'Save Tailored Copy'}</span>
            </button>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h3 className="font-bold text-base text-[#0F172A] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#2563EB]" /> Required Skills &amp; Keywords
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {result.match.required_skills.map((s) => (
                  <span key={s} className="px-2.5 py-1 rounded-full bg-blue-50 text-[#2563EB] text-xs font-medium">
                    {s}
                  </span>
                ))}
              </div>
              <h4 className="font-semibold text-xs uppercase text-slate-500 pt-2">Preferred Qualifications</h4>
              <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">
                {result.match.preferred_qualifications.map((p, i) => <li key={i}>{p}</li>)}
              </ul>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h3 className="font-bold text-base text-[#0F172A] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" /> Missing Skills &amp; Recommendations
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {result.match.missing_skills.map((s) => (
                  <span key={s} className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 text-xs font-medium">
                    {s}
                  </span>
                ))}
              </div>
              <ul className="space-y-2 pt-2">
                {result.match.recommendations.map((rec, i) => (
                  <li key={i} className="text-sm text-slate-700 bg-slate-50 p-2.5 rounded-lg">
                    {rec}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div>
              <h3 className="font-bold text-base text-[#0F172A]">Tailored Professional Summary</h3>
              <p className="mt-2 text-sm text-slate-700 bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                {result.match.customized_summary}
              </p>
            </div>
            <div>
              <h3 className="font-bold text-base text-[#0F172A]">Job-Specific Resume Bullet Points</h3>
              <ul className="mt-2 list-disc pl-5 space-y-1.5 text-sm text-slate-700">
                {result.match.job_specific_bullets.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
