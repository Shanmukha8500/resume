import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Plus,
  Upload,
  FileText,
  Target,
  Lightbulb,
  ArrowUpRight,
  BarChart3,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { dashboardApi, resumesApi } from '../services/api';
import type { AppRoute, DashboardData } from '../types';

interface DashboardPageProps {
  onCreateNew: () => void;
  onOpenResume: (resumeId: string) => void;
  onNavigate: (route: AppRoute) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onCreateNew,
  onOpenResume,
  onNavigate,
}) => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const res = await dashboardApi.get();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleUploadChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const res = await resumesApi.upload(file);
      onOpenResume(res.resume.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import resume file.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  if (loading) {
    return <div className="text-slate-500 py-12 text-center">Loading your workspace...</div>;
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {/* Header & Primary CTAs */}
      <div className="bg-[#0F172A] text-white rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6 shadow-sm">
        <div>
          <p className="text-blue-300 text-xs font-semibold uppercase tracking-wider">Workspace Overview</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">
            Welcome back, {data?.user.full_name || 'Creator'}
          </h1>
          <p className="text-slate-300 text-sm mt-1">
            {data?.user.target_role
              ? `Optimizing resumes for ${data.user.target_role}`
              : 'Build ATS-friendly resumes, match job descriptions, and track compatibility scores.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#2563EB] hover:bg-blue-500 font-semibold text-sm text-white shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Create New Resume</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx"
            className="hidden"
            onChange={handleUploadChange}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 font-semibold text-sm text-white transition-colors"
          >
            <Upload className="w-4 h-4" />
            <span>{uploading ? 'Parsing Resume...' : 'Upload Existing Resume'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm">
            <span>Total Resumes Created</span>
            <FileText className="w-4 h-4 text-[#2563EB]" />
          </div>
          <div className="text-3xl font-extrabold text-[#0F172A] mt-2">
            {data?.stats.total_resumes ?? 0}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm">
            <span>Average ATS Score</span>
            <Target className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-3xl font-extrabold text-[#0F172A] mt-2">
            {data?.stats.average_ats_score !== null && data?.stats.average_ats_score !== undefined
              ? `${data.stats.average_ats_score}/100`
              : '—'}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm">
            <span>ATS Analyses Run</span>
            <BarChart3 className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-3xl font-extrabold text-[#0F172A] mt-2">
            {data?.stats.total_analyses ?? 0}
          </div>
        </div>
      </div>

      {/* Analytics + Suggestions */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-lg text-[#0F172A]">Resume ATS Score Analytics</h2>
            <button
              type="button"
              onClick={() => onNavigate('ats-analyzer')}
              className="text-xs font-semibold text-[#2563EB] hover:underline"
            >
              Run New Check
            </button>
          </div>
          {data?.score_chart && data.score_chart.length > 0 ? (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.score_chart}>
                  <defs>
                    <linearGradient id="atsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="#2563EB"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#atsGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-52 flex flex-col items-center justify-center text-center text-slate-500 text-sm border border-dashed border-slate-200 rounded-xl p-6">
              <p>No ATS checks run yet. Analyze a saved or uploaded resume to track compatibility trends.</p>
              <button
                type="button"
                onClick={() => onNavigate('ats-analyzer')}
                className="mt-3 px-4 py-2 rounded-lg bg-blue-50 text-[#2563EB] font-semibold text-xs"
              >
                Open ATS Score Analyzer
              </button>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Lightbulb className="w-5 h-5 text-amber-500" />
            <h2 className="font-bold text-lg text-[#0F172A]">Improvement Suggestions</h2>
          </div>
          <ul className="space-y-3">
            {(data?.suggestions || []).map((tip, idx) => (
              <li
                key={idx}
                className="text-sm text-slate-700 bg-slate-50 rounded-xl p-3 border border-slate-100"
              >
                {tip}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Recent Resumes */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-lg text-[#0F172A]">Recent Resumes</h2>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="text-xs font-semibold text-[#2563EB] hover:underline"
          >
            Manage All
          </button>
        </div>

        {!data?.recent_resumes.length ? (
          <div className="text-sm text-slate-500 py-6 text-center">
            You haven&apos;t created a resume yet. Click <strong>Create New Resume</strong> or{' '}
            <strong>Upload Existing Resume</strong> to start.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {data.recent_resumes.map((r) => (
              <div
                key={r.id}
                className="py-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="font-semibold text-slate-900">{r.title}</div>
                  <div className="text-xs text-slate-500">
                    Template: {r.template_id} · v{r.version_count} · Updated{' '}
                    {new Date(r.updated_at).toLocaleDateString()}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {r.latest_ats_score !== null && (
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Est. ATS: {r.latest_ats_score}/100
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenResume(r.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-[#2563EB] text-xs font-semibold text-slate-700"
                  >
                    <span>Edit</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
};
