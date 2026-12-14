export interface UserSettings {
  default_template: string;
  preferred_ai_tone: string;
  email_notifications: boolean;
}

export interface User {
  id: string;
  full_name: string;
  email: string;
  experience_level: string;
  target_role: string;
  phone: string;
  location: string;
  bio: string;
  linkedin: string;
  github: string;
  portfolio: string;
  settings: UserSettings;
  created_at?: string;
}

export interface PersonalInfo {
  full_name: string;
  email: string;
  phone: string;
  location: string;
  target_role: string;
  headline: string;
}

export interface EducationItem {
  id: string;
  degree: string;
  institution: string;
  location: string;
  start_date: string;
  end_date: string;
  gpa: string;
  coursework: string;
}

export interface TechnicalSkills {
  languages: string[];
  frameworks: string[];
  databases: string[];
  tools: string[];
  cloud: string[];
  soft_skills: string[];
}

export interface ExperienceItem {
  id: string;
  company: string;
  role: string;
  location: string;
  start_date: string;
  end_date: string;
  current: boolean;
  bullets: string[];
}

export interface InternshipItem {
  id: string;
  company: string;
  role: string;
  location: string;
  start_date: string;
  end_date: string;
  bullets: string[];
}

export interface ProjectItem {
  id: string;
  name: string;
  role: string;
  tech_stack: string[];
  link: string;
  start_date: string;
  end_date: string;
  bullets: string[];
}

export interface CertificationItem {
  id: string;
  name: string;
  issuer: string;
  date: string;
  credential_id: string;
  url: string;
}

export interface AchievementItem {
  id: string;
  title: string;
  issuer: string;
  date: string;
  description: string;
}

export interface LanguageItem {
  id: string;
  name: string;
  proficiency: string;
}

export interface RelevantLinks {
  linkedin: string;
  github: string;
  portfolio: string;
  website: string;
  custom_links: Array<{ label: string; url: string }>;
}

export interface ResumeData {
  personal_info: PersonalInfo;
  summary: string;
  education: EducationItem[];
  skills: TechnicalSkills;
  experience: ExperienceItem[];
  internships: InternshipItem[];
  projects: ProjectItem[];
  certifications: CertificationItem[];
  achievements: AchievementItem[];
  languages: LanguageItem[];
  links: RelevantLinks;
  section_order: string[];
}

export interface ResumeRecord {
  id: string;
  user_id?: string;
  title: string;
  template_id: string;
  data: ResumeData;
  latest_ats_score: number | null;
  version_count: number;
  created_at: string;
  updated_at: string;
}

export interface ResumeVersion {
  id: string;
  resume_id: string;
  version_number: number;
  title: string;
  template_id: string;
  change_note: string;
  data: ResumeData;
  created_at: string;
}

export interface ATSAnalysisResult {
  overall_score: number;
  matched_keywords: string[];
  missing_keywords: string[];
  skills_gap: {
    matched_skills: string[];
    missing_skills: string[];
    additional_resume_skills: string[];
  };
  action_verbs_found: string[];
  contact_check: {
    has_email: boolean;
    has_phone: boolean;
    has_links: boolean;
  };
  readability: {
    word_count: number;
    bullet_count: number;
    quantified_metrics_count: number;
  };
  section_evaluation: Array<{
    section: string;
    score: number;
    status: string;
  }>;
  improvement_suggestions: string[];
  disclaimer: string;
}

export interface ATSAnalysisRecord {
  id: string;
  resume_id: string | null;
  resume_title: string;
  job_title: string;
  job_description_preview: string;
  overall_score: number;
  result: ATSAnalysisResult;
  created_at: string;
}

export interface JobMatchResult {
  provider: string;
  required_skills: string[];
  preferred_qualifications: string[];
  important_keywords: string[];
  missing_skills: string[];
  recommendations: string[];
  customized_summary: string;
  job_specific_bullets: string[];
}

export interface DashboardData {
  user: { id: string; full_name: string; target_role: string };
  stats: {
    total_resumes: number;
    average_ats_score: number | null;
    total_analyses: number;
  };
  recent_resumes: Array<{
    id: string;
    title: string;
    template_id: string;
    latest_ats_score: number | null;
    version_count: number;
    updated_at: string;
  }>;
  suggestions: string[];
  score_chart: Array<{ label: string; score: number; date: string }>;
}

export type AppRoute =
  | 'landing'
  | 'login'
  | 'register'
  | 'forgot-password'
  | 'dashboard'
  | 'builder'
  | 'ai-assistant'
  | 'ats-analyzer'
  | 'job-matcher'
  | 'templates'
  | 'history'
  | 'profile'
  | 'settings';
