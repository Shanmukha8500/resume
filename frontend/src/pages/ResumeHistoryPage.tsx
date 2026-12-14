import React, { useEffect, useState } from 'react';
import {
  History,
  FileEdit,
  Copy,
  Trash2,
  FileDown,
  Clock,
  RotateCcw,
  Pencil,
  Check,
  X,
} from 'lucide-react';
import { resumesApi } from '../services/api';
import type { ResumeRecord, ResumeVersion } from '../types';

interface ResumeHistoryPageProps {
  onEditResume: (id: string) => void;
}

export const ResumeHistoryPage: React.FC<ResumeHistoryPageProps> = ({ onEditResume }) => {
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [versionsFor, setVersionsFor] = useState<{ resume: ResumeRecord; versions: ResumeVersion[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await resumesApi.list();
      setResumes(res.resumes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load resumes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleDuplicate = async (id: string) => {
    try {
      const res = await resumesApi.duplicate(id);
      setResumes((prev) => [res.resume, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Duplicate failed.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await resumesApi.remove(id);
      setResumes((prev) => prev.filter((r) => r.id !== id));
      if (versionsFor?.resume.id === id) setVersionsFor(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleRenameSave = async (id: string) => {
    if (!renameValue.trim()) return;
    try {
      const res = await resumesApi.rename(id, renameValue.trim());
      setResumes((prev) => prev.map((r) => (r.id === id ? res.resume : r)));
      setRenamingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rename failed.');
    }
  };

  const openVersions = async (resume: ResumeRecord) => {
    try {
      const res = await resumesApi.versions(resume.id);
      setVersionsFor({ resume, versions: res.versions });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load versions.');
    }
  };

  const handleRestoreVersion = async (resumeId: string, versionId: string) => {
    try {
      const res = await resumesApi.restoreVersion(resumeId, versionId);
      setResumes((prev) => prev.map((r) => (r.id === resumeId ? res.resume : r)));
      await openVersions(res.resume);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Restore failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <h1 className="text-2xl font-extrabold text-[#0F172A] flex items-center gap-2">
          <History className="w-6 h-6 text-[#2563EB]" />
          <span>Resume History &amp; Version Control</span>
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Edit, duplicate, rename, track ATS scores, restore previous versions, and export PDF/DOCX files.
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-slate-500">Loading resume history...</div>
      ) : resumes.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500 text-sm">
          No saved resumes yet. Open the Resume Builder to create or import your first resume.
        </div>
      ) : (
        <div className="space-y-3">
          {resumes.map((r) => (
            <div
              key={r.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-[220px]">
                {renamingId === r.id ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 text-sm font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() => handleRenameSave(r.id)}
                      className="p-1.5 rounded-lg bg-emerald-600 text-white"
                      aria-label="Save name"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRenamingId(null)}
                      className="p-1.5 rounded-lg bg-slate-100 text-slate-600"
                      aria-label="Cancel rename"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-base text-[#0F172A]">{r.title}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(r.id);
                        setRenameValue(r.title);
                      }}
                      className="text-slate-400 hover:text-slate-700"
                      title="Rename resume"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                <div className="text-xs text-slate-500 flex flex-wrap gap-3">
                  <span>Template: {r.template_id}</span>
                  <span>Versions: v{r.version_count}</span>
                  <span>Updated: {new Date(r.updated_at).toLocaleString()}</span>
                  {r.latest_ats_score !== null && (
                    <span className="font-semibold text-emerald-700">
                      Est. ATS Score: {r.latest_ats_score}/100
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onEditResume(r.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold"
                >
                  <FileEdit className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => openVersions(r)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
                >
                  <Clock className="w-3.5 h-3.5" /> Versions
                </button>
                <button
                  type="button"
                  onClick={() => handleDuplicate(r.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
                >
                  <Copy className="w-3.5 h-3.5" /> Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => resumesApi.downloadExport(r.id, 'pdf', r.template_id, r.title)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-semibold"
                >
                  <FileDown className="w-3.5 h-3.5" /> PDF
                </button>
                <button
                  type="button"
                  onClick={() => resumesApi.downloadExport(r.id, 'docx', r.template_id, r.title)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 text-xs font-semibold"
                >
                  <FileDown className="w-3.5 h-3.5" /> DOCX
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(r.id)}
                  className="p-2 rounded-lg text-rose-600 hover:bg-rose-50"
                  title="Delete resume"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {versionsFor && (
        <div className="bg-white rounded-2xl border border-blue-200 p-6 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base text-[#0F172A]">
              Version Snapshots — {versionsFor.resume.title}
            </h2>
            <button
              type="button"
              onClick={() => setVersionsFor(null)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900"
            >
              Close
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {versionsFor.versions.map((v) => (
              <div key={v.id} className="py-2.5 flex items-center justify-between text-sm">
                <div>
                  <span className="font-semibold text-slate-900">Version v{v.version_number}</span>
                  <span className="text-slate-500"> · {v.change_note}</span>
                  <div className="text-xs text-slate-400">{new Date(v.created_at).toLocaleString()}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRestoreVersion(versionsFor.resume.id, v.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 text-[#2563EB] text-xs font-semibold"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Restore
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
