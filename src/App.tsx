import React, { useEffect, useState } from 'react';
import { UniversityProvider, useUniversity } from './university/context/UniversityContext';
import { Sidebar } from './university/components/Sidebar';
import { TopBar } from './university/components/TopBar';
import { DashboardView } from './university/components/DashboardView';
import { ProfileView } from './university/components/ProfileView';
import { ScheduleView } from './university/components/ScheduleView';
import { AttendanceView } from './university/components/AttendanceView';
import { GradesView } from './university/components/GradesView';
import { ELearningView } from './university/components/ELearningView';
import { LibraryView } from './university/components/LibraryView';
import { AnalyticsView } from './university/components/AnalyticsView';
import { RequestsView } from './university/components/RequestsView';
import { CampusView } from './university/components/CampusView';
import { NotificationsView } from './university/components/NotificationsView';
import { SecurityView } from './university/components/SecurityView';
import { AuthView } from './university/components/AuthView';
import { CREATOR_AVATAR_IMAGE } from './university/seedData';
import { HiddenCatalogMiniApp } from './components/HiddenCatalogMiniApp';
import { GoogleSearchMiniApp } from './components/GoogleSearchMiniApp';
import { YouTubeMiniApp } from './components/YouTubeMiniApp';
import { JanaTubeMiniApp } from './components/JanaTubeMiniApp';
import { NetflixMiniApp } from './components/NetflixMiniApp';
import { InstagramMiniApp } from './components/InstagramMiniApp';
import { ArenaMiniApp } from './components/ArenaMiniApp';
import { MobilePayMiniApp } from './components/MobilePayMiniApp';
import { AtmosphereBackdrop } from './components/AtmosphereBackdrop';
import { resolveDailyAtmosphere } from './utils/atmosphere';

const WorkspaceShell: React.FC = () => {
  const { activeModule, isAuthenticated } = useUniversity();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;

    let ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (!ogUrl) {
      ogUrl = document.createElement('meta');
      ogUrl.setAttribute('property', 'og:url');
      document.head.appendChild(ogUrl);
    }
    ogUrl.content = canonicalUrl;
  }, []);

  if (!isAuthenticated) {
    return <AuthView />;
  }

  const renderModule = () => {
    switch (activeModule) {
      case 'dashboard':
        return <DashboardView />;
      case 'profile':
        return <ProfileView />;
      case 'schedule':
        return <ScheduleView />;
      case 'attendance':
        return <AttendanceView />;
      case 'grades':
        return <GradesView />;
      case 'elearning':
        return <ELearningView />;
      case 'library':
        return <LibraryView />;
      case 'analytics':
        return <AnalyticsView />;
      case 'requests':
        return <RequestsView />;
      case 'campus':
        return <CampusView />;
      case 'notifications':
        return <NotificationsView />;
      case 'security':
        return <SecurityView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F5F7FB] dark:bg-[#070B14] text-slate-900 dark:text-slate-100">
      <Sidebar mobileOpen={mobileMenuOpen} onCloseMobile={() => setMobileMenuOpen(false)} />
      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 py-6 lg:px-8 lg:py-7">
          {renderModule()}
        </main>
        <footer className="px-4 py-4 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/70 text-[12px] text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2.5">
            <img
              src={CREATOR_AVATAR_IMAGE}
              alt="Abdiqodirov Elbek"
              referrerPolicy="no-referrer"
              className="h-7 w-7 rounded-md object-cover object-top border border-slate-200 dark:border-slate-700 bg-white shrink-0"
            />
            <span className="font-medium text-slate-700 dark:text-slate-200">
              Abdiqodirov Elbek yaratgan loyiha
            </span>
          </div>
          <span className="font-mono tabular-nums">Cinerova talabasi · 2026–2027</span>
        </footer>
      </div>
    </div>
  );
};

export function App() {
  const pathname =
    typeof window !== 'undefined' ? window.location.pathname.replace(/\/+$/, '') || '/' : '/';

  if (pathname === "/maxfiy") {
    return <HiddenCatalogMiniApp />;
  }
  if (pathname === "/google" || pathname === "/qidiruv") {
    return <GoogleSearchMiniApp />;
  }
  if (pathname === "/youtube") {
    return <YouTubeMiniApp />;
  }
  if (pathname === "/janatube") {
    return <JanaTubeMiniApp />;
  }
  if (pathname === "/uzmovi" || pathname === "/kino") {
    return <NetflixMiniApp />;
  }
  if (pathname === "/lenta") {
    return <InstagramMiniApp />;
  }
  if (pathname === "/arena") {
    return <ArenaMiniApp />;
  }
  if (pathname === "/pay" || pathname === "/tolov") {
    return (
      <>
        <AtmosphereBackdrop atmosphere={resolveDailyAtmosphere()} intensity="subtle" />
        <MobilePayMiniApp />
      </>
    );
  }

  return (
    <UniversityProvider>
      <WorkspaceShell />
    </UniversityProvider>
  );
}

export default App;
