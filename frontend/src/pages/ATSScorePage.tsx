import React, { useEffect, useState } from 'react';
import {
  Target,
  Upload,
  FileText,
  CheckCircle2,
  AlertCircle,
  Info,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { atsApi, resumesApi } from '../services/api';
import type { ATSAnalysisRecord, ResumeRecord } from '../types';

export const ATSScorePage: React.FC = () => {
  const [sourceMode, setSourceMode] = useState<'saved' | 'upload'>('saved');
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [jobTitle, setJobTitle] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [analysis, setAnalysis] = useState<ATSAnalysisRecord | null>(null);
  const [history, setHistory] = useState<ATSAnalysisRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    resumesApi.list().then((res) => {
      setResumes(res.resumes);
      if (res.resumes[0]) setSelectedResumeId(res.resumes[0].id);
    });
    atsApi.history().then((res) => setHistory(res.analyses));
  }, []);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      let res;
      if (sourceMode === 'upload') {
        if (!file) throw new Error('Please choose a PDF or DOCX resume file.');
        res = await atsApi.analyzeUpload(file, jobDescription, jobTitle);
      } else {
        if (!selectedResumeId) throw new Error('Please select a saved resume or upload one.');
        res = await atsApi.analyzeSaved({
          resume_id: selectedResumeId,
          job_description: jobDescription,
          job_title: jobTitle,
        });
      }
      setAnalysis(res.analysis);
      setHistory((prev) => [res.analysis, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ATS analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  const r = analysis?.result;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <h1 className="text-2xl font-extrabold text-[#0F172A] flex items-center gap-2">
          <Target className="w-6 h-6 text-[#2563EB]" />
          <span>ATS Score Analyzer</span>
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Analyze a saved resume or upload a PDF/DOCX against a job description to get an estimated ATS compatibility breakdown.
        </p>

        <div className="mt-4 rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 flex items-start gap-2.5 text-xs text-blue-900">
          <Info className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
          <span>
            <strong>Important:</strong> The ATS score shown is an <strong>estimated compatibility score</strong> based on keyword matching, skills alignment, section completeness, and formatting signals—not a guaranteed score from any specific company&apos;s proprietary ATS.
          </span>
        </div>
      </div>

      {/* Input Form */}
      <form onSubmit={handleAnalyze} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setSourceMode('saved')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold ${
              sourceMode === 'saved' ? 'bg-[#0F172A] text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            <FileText className="w-4 h-4" /> Saved Resume
          </button>
          <button
            type="button"
            onClick={() => setSourceMode('upload')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold ${
              sourceMode === 'upload' ? 'bg-[#0F172A] text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            <Upload className="w-4 h-4" /> Upload PDF / DOCX
          </button>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          {sourceMode === 'saved' ? (
            <div>
              <label className="text-xs font-semibold text-slate-600">Select Saved Resume</label>
              <select
                value={selectedResumeId}
                onChange={(e) => setSelectedResumeId(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
              >
                {resumes.length === 0 && <option value="">No saved resumes found</option>}
                {resumes.map((res) => (
                  <option key={res.id} value={res.id}>
                    {res.title}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className="text-xs font-semibold text-slate-600">Upload Resume (.pdf or .docx)</label>
              <input
                type="file"
                accept=".pdf,.docx"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          )}

          <div>
            <label className="text-xs font-semibold text-slate-600">Target Job Title</label>
            <input
              type="text"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="e.g., Backend Python Engineer"
              className="mt-1 w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-600">Paste Job Description</label>
          <textarea
            rows={5}
            required
            minLength={20}
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Paste the full job description here (requirements, skills, responsibilities)..."
            className="mt-1 w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-semibold text-sm disabled:opacity-60"
        >
          <Target className="w-4 h-4" />
          <span>{loading ? 'Analyzing Compatibility...' : 'Run ATS Analysis'}</span>
        </button>
      </form>

      {/* Graphical Score Dashboard */}
      {r && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="bg-[#0F172A] text-white rounded-2xl p-6 flex flex-col justify-between shadow-sm">
              <div>
                <div className="text-xs uppercase tracking-wider text-blue-300 font-semibold">
                  Estimated ATS Compatibility
                </div>
                <div className="text-5xl font-extrabold mt-3">
                  {r.overall_score}
                  <span className="text-xl text-slate-400 font-medium">/100</span>
                </div>
                <p className="text-xs text-slate-300 mt-3 leading-relaxed">{r.disclaimer}</p>
              </div>
              <div className="mt-5 pt-4 border-t border-slate-800 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="bg-slate-800/70 rounded-lg p-2">
                  <div className="text-slate-400">Words</div>
                  <div className="font-bold text-sm">{r.readability.word_count}</div>
                </div>
                <div className="bg-slate-800/70 rounded-lg p-2">
                  <div className="text-slate-400">Bullets</div>
                  <div className="font-bold text-sm">{r.readability.bullet_count}</div>
                </div>
                <div className="bg-slate-800/70 rounded-lg p-2">
                  <div className="text-slate-400">Metrics</div>
                  <div className="font-bold text-sm">{r.readability.quantified_metrics_count}</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h2 className="font-bold text-base text-[#0F172A] mb-3">Section-Wise Evaluation</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={r.section_evaluation} layout="vertical" margin={{ left: 30, right: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <YAxis dataKey="section" type="category" width={145} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="score" fill="#2563EB" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Keywords & Skills Gap */}
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
              <h3 className="font-bold text-base text-[#0F172A] flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                Matched Keywords &amp; Skills ({r.matched_keywords.length})
              </h3>
              <div className="flex flex-wrap gap-2">
                {r.matched_keywords.map((kw) => (
                  <span
                    key={kw}
                    className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
              <h3 className="font-bold text-base text-[#0F172A] flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-rose-600" />
                Missing Keywords &amp; Skills Gap ({r.missing_keywords.length})
              </h3>
              <div className="flex flex-wrap gap-2">
                {r.missing_keywords.map((kw) => (
                  <span
                    key={kw}
                    className="px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Improvement Suggestions */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
            <h3 className="font-bold text-base text-[#0F172A]">Actionable Improvement Suggestions</h3>
            <ul className="space-y-2">
              {r.improvement_suggestions.map((s, idx) => (
                <li key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-sm text-slate-700">
                  {s}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Past Checks */}
      {history.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h2 className="font-bold text-base text-[#0F172A] mb-3">Recent ATS Compatibility Checks</h2>
          <div className="divide-y divide-slate-100">
            {history.slice(0, 6).map((item) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between text-sm">
                <div>
                  <span className="font-semibold text-slate-800">{item.resume_title}</span>
                  {item.job_title && <span className="text-slate-500"> · {item.job_title}</span>}
                </div>
                <button
                  type="button"
                  onClick={() => setAnalysis(item)}
                  className="px-3 py-1 rounded-lg bg-blue-50 text-[#2563EB] font-semibold text-xs"
                >
                  Est. {item.overall_score}/100 · View
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
