import React from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  CalendarDays,
  FileText,
  GraduationCap,
  Laptop,
  LayoutDashboard,
  LogOut,
  QrCode,
  ShieldCheck,
  UserCircle,
  X,
} from 'lucide-react';
import { useUniversity } from '../context/UniversityContext';
import type { ModuleId, UserRole } from '../types';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_GROUPS: {
  key: 'main' | 'academic' | 'campus' | 'system';
  items: { id: ModuleId; icon: React.ComponentType<{ className?: string }> }[];
}[] = [
  {
    key: 'main',
    items: [
      { id: 'dashboard', icon: LayoutDashboard },
      { id: 'profile', icon: UserCircle },
    ],
  },
  {
    key: 'academic',
    items: [
      { id: 'schedule', icon: CalendarDays },
      { id: 'attendance', icon: QrCode },
      { id: 'grades', icon: GraduationCap },
      { id: 'elearning', icon: Laptop },
      { id: 'library', icon: BookOpen },
    ],
  },
  {
    key: 'campus',
    items: [
      { id: 'requests', icon: FileText },
      { id: 'campus', icon: Building2 },
      { id: 'notifications', icon: Bell },
    ],
  },
  {
    key: 'system',
    items: [
      { id: 'analytics', icon: BarChart3 },
      { id: 'security', icon: ShieldCheck },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, onCloseMobile }) => {
  const { activeModule, setActiveModule, t, role, setRole, currentUser, unreadCount, logout, language } = useUniversity();

  const handleSelect = (id: ModuleId) => {
    setActiveModule(id);
    onCloseMobile();
  };

  const roles: UserRole[] = ['student', 'teacher', 'dean', 'admin'];

  const content = (
    <div className="flex h-full flex-col bg-white dark:bg-[#0B101D] border-r border-slate-200 dark:border-slate-800/80 select-none">
      {/* Brand header */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-slate-200 dark:border-slate-800/80 shrink-0">
        <button
          onClick={() => handleSelect('dashboard')}
          className="flex items-center gap-3 text-left min-w-0"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#5B4DF5] text-white font-display font-bold text-sm">
            CT
          </span>
          <span className="font-display font-bold text-[15px] tracking-tight text-slate-900 dark:text-white truncate whitespace-nowrap">
            {t.appName}
          </span>
        </button>
        <button
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label={t.common.close}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation groups */}
      <nav className="flex-1 overflow-y-auto su-scrollbar px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.key}>
            <div className="px-3 mb-1.5 text-[11px] font-medium tracking-wide text-slate-500 dark:text-slate-400">
              {t.navGroups[group.key]}
            </div>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.id;
                const showUnread = item.id === 'notifications' && unreadCount > 0;
                return (
                  <li key={item.id}>
                    <button
                      onClick={() => handleSelect(item.id)}
                      className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#5B4DF5]/10 text-[#4F46E5] dark:bg-[#5B4DF5]/20 dark:text-[#A59BFF]'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#5B4DF5] dark:text-[#A59BFF]' : ''}`} />
                        <span className="truncate">{t.modules[item.id]}</span>
                      </span>
                      {showUnread && (
                        <span className="text-[11px] font-mono tabular-nums font-semibold text-[#5B4DF5] dark:text-[#A59BFF]">
                          {unreadCount}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Role switcher & active account footer */}
      <div className="border-t border-slate-200 dark:border-slate-800/80 p-3.5 space-y-3 shrink-0">
        <div>
          <label
            htmlFor="su-role-select"
            className="block px-1 mb-1 text-[11px] font-medium text-slate-500 dark:text-slate-400"
          >
            {t.roleLabel}
          </label>
          <select
            id="su-role-select"
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#111827] px-2.5 py-2 text-[13px] font-medium text-slate-900 dark:text-slate-100 cursor-pointer"
          >
            {roles.map((r) => (
              <option key={r} value={r}>
                {t.roles[r]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => handleSelect('profile')}
            className="flex-1 min-w-0 flex items-center gap-2.5 rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors text-left"
          >
            <img
              src={currentUser.avatar}
              alt={currentUser.fullName}
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                {currentUser.fullName}
              </div>
              <div className="text-[11.5px] text-slate-500 dark:text-slate-400 truncate">
                {t.roles[role]}
                {currentUser.group ? ` · ${currentUser.group}` : ''}
              </div>
            </div>
          </button>
          <button
            onClick={logout}
            className="p-2 rounded-lg text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors shrink-0"
            title={language === 'ru' ? 'Выйти' : language === 'en' ? 'Sign out' : 'Chiqish'}
            aria-label={language === 'ru' ? 'Выйти' : language === 'en' ? 'Sign out' : 'Chiqish'}
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">{content}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full">{content}</aside>
        </div>
      )}
    </>
  );
};
