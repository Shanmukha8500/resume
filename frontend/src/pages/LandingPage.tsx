import React from 'react';
import { motion } from 'framer-motion';
import {
  FileCheck2,
  Sparkles,
  Target,
  Briefcase,
  FileDown,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  LayoutTemplate,
} from 'lucide-react';
import type { AppRoute } from '../types';

interface LandingPageProps {
  onNavigate: (route: AppRoute) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const features = [
    {
      icon: Sparkles,
      title: 'Ethical AI Content Engine',
      desc: 'Generate tailored summaries, convert rough notes into high-impact bullets, and polish grammar—without inventing fake credentials.',
    },
    {
      icon: Target,
      title: 'Estimated ATS Score Analyzer',
      desc: 'Upload PDF/DOCX resumes or scan your saved drafts against any job description for keyword, skill, and readability scores.',
    },
    {
      icon: Briefcase,
      title: 'Job Description Matcher',
      desc: 'Extract required skills and create a job-tailored resume copy in one click without altering your master resume.',
    },
    {
      icon: LayoutTemplate,
      title: '6 Single-Column ATS Templates',
      desc: 'Switch between Modern Professional, Classic ATS, Minimalist, Software Developer, Fresher, and Executive layouts anytime.',
    },
    {
      icon: FileDown,
      title: 'Pixel-Clean PDF & DOCX Exports',
      desc: 'Export real ReportLab PDFs and python-docx Word documents with proper margins, hierarchy, and ATS-readable fonts.',
    },
    {
      icon: ShieldCheck,
      title: 'Version History & Analytics',
      desc: 'Track resume versions, duplicate drafts, restore older snapshots, and monitor ATS score progress over time.',
    },
  ];

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-[#0F172A]/95 backdrop-blur border-b border-slate-800 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#2563EB] flex items-center justify-center">
              <FileCheck2 className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-lg tracking-tight">ResumeForge ATS</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="px-4 py-2 text-sm font-semibold text-slate-200 hover:text-white transition-colors"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-[#2563EB] hover:bg-blue-500 text-white transition-colors shadow-sm"
            >
              Get Started Free
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-[#0F172A] text-white py-20 lg:py-28 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/15 border border-blue-400/30 text-blue-300 text-xs font-semibold mb-5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI-Powered · Single-Column ATS Ready</span>
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Build ATS-Friendly Resumes That Pass Screening &amp; Win Interviews
            </h1>
            <p className="mt-5 text-lg text-slate-300 leading-relaxed max-w-xl">
              Craft clean single-column resumes, analyze estimated ATS compatibility against real job descriptions, optimize bullet points with AI, and download crisp PDF &amp; DOCX files.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#2563EB] hover:bg-blue-500 font-semibold text-white shadow-lg shadow-blue-600/25 transition-all"
              >
                <span>Build Your Resume Now</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 font-semibold text-white border border-slate-700 transition-all"
              >
                <span>Sign In to Dashboard</span>
              </button>
            </div>
            <div className="mt-8 flex flex-wrap gap-6 text-sm text-slate-300">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" /> 6 ATS Templates
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" /> PDF &amp; DOCX Export
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Zero Fake Qualifications
              </span>
            </div>
          </motion.div>

          {/* Hero Preview Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45, delay: 0.1 }}
            className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div>
                <div className="text-xs text-slate-400">Estimated ATS Compatibility</div>
                <div className="text-xl font-bold text-white mt-0.5">Senior Full-Stack Engineer</div>
              </div>
              <div className="px-4 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 font-extrabold text-2xl">
                88<span className="text-sm font-medium text-emerald-400">/100</span>
              </div>
            </div>
            <div className="mt-5 space-y-3">
              {[
                { label: 'Keyword Alignment', val: 91 },
                { label: 'Technical Skills Match', val: 86 },
                { label: 'Section Completeness', val: 100 },
                { label: 'Action Verbs & Impact', val: 84 },
              ].map((bar) => (
                <div key={bar.label}>
                  <div className="flex justify-between text-xs text-slate-300 mb-1">
                    <span>{bar.label}</span>
                    <span className="font-semibold">{bar.val}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#2563EB]"
                      style={{ width: `${bar.val}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-5 pt-4 border-t border-slate-800 text-xs text-slate-400">
              Matched: Python, FastAPI, React, TypeScript, MongoDB, Docker, JWT
            </div>
          </motion.div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <h2 className="text-3xl font-extrabold text-[#0F172A]">
            Everything You Need for Modern Job Applications
          </h2>
          <p className="mt-3 text-slate-600">
            Designed for students, freshers, and experienced engineers who want clarity, speed, and ATS precision.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-lg text-[#0F172A]">{feat.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="bg-[#0F172A] text-slate-400 py-8 px-4 text-center text-sm border-t border-slate-800">
        ResumeForge ATS · Built with React, FastAPI, MongoDB, ReportLab &amp; AI Optimization
      </footer>
    </div>
  );
};
