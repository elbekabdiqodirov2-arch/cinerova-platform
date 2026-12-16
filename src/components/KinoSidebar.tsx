import {
  BarChart3,
  Bot,
  Cpu,
  Crown,
  Film,
  Megaphone,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Terminal,
  UserCog,
  Users,
  X,
} from "lucide-react";
import type { DashboardSection } from "../types/kino";

interface KinoSidebarProps {
  activeSection: DashboardSection;
  onSelectSection: (section: DashboardSection) => void;
  movieCount: number;
  activeChannelCount: number;
  pendingPaymentsCount: number;
  personalBotsCount: number;
  teamCount: number;
  aiAlertsCount?: number;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

export function KinoSidebar({
  activeSection,
  onSelectSection,
  movieCount,
  activeChannelCount,
  pendingPaymentsCount,
  personalBotsCount,
  teamCount,
  aiAlertsCount = 0,
  theme,
  onToggleTheme,
  isOpenMobile,
  onCloseMobile,
}: KinoSidebarProps) {
  const navItems: Array<{
    id: DashboardSection;
    label: string;
    icon: typeof BarChart3;
    count?: number;
  }> = [
    { id: "overview", label: "Umumiy ko‘rsatkich", icon: BarChart3 },
    { id: "catalog", label: "Kino katalogi", icon: Film, count: movieCount },
    {
      id: "payments",
      label: "Premium va To‘lovlar",
      icon: Crown,
      count: pendingPaymentsCount > 0 ? pendingPaymentsCount : undefined,
    },
    { id: "broadcasts", label: "Reklama va Xabarlar", icon: Megaphone },
    {
      id: "channels",
      label: "Obuna va Import",
      icon: ShieldCheck,
      count: activeChannelCount,
    },
    {
      id: "bots",
      label: "Shaxsiy botlar",
      icon: Cpu,
      count: personalBotsCount,
    },
    {
      id: "team",
      label: "Jamoa va Vakolatlar",
      icon: UserCog,
      count: teamCount,
    },
    { id: "users", label: "Mijozlar va Buyurtma", icon: Users },
    {
      id: "ai_center",
      label: "AI Markazi va Hisobot",
      icon: Sparkles,
      count: aiAlertsCount > 0 ? aiAlertsCount : undefined,
    },
    { id: "commands", label: "Buyruqlar jadvali", icon: Terminal },
    { id: "telegram", label: "Telegram va Sozlama", icon: Bot },
  ];

  const content = (
    <div className="flex h-full flex-col bg-white dark:bg-[#111827] border-r border-slate-200 dark:border-slate-800">
      <div className="flex h-16 items-center justify-between px-5 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="min-w-0">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap block leading-tight">
            CINEROVA
          </span>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap block">
            Premium Kino Platformasi
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Menyuni yopish"
          className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav
        className="flex-1 p-3 space-y-1 overflow-y-auto"
        aria-label="Asosiy boshqaruv menyusi"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectSection(item.id);
                onCloseMobile();
              }}
              className={`w-full min-h-10 px-3 py-2 rounded-lg flex items-center justify-between gap-2 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] ${
                active
                  ? "bg-[#1D4ED8]/10 text-[#1D4ED8] dark:bg-blue-500/15 dark:text-blue-400"
                  : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60"
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.count === "number" && (
                <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5 shrink-0">
        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between gap-2 px-1 min-w-0">
          <span className="truncate">SQLite: cinerova.db</span>
          <span className="shrink-0">Özbek tili</span>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          className="w-full min-h-10 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] min-w-0"
        >
          <span className="truncate">{theme === "dark" ? "Yoruğ rejim" : "Qoronği rejim"}</span>
          {theme === "dark" ? (
            <Sun className="h-4 w-4 text-amber-400 shrink-0" />
          ) : (
            <Moon className="h-4 w-4 text-slate-500 shrink-0" />
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[260px] shrink-0 h-full">
        {content}
      </aside>

      {isOpenMobile && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl overflow-hidden">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
