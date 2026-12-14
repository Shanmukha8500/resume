import React, { useState } from 'react';
import { Sparkles, RefreshCw, Copy, Check, ShieldAlert } from 'lucide-react';
import { aiApi } from '../services/api';

const AI_MODES = [
  { id: 'summary', label: 'Generate Professional Summary', placeholder: 'Briefly describe your role, years of experience, and core skills...' },
  { id: 'bullets', label: 'Convert Notes to Resume Bullets', placeholder: 'Paste rough notes about what you built or worked on...' },
  { id: 'grammar', label: 'Improve Grammar & Clarity', placeholder: 'Paste existing summary or bullets to polish grammar and sentence flow...' },
  { id: 'achievements', label: 'Action-Oriented Achievements', placeholder: 'Describe outcomes, awards, or metrics you achieved...' },
  { id: 'skills', label: 'Suggest Technical Skills', placeholder: 'Optional: describe your stack or leave blank and enter Target Role...' },
  { id: 'project', label: 'Improve Project Description', placeholder: 'Describe your project architecture, stack, and purpose...' },
  { id: 'experience', label: 'Rewrite Work Experience', placeholder: 'Paste your current job responsibilities to convert into impact bullets...' },
  { id: 'customize', label: 'Customize for Job Role', placeholder: 'Paste your resume bullets alongside the Target Role & Job Description...' },
] as const;

type AiAction = (typeof AI_MODES)[number]['id'];

export const AIAssistantPage: React.FC = () => {
  const [action, setAction] = useState<AiAction>('bullets');
  const [targetRole, setTargetRole] = useState('Full-Stack Software Engineer');
  const [tone, setTone] = useState('concise-impact');
  const [inputText, setInputText] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [outputText, setOutputText] = useState('');
  const [notes, setNotes] = useState('');
  const [provider, setProvider] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeMeta = AI_MODES.find((m) => m.id === action) || AI_MODES[0];

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await aiApi.generate({
        action,
        input_text: inputText,
        target_role: targetRole,
        job_description: jobDescription,
        tone,
      });
      setOutputText(res.result_text);
      setNotes(res.notes);
      setProvider(res.provider);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!outputText) return;
    await navigator.clipboard.writeText(outputText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-[#0F172A] flex items-center gap-2">
              <Sparkles className="w-6 h-6 text-[#2563EB]" />
              <span>AI Content Assistant</span>
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Optimize summaries, bullet points, grammar, and role alignment. Edit and regenerate freely.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 font-medium">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>Never invents fake qualifications, metrics, or experience</span>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-1.5">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 px-2 pb-2">
            AI Optimization Tools
          </div>
          {AI_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setAction(m.id)}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                action === m.id
                  ? 'bg-[#2563EB] text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="lg:col-span-8 space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-600">Target Job Role</label>
                <input
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Writing Tone</label>
                <select
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                >
                  <option value="concise-impact">Concise &amp; Impact-Focused</option>
                  <option value="executive">Senior / Leadership</option>
                  <option value="academic-fresher">Student / New Graduate</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">Your Input Notes / Content</label>
              <textarea
                rows={4}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={activeMeta.placeholder}
                className="mt-1 w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            {(action === 'customize' || action === 'skills') && (
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Target Job Description (Optional)
                </label>
                <textarea
                  rows={3}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste target job description keywords or requirements..."
                  className="mt-1 w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            )}

            {error && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-700">
                {error}
              </div>
            )}

            <button
              type="button"
              disabled={loading}
              onClick={handleGenerate}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" />
              <span>{loading ? 'Generating...' : 'Generate AI Output'}</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-base text-[#0F172A]">Editable AI Output</h2>
                {provider && (
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold">
                    Engine: {provider}
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={loading}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Regenerate
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  disabled={!outputText}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold disabled:opacity-40"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <textarea
              rows={6}
              value={outputText}
              onChange={(e) => setOutputText(e.target.value)}
              placeholder="Generated resume content will appear here—edit freely before copying into your resume..."
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            {notes && <p className="text-xs text-slate-500">{notes}</p>}
          </div>
        </div>
      </div>
    </div>
  );
};
