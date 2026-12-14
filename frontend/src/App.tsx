import React, { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SidebarLayout } from './components/SidebarLayout';
import { LandingPage } from './pages/LandingPage';
import { AuthPages } from './pages/AuthPages';
import { DashboardPage } from './pages/DashboardPage';
import { ResumeBuilderPage } from './pages/ResumeBuilderPage';
import { AIAssistantPage } from './pages/AIAssistantPage';
import { ATSScorePage } from './pages/ATSScorePage';
import { JobMatcherPage } from './pages/JobMatcherPage';
import { TemplatesPage } from './pages/TemplatesPage';
import { ResumeHistoryPage } from './pages/ResumeHistoryPage';
import { ProfilePage, SettingsPage } from './pages/ProfileSettingsPages';
import type { AppRoute } from './types';

const AppRouter: React.FC = () => {
  const { user, loading, logout } = useAuth();
  const [route, setRoute] = useState<AppRoute>('landing');
  const [activeResumeId, setActiveResumeId] = useState<string | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!loading) {
      if (user && (route === 'landing' || route === 'login' || route === 'register' || route === 'forgot-password')) {
        setRoute('dashboard');
      } else if (!user && route !== 'landing' && route !== 'login' && route !== 'register' && route !== 'forgot-password') {
        setRoute('login');
      }
    }
  }, [user, loading, route]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0F172A] text-white flex items-center justify-center">
        <div className="text-sm font-medium text-slate-300">Loading ResumeForge ATS...</div>
      </div>
    );
  }

  if (!user) {
    if (route === 'login' || route === 'register' || route === 'forgot-password') {
      return <AuthPages mode={route} onNavigate={setRoute} />;
    }
    return <LandingPage onNavigate={setRoute} />;
  }

  const handleCreateNew = () => {
    setActiveResumeId(null);
    setSelectedTemplateId(user.settings?.default_template || 'modern-professional');
    setRoute('builder');
  };

  const handleOpenResume = (id: string) => {
    setActiveResumeId(id);
    setSelectedTemplateId(undefined);
    setRoute('builder');
  };

  const handleUseTemplate = (tplId: string, resumeId: string | null) => {
    setActiveResumeId(resumeId);
    setSelectedTemplateId(tplId);
    setRoute('builder');
  };

  const handleLogout = async () => {
    await logout();
    setActiveResumeId(null);
    setRoute('landing');
  };

  return (
    <SidebarLayout user={user} activeRoute={route} onNavigate={setRoute} onLogout={handleLogout}>
      {route === 'dashboard' && (
        <DashboardPage
          onCreateNew={handleCreateNew}
          onOpenResume={handleOpenResume}
          onNavigate={setRoute}
        />
      )}
      {route === 'builder' && (
        <ResumeBuilderPage
          activeResumeId={activeResumeId}
          initialTemplateId={selectedTemplateId}
          onResumeSaved={(r) => setActiveResumeId(r.id)}
        />
      )}
      {route === 'ai-assistant' && <AIAssistantPage />}
      {route === 'ats-analyzer' && <ATSScorePage />}
      {route === 'job-matcher' && <JobMatcherPage onOpenResume={handleOpenResume} />}
      {route === 'templates' && <TemplatesPage onUseTemplate={handleUseTemplate} />}
      {route === 'history' && <ResumeHistoryPage onEditResume={handleOpenResume} />}
      {route === 'profile' && <ProfilePage />}
      {route === 'settings' && <SettingsPage />}
    </SidebarLayout>
  );
};

export function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}

export default App;
