import React, { useMemo, useRef, useState, useEffect } from 'react';
import { Bell, Menu, Moon, Search, Sun, X } from 'lucide-react';
import { useUniversity } from '../context/UniversityContext';
import { CAMPUS_ROOMS, LIBRARY_BOOKS } from '../seedData';
import type { Language, ModuleId } from '../types';

interface TopBarProps {
  onOpenMobileMenu: () => void;
}

interface SearchHit {
  id: string;
  title: string;
  subtitle: string;
  target: ModuleId;
}

export const TopBar: React.FC<TopBarProps> = ({ onOpenMobileMenu }) => {
  const {
    activeModule,
    setActiveModule,
    t,
    theme,
    toggleTheme,
    language,
    setLanguage,
    subjects,
    notifications,
    unreadCount,
    markAllNotificationsRead,
    markNotificationRead,
    grades,
  } = useUniversity();

  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const searchResults = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const hits: SearchHit[] = [];

    if ('cinerova talabasi'.includes(q) || 'abdiqodirov elbek'.includes(q) || 'smart university'.includes(q)) {
      hits.push({
        id: 'proj-cinerova',
        title: 'Cinerova talabasi',
        subtitle: 'Abdiqodirov Elbek yaratgan loyiha · Bosh sahifa',
        target: 'dashboard',
      });
    }

    (Object.keys(t.modules) as ModuleId[]).forEach((modId) => {
      const label = t.modules[modId];
      if (label.toLowerCase().includes(q)) {
        hits.push({
          id: `mod-${modId}`,
          title: label,
          subtitle: `Cinerova talabasi · Bo‘lim`,
          target: modId,
        });
      }
    });

    subjects.forEach((s) => {
      const name = s.name[language];
      if (name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q) || s.teacherName.toLowerCase().includes(q)) {
        hits.push({
          id: `sub-${s.id}`,
          title: name,
          subtitle: `${s.code} · ${s.teacherName}`,
          target: 'elearning',
        });
      }
    });

    LIBRARY_BOOKS.forEach((b) => {
      if (b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q)) {
        hits.push({
          id: `bk-${b.id}`,
          title: b.title,
          subtitle: `${t.modules.library} · ${b.author}`,
          target: 'library',
        });
      }
    });

    CAMPUS_ROOMS.forEach((r) => {
      if (r.number.toLowerCase().includes(q) || (r.currentClass || '').toLowerCase().includes(q)) {
        hits.push({
          id: `rm-${r.id}`,
          title: r.number,
          subtitle: `${t.modules.campus} · ${r.equipment}`,
          target: 'campus',
        });
      }
    });

    const seenStudents = new Set<string>();
    grades.forEach((g) => {
      if (!seenStudents.has(g.studentId) && g.studentName.toLowerCase().includes(q)) {
        seenStudents.add(g.studentId);
        hits.push({
          id: `st-${g.studentId}`,
          title: g.studentName,
          subtitle: `${g.group} · ${t.modules.grades}`,
          target: 'grades',
        });
      }
    });

    return hits.slice(0, 7);
  }, [grades, language, query, subjects, t.modules.campus, t.modules.grades, t.modules.library]);

  const langs: { code: Language; label: string }[] = [
    { code: 'uz', label: 'UZ' },
    { code: 'ru', label: 'RU' },
    { code: 'en', label: 'EN' },
  ];

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#0B101D]/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800/80 px-4 lg:px-8 flex items-center justify-between gap-4">
      {/* Left: mobile menu + current module title */}
      <div className="flex items-center gap-3 min-w-0 shrink-0">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h1 className="font-display font-semibold text-[16px] lg:text-[18px] text-slate-900 dark:text-white truncate whitespace-nowrap">
            {t.modules[activeModule]}
          </h1>
          <p className="hidden sm:block text-[11.5px] text-slate-500 dark:text-slate-400 truncate whitespace-nowrap">
            {t.termLabel}
          </p>
        </div>
      </div>

      {/* Center: Global Search */}
      <div ref={searchRef} className="relative flex-1 max-w-md hidden md:block">
        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={query}
          onFocus={() => setSearchFocused(true)}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.searchPlaceholder}
          className="w-full h-9 pl-9 pr-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111827] text-[13px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#5B4DF5] dark:focus:border-[#6D5EF8] outline-none transition-colors"
        />
        {query && (
          <button
            onClick={() => setQuery('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            aria-label={t.common.close}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}

        {searchFocused && query.trim().length > 0 && (
          <div className="absolute left-0 right-0 mt-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] shadow-lg overflow-hidden z-40">
            {searchResults.length === 0 ? (
              <div className="px-4 py-5 text-center text-[13px] text-slate-500 dark:text-slate-400">
                {t.noSearchResults}
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {searchResults.map((hit) => (
                  <li key={hit.id}>
                    <button
                      onClick={() => {
                        setActiveModule(hit.target);
                        setSearchFocused(false);
                        setQuery('');
                      }}
                      className="w-full px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                    >
                      <div className="text-[13px] font-medium text-slate-900 dark:text-slate-100 truncate">
                        {hit.title}
                      </div>
                      <div className="text-[11.5px] text-slate-500 dark:text-slate-400 truncate">
                        {hit.subtitle}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Right: Language switch, theme toggle, notifications */}
      <div className="flex items-center gap-2 shrink-0">
        <div
          className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800"
          role="group"
          aria-label="Language"
        >
          {langs.map((l) => (
            <button
              key={l.code}
              onClick={() => setLanguage(l.code)}
              className={`px-2 py-1 text-[11.5px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                language === l.code
                  ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>

        <button
          onClick={toggleTheme}
          className="h-9 w-9 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          title={theme === 'dark' ? t.lightMode : t.darkMode}
          aria-label={theme === 'dark' ? t.lightMode : t.darkMode}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <div ref={notifRef} className="relative">
          <button
            onClick={() => setNotifOpen((v) => !v)}
            className="h-9 px-2.5 flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 whitespace-nowrap"
            aria-label={t.notifications}
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="font-mono text-[11px] font-semibold tabular-nums text-[#5B4DF5] dark:text-[#A59BFF]">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] shadow-xl overflow-hidden z-40">
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-slate-900 dark:text-white">
                  {t.notifications}
                </span>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllNotificationsRead}
                    className="text-[11.5px] font-medium text-[#5B4DF5] dark:text-[#A59BFF] hover:underline whitespace-nowrap"
                  >
                    {t.markAllRead}
                  </button>
                )}
              </div>
              <ul className="max-h-72 overflow-y-auto su-scrollbar divide-y divide-slate-100 dark:divide-slate-800/80">
                {notifications.slice(0, 6).map((n) => (
                  <li key={n.id}>
                    <button
                      onClick={() => {
                        markNotificationRead(n.id);
                        setNotifOpen(false);
                        setActiveModule('notifications');
                      }}
                      className={`w-full px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60 ${
                        !n.read ? 'bg-[#5B4DF5]/[0.04] dark:bg-[#5B4DF5]/[0.08]' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[13px] font-medium text-slate-900 dark:text-slate-100 leading-snug">
                          {n.title}
                        </span>
                      </div>
                      <p className="mt-1 text-[12px] text-slate-500 dark:text-slate-400 line-clamp-2">
                        {n.body}
                      </p>
                      <div className="mt-1.5 text-[11px] font-mono tabular-nums text-slate-400">
                        {n.createdAt} · {n.author}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
              <button
                onClick={() => {
                  setNotifOpen(false);
                  setActiveModule('notifications');
                }}
                className="w-full py-2.5 text-center text-[12.5px] font-medium text-slate-700 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                {t.dashboard.viewAll}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
