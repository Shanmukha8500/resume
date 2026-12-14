import React, { useState } from 'react';
import { User as UserIcon, Settings, Save, KeyRound } from 'lucide-react';
import { authApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { RESUME_TEMPLATES } from '../data/templates';

export const ProfilePage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [location, setLocation] = useState(user?.location || '');
  const [targetRole, setTargetRole] = useState(user?.target_role || '');
  const [expLevel, setExpLevel] = useState(user?.experience_level || 'fresher');
  const [bio, setBio] = useState(user?.bio || '');
  const [linkedin, setLinkedin] = useState(user?.linkedin || '');
  const [github, setGithub] = useState(user?.github || '');
  const [portfolio, setPortfolio] = useState(user?.portfolio || '');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      await authApi.updateProfile({
        full_name: fullName,
        phone,
        location,
        target_role: targetRole,
        experience_level: expLevel,
        bio,
        linkedin,
        github,
        portfolio,
      });
      await refreshUser();
      setMsg('Profile updated successfully.');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <h1 className="text-2xl font-extrabold text-[#0F172A] flex items-center gap-2">
          <UserIcon className="w-6 h-6 text-[#2563EB]" />
          <span>User Profile</span>
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Manage your personal career details and default contact links.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        {msg && <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800">{msg}</div>}
        {err && <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-700">{err}</div>}

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-slate-600">Full Name</label>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Email (Account ID)</label>
            <input
              disabled
              value={user?.email || ''}
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-500"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Phone</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Location</label>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Target Role</label>
            <input
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Experience Level</label>
            <select
              value={expLevel}
              onChange={(e) => setExpLevel(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            >
              <option value="student">Student</option>
              <option value="fresher">Fresher</option>
              <option value="mid">Mid-Level</option>
              <option value="senior">Experienced</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">LinkedIn URL</label>
            <input
              value={linkedin}
              onChange={(e) => setLinkedin(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">GitHub URL</label>
            <input
              value={github}
              onChange={(e) => setGithub(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-slate-600">Portfolio URL</label>
            <input
              value={portfolio}
              onChange={(e) => setPortfolio(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-slate-600">Career Bio</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save Profile'}</span>
        </button>
      </form>
    </div>
  );
};

export const SettingsPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [defaultTemplate, setDefaultTemplate] = useState(
    user?.settings?.default_template || 'modern-professional'
  );
  const [tone, setTone] = useState(user?.settings?.preferred_ai_tone || 'concise-impact');
  const [notifications, setNotifications] = useState(user?.settings?.email_notifications ?? true);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const savePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    try {
      await authApi.updateSettings({
        default_template: defaultTemplate,
        preferred_ai_tone: tone,
        email_notifications: notifications,
      });
      await refreshUser();
      setMsg('Preferences saved.');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to save preferences.');
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    try {
      const res = await authApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setMsg(res.message);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Password update failed.');
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <h1 className="text-2xl font-extrabold text-[#0F172A] flex items-center gap-2">
          <Settings className="w-6 h-6 text-[#2563EB]" />
          <span>Account &amp; Workspace Settings</span>
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Configure your default ATS template, AI writing tone, and account security.
        </p>
      </div>

      {msg && <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800">{msg}</div>}
      {err && <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-700">{err}</div>}

      <form onSubmit={savePreferences} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <h2 className="font-bold text-base text-[#0F172A]">Builder &amp; AI Preferences</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-slate-600">Default Resume Template</label>
            <select
              value={defaultTemplate}
              onChange={(e) => setDefaultTemplate(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            >
              {RESUME_TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Preferred AI Writing Tone</label>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            >
              <option value="concise-impact">Concise &amp; Impact-Focused</option>
              <option value="executive">Executive / Senior</option>
              <option value="academic-fresher">Student / Engineering Fresher</option>
            </select>
          </div>
        </div>
        <label className="inline-flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={notifications}
            onChange={(e) => setNotifications(e.target.checked)}
          />
          Enable workspace tips and ATS reminder banners
        </label>
        <div>
          <button type="submit" className="px-5 py-2 rounded-xl bg-[#2563EB] text-white text-sm font-semibold">
            Save Preferences
          </button>
        </div>
      </form>

      <form onSubmit={handlePasswordChange} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <h2 className="font-bold text-base text-[#0F172A] flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-[#2563EB]" /> Change Password
        </h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <input
            type="password"
            required
            placeholder="Current Password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="New Password (min 6 chars)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
        </div>
        <button type="submit" className="px-5 py-2 rounded-xl bg-[#0F172A] text-white text-sm font-semibold">
          Update Password
        </button>
      </form>
    </div>
  );
};
