import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, QrCode, CalendarDays, GraduationCap, FileText } from 'lucide-react';
import { useUniversity } from '../context/UniversityContext';
import { CAMPUS_HERO_IMAGE, FACULTY_STATS, TREND_DATA } from '../seedData';
import { calculateWeightedGpa } from '../utils';

type Timeframe = 'week' | 'month' | 'term';

export const DashboardView: React.FC = () => {
  const {
    t,
    language,
    role,
    currentUser,
    theme,
    schedule,
    grades,
    assignments,
    requests,
    attendance,
    notifications,
    setActiveModule,
  } = useUniversity();

  const [timeframe, setTimeframe] = useState<Timeframe>('week');

  const studentGrades = useMemo(
    () => grades.filter((g) => g.studentId === 'stu-2026-0142'),
    [grades]
  );
  const myGpa = useMemo(() => calculateWeightedGpa(studentGrades, 4), [studentGrades]);

  const personalAttendanceRate = useMemo(() => {
    const mine = attendance.filter((a) => a.studentId === 'stu-2026-0142');
    if (mine.length === 0) return 96;
    const attended = mine.filter((a) => a.status !== 'absent').length;
    return Number(((attended / mine.length) * 100).toFixed(1));
  }, [attendance]);

  const totalStudents = useMemo(() => FACULTY_STATS.reduce((sum, f) => sum + f.students, 0), []);
  const totalTeachers = useMemo(() => FACULTY_STATS.reduce((sum, f) => sum + f.teachers, 0), []);
  const avgAttendanceAll = useMemo(
    () => Number((FACULTY_STATS.reduce((sum, f) => sum + f.attendanceRate, 0) / FACULTY_STATS.length).toFixed(1)),
    []
  );
  const avgGpaAll = useMemo(
    () => Number((FACULTY_STATS.reduce((sum, f) => sum + f.avgGpa, 0) / FACULTY_STATS.length).toFixed(2)),
    []
  );

  const pendingTasksCount = assignments.filter((a) => a.status === 'pending').length;
  const openRequestsCount = requests.filter((r) => r.status === 'submitted' || r.status === 'in_review').length;
  const todayLessons = schedule.filter((s) => s.day === 'mon');

  const kpis = useMemo(() => {
    if (role === 'student') {
      return [
        { label: t.dashboard.myGpa, value: myGpa.toFixed(2), delta: '+0.14 vs 2025' },
        { label: t.dashboard.myAttendance, value: `${personalAttendanceRate}%`, delta: 'ATT-21 · 3-kurs' },
        { label: t.dashboard.todayLessons, value: String(todayLessons.length), delta: 'Dushanba · 08:30' },
        { label: t.dashboard.pendingTasks, value: String(pendingTasksCount), delta: 'Muddat: 2027-01-05' },
      ];
    }
    if (role === 'teacher') {
      return [
        { label: t.dashboard.groupsManaged, value: '6', delta: 'ATT · DIF · AXB' },
        { label: t.dashboard.avgAttendance, value: `${avgAttendanceAll}%`, delta: '+1.8% oy davomida' },
        { label: t.dashboard.todayLessons, value: String(todayLessons.length), delta: 'A-204 · B-305' },
        { label: t.dashboard.pendingTasks, value: String(assignments.filter((a) => a.status === 'submitted').length), delta: 'Baholash kutilmoqda' },
      ];
    }
    return [
      { label: t.dashboard.totalStudents, value: totalStudents.toLocaleString('uz-UZ'), delta: '5 ta fakultet' },
      { label: t.dashboard.activeTeachers, value: String(totalTeachers), delta: '152 ta guruh' },
      { label: t.dashboard.avgAttendance, value: `${avgAttendanceAll}%`, delta: '+2.1% semestr bo‘yicha' },
      {
        label: role === 'dean' ? t.dashboard.openRequests : t.dashboard.avgGpa,
        value: role === 'dean' ? String(openRequestsCount) : avgGpaAll.toFixed(2),
        delta: role === 'dean' ? 'Dekanat nazoratida' : '4.0 shkalada',
      },
    ];
  }, [
    assignments,
    avgAttendanceAll,
    avgGpaAll,
    myGpa,
    openRequestsCount,
    pendingTasksCount,
    personalAttendanceRate,
    role,
    t.dashboard,
    todayLessons.length,
    totalStudents,
    totalTeachers,
  ]);

  const trendData = TREND_DATA[timeframe];
  const facultyChartData = useMemo(
    () =>
      FACULTY_STATS.map((f) => ({
        code: f.code,
        name: f.name[language],
        attendance: f.attendanceRate,
        gpa: Number((f.avgGpa * 25).toFixed(1)),
        rawGpa: f.avgGpa,
      })),
    [language]
  );

  const axisColor = theme === 'dark' ? '#94A3B8' : '#64748B';
  const gridColor = theme === 'dark' ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.08)';
  const tooltipBg = theme === 'dark' ? '#0F172A' : '#FFFFFF';
  const tooltipBorder = theme === 'dark' ? '#1E293B' : '#E2E8F0';

  return (
    <div className="space-y-6">
      {/* Compact Welcome Hero Banner */}
      <section className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 text-white min-h-[168px] flex items-end">
        <img
          src={CAMPUS_HERO_IMAGE}
          alt="SMART UNIVERSITY Campus"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#070B14]/95 via-[#070B14]/80 to-[#1E1B4B]/45"
          aria-hidden="true"
        />
        <div className="relative z-10 w-full p-6 lg:p-7 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="max-w-xl">
            <p className="text-[12px] font-medium text-indigo-200/90">
              {t.roles[role]} · {currentUser.faculty}
            </p>
            <h2 className="mt-1.5 font-display text-2xl lg:text-[28px] font-bold tracking-tight text-white [text-wrap:balance]">
              {t.dashboard.welcome}, {currentUser.fullName.split(' ')[0]}
            </h2>
            <p className="mt-1.5 text-[13.5px] text-slate-300 leading-relaxed">
              {t.dashboard.subtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => setActiveModule('attendance')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#5B4DF5] hover:bg-[#4E40E4] text-white text-[13px] font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <QrCode className="h-4 w-4" />
              {t.dashboard.quickQr}
            </button>
            <button
              onClick={() => setActiveModule('grades')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <GraduationCap className="h-4 w-4" />
              {t.dashboard.quickGrades}
            </button>
          </div>
        </div>
      </section>

      {/* 4 Primary KPI Cards (single elevation, hairline border) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] p-5"
          >
            <div className="text-[12.5px] font-medium text-slate-500 dark:text-slate-400">
              {kpi.label}
            </div>
            <div className="mt-2 font-display text-[28px] font-bold tracking-tight text-slate-900 dark:text-white tabular-nums leading-none">
              {kpi.value}
            </div>
            <div className="mt-2.5 text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
              {kpi.delta}
            </div>
          </div>
        ))}
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Attendance & Progress Area Chart */}
        <div className="xl:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] p-5 lg:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="font-display font-semibold text-[15.5px] text-slate-900 dark:text-white">
                {t.dashboard.attendanceTrend}
              </h3>
              <div className="mt-1 flex items-center gap-4 text-[12px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-xs bg-[#5B4DF5]" aria-hidden="true" />
                  {t.dashboard.attendanceLegend}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-xs bg-[#10B981]" aria-hidden="true" />
                  {t.dashboard.progressLegend}
                </span>
              </div>
            </div>
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#141C2E] self-start">
              {(['week', 'month', 'term'] as Timeframe[]).map((tf) => {
                const label =
                  tf === 'week'
                    ? t.dashboard.timeframeWeek
                    : tf === 'month'
                    ? t.dashboard.timeframeMonth
                    : t.dashboard.timeframeTerm;
                return (
                  <button
                    key={tf}
                    onClick={() => setTimeframe(tf)}
                    className={`px-3 py-1 text-[12px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      timeframe === tf
                        ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="suGradAtt" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#5B4DF5" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#5B4DF5" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="suGradProg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis domain={[70, 100]} tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: 10,
                    fontSize: 12.5,
                    color: theme === 'dark' ? '#F1F5F9' : '#0F172A',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="attendance"
                  name={t.dashboard.attendanceLegend}
                  stroke="#5B4DF5"
                  strokeWidth={2.2}
                  fill="url(#suGradAtt)"
                />
                <Area
                  type="monotone"
                  dataKey="progress"
                  name={t.dashboard.progressLegend}
                  stroke="#10B981"
                  strokeWidth={2}
                  fill="url(#suGradProg)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Faculty Comparison Bar Chart */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] p-5 lg:p-6">
          <div className="flex items-center justify-between gap-2 mb-5">
            <h3 className="font-display font-semibold text-[15.5px] text-slate-900 dark:text-white">
              {t.dashboard.facultyComparison}
            </h3>
            <button
              onClick={() => setActiveModule('analytics')}
              className="text-[12px] font-medium text-[#5B4DF5] dark:text-[#A59BFF] hover:underline whitespace-nowrap shrink-0"
            >
              {t.dashboard.viewAll}
            </button>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={facultyChartData} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="code" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis domain={[75, 100]} tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value) => [`${value}%`, t.dashboard.attendanceLegend]}
                  labelFormatter={(_, payload) => {
                    const row = payload?.[0]?.payload as { name?: string; rawGpa?: number } | undefined;
                    return row ? `${row.name} (GPA ${row.rawGpa})` : '';
                  }}
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: 10,
                    fontSize: 12.5,
                    color: theme === 'dark' ? '#F1F5F9' : '#0F172A',
                  }}
                />
                <Bar dataKey="attendance" fill="#5B4DF5" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Bottom Row: Today's Schedule & Recent Announcements */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422]">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-slate-400" />
              <h3 className="font-display font-semibold text-[15px] text-slate-900 dark:text-white">
                {t.dashboard.todayScheduleTitle}
              </h3>
            </div>
            <button
              onClick={() => setActiveModule('schedule')}
              className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#5B4DF5] dark:text-[#A59BFF] hover:underline whitespace-nowrap"
            >
              {t.dashboard.viewAll}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {todayLessons.map((item) => (
              <div
                key={item.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div className="flex items-start gap-4 min-w-0">
                  <div className="w-[84px] shrink-0 font-mono text-[12.5px] tabular-nums text-slate-600 dark:text-slate-300 pt-0.5">
                    {item.startTime}
                    <span className="block text-[11px] text-slate-400">{item.endTime}</span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold text-slate-900 dark:text-white truncate">
                      {item.subjectName}
                    </div>
                    <div className="mt-0.5 text-[12.5px] text-slate-500 dark:text-slate-400 truncate">
                      {item.teacherName} · {t.common[item.lessonType]} · {item.group}
                    </div>
                    {item.changed && item.changeNote && (
                      <div className="mt-1 text-[11.5px] font-medium text-amber-700 dark:text-amber-400">
                        {item.changeNote}
                      </div>
                    )}
                  </div>
                </div>
                <div className="sm:text-right font-mono text-[13px] font-medium text-slate-700 dark:text-slate-200 tabular-nums shrink-0">
                  {item.room}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-3">
            <h3 className="font-display font-semibold text-[15px] text-slate-900 dark:text-white">
              {t.dashboard.recentAnnouncements}
            </h3>
            <button
              onClick={() => setActiveModule('requests')}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-slate-600 dark:text-slate-300 hover:text-[#5B4DF5] dark:hover:text-[#A59BFF] whitespace-nowrap"
            >
              <FileText className="h-3.5 w-3.5" />
              {t.dashboard.quickRequest}
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80 flex-1">
            {notifications.slice(0, 4).map((n) => (
              <button
                key={n.id}
                onClick={() => setActiveModule('notifications')}
                className="w-full px-5 py-3.5 text-left hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div className="text-[13.5px] font-medium text-slate-900 dark:text-white leading-snug">
                  {n.title}
                </div>
                <p className="mt-1 text-[12px] text-slate-500 dark:text-slate-400 line-clamp-2">
                  {n.body}
                </p>
                <div className="mt-1.5 text-[11px] font-mono tabular-nums text-slate-400">
                  {n.createdAt} · {n.author}
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
