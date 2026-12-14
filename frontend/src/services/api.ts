import type {
  ATSAnalysisRecord,
  DashboardData,
  JobMatchResult,
  ResumeData,
  ResumeRecord,
  ResumeVersion,
  User,
  UserSettings,
} from '../types';

const TOKEN_KEY = 'resumeforge_jwt';
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

function buildApiUrl(path: string): string {
  return API_BASE ? `${API_BASE}${path}` : path;
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(buildApiUrl(url), { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = typeof data.detail === 'string' ? data.detail : data.error || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

// Auth
export const authApi = {
  register(payload: {
    full_name: string;
    email: string;
    password: string;
    experience_level: string;
    target_role: string;
  }) {
    return apiFetch<{ access_token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  login(payload: { email: string; password: string }) {
    return apiFetch<{ access_token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  logout() {
    return apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  },
  forgotPassword(email: string) {
    return apiFetch<{ ok: boolean; message: string; dev_reset_token?: string }>(
      '/api/auth/forgot-password',
      { method: 'POST', body: JSON.stringify({ email }) }
    );
  },
  resetPassword(payload: { email: string; reset_token: string; new_password: string }) {
    return apiFetch<{ ok: boolean; message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  me() {
    return apiFetch<{ user: User }>('/api/auth/me');
  },
  updateProfile(payload: Partial<User> & { full_name: string }) {
    return apiFetch<{ user: User }>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  changePassword(payload: { current_password: string; new_password: string }) {
    return apiFetch<{ ok: boolean; message: string }>('/api/auth/change-password', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  updateSettings(payload: UserSettings) {
    return apiFetch<{ user: User }>('/api/auth/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
};

// Dashboard
export const dashboardApi = {
  get() {
    return apiFetch<DashboardData>('/api/dashboard');
  },
};

// Resumes
export const resumesApi = {
  list() {
    return apiFetch<{ resumes: ResumeRecord[] }>('/api/resumes');
  },
  get(id: string) {
    return apiFetch<{ resume: ResumeRecord }>(`/api/resumes/${encodeURIComponent(id)}`);
  },
  create(payload: { title: string; template_id: string; data: ResumeData; change_note?: string }) {
    return apiFetch<{ resume: ResumeRecord }>('/api/resumes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  update(
    id: string,
    payload: {
      title?: string;
      template_id?: string;
      data?: ResumeData;
      change_note?: string;
      save_version?: boolean;
    }
  ) {
    return apiFetch<{ resume: ResumeRecord }>(`/api/resumes/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  rename(id: string, title: string) {
    return apiFetch<{ resume: ResumeRecord }>(`/api/resumes/${encodeURIComponent(id)}/rename`, {
      method: 'PATCH',
      body: JSON.stringify({ title }),
    });
  },
  duplicate(id: string) {
    return apiFetch<{ resume: ResumeRecord }>(`/api/resumes/${encodeURIComponent(id)}/duplicate`, {
      method: 'POST',
    });
  },
  remove(id: string) {
    return apiFetch<{ deleted: boolean }>(`/api/resumes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
  versions(id: string) {
    return apiFetch<{ versions: ResumeVersion[] }>(`/api/resumes/${encodeURIComponent(id)}/versions`);
  },
  restoreVersion(id: string, versionId: string) {
    return apiFetch<{ resume: ResumeRecord }>(
      `/api/resumes/${encodeURIComponent(id)}/versions/${encodeURIComponent(versionId)}/restore`,
      { method: 'POST' }
    );
  },
  upload(file: File, title = '') {
    const form = new FormData();
    form.append('file', file);
    if (title) form.append('title', title);
    return apiFetch<{ resume: ResumeRecord; extracted_text: string }>('/api/resumes/upload', {
      method: 'POST',
      body: form,
    });
  },
  async downloadExport(id: string, format: 'pdf' | 'docx', templateId: string, filename: string) {
    const token = getStoredToken();
    const res = await fetch(
      buildApiUrl(
        `/api/resumes/${encodeURIComponent(id)}/export?format=${format}&template_id=${encodeURIComponent(templateId)}`
      ),
      { headers: token ? { Authorization: `Bearer ${token}` } : {} }
    );
    if (!res.ok) {
      throw new Error(`Failed to export ${format.toUpperCase()}`);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};

// ATS Analyzer
export const atsApi = {
  analyzeSaved(payload: { resume_id: string; job_description: string; job_title: string }) {
    return apiFetch<{ analysis: ATSAnalysisRecord }>('/api/ats/analyze-saved', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  analyzeUpload(file: File, jobDescription: string, jobTitle: string) {
    const form = new FormData();
    form.append('file', file);
    form.append('job_description', jobDescription);
    form.append('job_title', jobTitle);
    return apiFetch<{ analysis: ATSAnalysisRecord; extracted_text: string }>(
      '/api/ats/analyze-upload',
      { method: 'POST', body: form }
    );
  },
  history() {
    return apiFetch<{ analyses: ATSAnalysisRecord[] }>('/api/ats/history');
  },
};

// AI Assistant & Job Matching
export const aiApi = {
  generate(payload: {
    action: 'summary' | 'bullets' | 'grammar' | 'achievements' | 'skills' | 'project' | 'experience' | 'customize';
    input_text: string;
    target_role?: string;
    job_description?: string;
    tone?: string;
    context?: Record<string, unknown>;
  }) {
    return apiFetch<{
      provider: string;
      result_text: string;
      bullets: string[];
      suggested_skills: string[];
      notes: string;
    }>('/api/ai/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  jobMatch(payload: {
    resume_id?: string;
    resume_text?: string;
    job_title: string;
    company_name: string;
    job_description: string;
  }) {
    return apiFetch<{
      id: string;
      estimated_ats_score: number;
      disclaimer: string;
      match: JobMatchResult;
    }>('/api/ai/job-match', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  jobMatchesHistory() {
    return apiFetch<{
      job_matches: Array<{
        id: string;
        job_title: string;
        company_name: string;
        resume_title: string;
        estimated_ats_score: number;
        match: JobMatchResult;
        created_at: string;
      }>;
    }>('/api/ai/job-matches');
  },
  saveTailored(payload: {
    source_resume_id: string;
    new_title: string;
    tailored_summary: string;
    suggested_bullets: string[];
    added_skills: string[];
    job_title: string;
  }) {
    return apiFetch<{ resume: ResumeRecord }>('/api/ai/save-tailored', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
