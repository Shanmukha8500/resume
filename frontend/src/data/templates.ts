import type { ResumeData } from '../types';

export interface TemplateMeta {
  id: string;
  name: string;
  audience: string;
  description: string;
  accentColor: string;
  fontClass: string;
  centerHeader: boolean;
  uppercaseHeadings: boolean;
}

export const RESUME_TEMPLATES: TemplateMeta[] = [
  {
    id: 'modern-professional',
    name: 'Modern Professional',
    audience: 'All Roles',
    description: 'Clean single-column hierarchy with crisp #2563EB accents and scannable headings.',
    accentColor: '#2563EB',
    fontClass: 'font-sans',
    centerHeader: false,
    uppercaseHeadings: true,
  },
  {
    id: 'classic-ats',
    name: 'Classic ATS',
    audience: 'Corporate & Enterprise',
    description: 'Traditional centered header, serif typography, and high-contrast section dividers.',
    accentColor: '#0F172A',
    fontClass: 'font-serif',
    centerHeader: true,
    uppercaseHeadings: true,
  },
  {
    id: 'minimalist',
    name: 'Minimalist',
    audience: 'Product, Design & Tech',
    description: 'Generous whitespace, subtle slate headings, and zero visual clutter.',
    accentColor: '#334155',
    fontClass: 'font-sans',
    centerHeader: false,
    uppercaseHeadings: false,
  },
  {
    id: 'software-developer',
    name: 'Software Developer',
    audience: 'SWE, Backend & Full-Stack',
    description: 'Highlights technical stack, GitHub/portfolio links, projects, and impact metrics.',
    accentColor: '#1D4ED8',
    fontClass: 'font-sans',
    centerHeader: false,
    uppercaseHeadings: true,
  },
  {
    id: 'engineering-fresher',
    name: 'Engineering Fresher',
    audience: 'Students & New Grads',
    description: 'Ideal for highlighting education, internships, academic projects, and certifications.',
    accentColor: '#0284C7',
    fontClass: 'font-sans',
    centerHeader: true,
    uppercaseHeadings: true,
  },
  {
    id: 'experienced-professional',
    name: 'Experienced Professional',
    audience: 'Senior & Leadership',
    description: 'Executive-ready serif layout prioritizing career impact, leadership, and outcomes.',
    accentColor: '#0F172A',
    fontClass: 'font-serif',
    centerHeader: false,
    uppercaseHeadings: true,
  },
];

export const DEFAULT_SECTION_ORDER = [
  'summary',
  'skills',
  'experience',
  'internships',
  'projects',
  'education',
  'certifications',
  'achievements',
  'languages',
  'links',
];

export function createEmptyResumeData(name = '', email = '', targetRole = ''): ResumeData {
  return {
    personal_info: {
      full_name: name,
      email,
      phone: '',
      location: '',
      target_role: targetRole,
      headline: '',
    },
    summary: '',
    education: [],
    skills: {
      languages: [],
      frameworks: [],
      databases: [],
      tools: [],
      cloud: [],
      soft_skills: [],
    },
    experience: [],
    internships: [],
    projects: [],
    certifications: [],
    achievements: [],
    languages: [],
    links: {
      linkedin: '',
      github: '',
      portfolio: '',
      website: '',
      custom_links: [],
    },
    section_order: [...DEFAULT_SECTION_ORDER],
  };
}
