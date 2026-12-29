import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Printer } from 'lucide-react';
import { useUniversity } from '../context/UniversityContext';
import { FACULTY_STATS } from '../seedData';
import { exportCsvFile } from '../utils';

const PIE_COLORS = ['#5B4DF5', '#10B981', '#0EA5E9', '#F59E0B', '#8B5CF6'];

export const AnalyticsView: React.FC = () => {
  const { language, theme, t, logAction } = useUniversity();

  const axisColor = theme === 'dark' ? '#94A3B8' : '#64748B';
  const gridColor = theme === 'dark' ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.08)';
  const tooltipBg = theme === 'dark' ? '#0F172A' : '#FFFFFF';
  const tooltipBorder = theme === 'dark' ? '#1E293B' : '#E2E8F0';

  const pieData = FACULTY_STATS.map((f) => ({
    name: f.name[language],
    value: f.students,
  }));

  const barData = FACULTY_STATS.map((f) => ({
    code: f.code,
    name: f.name[language],
    attendance: f.attendanceRate,
    gpa: f.avgGpa,
  }));

  const handleExportCsv = () => {
    exportCsvFile(
      'smart-university-faculties-report.csv',
      ['Kod', 'Fakultet', 'Talabalar', 'O‘qituvchilar', 'Guruhlar', 'Davomat %', 'O‘rtacha GPA'],
      FACULTY_STATS.map((f) => [
        f.code,
        f.name[language],
        f.students,
        f.teachers,
        f.groups,
        f.attendanceRate,
        f.avgGpa,
      ])
    );
    logAction('Statistika hisoboti yuklandi', 'analytics', 'Fakultetlar kesimida CSV');
  };

  const handlePrint = () => {
    logAction('Hisobot chop etildi', 'analytics', 'PDF / Print ko‘rinishi ochildi');
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Header actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="font-display font-bold text-[18px] text-slate-900 dark:text-white">
            Universitet kesimida tahliliy hisobotlar
          </h2>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            5 ta fakultet, 152 ta guruh va 4 240 nafar talaba bo‘yicha ko‘rsatkichlar.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#5B4DF5] hover:bg-[#4E40E4] text-white text-[13px] font-medium whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            {t.common.exportCsv}
          </button>
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-[13px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            {t.common.printReport}
          </button>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] p-6">
          <h3 className="font-display font-semibold text-[15px] text-slate-900 dark:text-white mb-4">
            Talabalar taqsimoti (Fakultetlar bo‘yicha)
          </h3>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={62}
                  outerRadius={95}
                  paddingAngle={2}
                >
                  {pieData.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: 10,
                    fontSize: 12.5,
                    color: theme === 'dark' ? '#F1F5F9' : '#0F172A',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[12px] text-slate-600 dark:text-slate-300">
            {pieData.map((item, idx) => (
              <span key={item.name} className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                  aria-hidden="true"
                />
                {item.name}: <span className="font-mono tabular-nums">{item.value}</span>
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] p-6">
          <h3 className="font-display font-semibold text-[15px] text-slate-900 dark:text-white mb-4">
            O‘rtacha GPA ko‘rsatkichi (4.0 shkalada)
          </h3>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="code" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis domain={[2.8, 4.0]} tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  labelFormatter={(_, payload) => {
                    const row = payload?.[0]?.payload as { name?: string } | undefined;
                    return row?.name || '';
                  }}
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: 10,
                    fontSize: 12.5,
                    color: theme === 'dark' ? '#F1F5F9' : '#0F172A',
                  }}
                />
                <Bar dataKey="gpa" name="GPA" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Faculty Summary Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[12px] font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-5">Fakultet</th>
                <th className="py-3.5 px-5 text-right">Talabalar</th>
                <th className="py-3.5 px-5 text-right">O‘qituvchilar</th>
                <th className="py-3.5 px-5 text-right">Guruhlar</th>
                <th className="py-3.5 px-5 text-right">Davomat</th>
                <th className="py-3.5 px-5 text-right">O‘rtacha GPA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-[13.5px]">
              {FACULTY_STATS.map((f) => (
                <tr key={f.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3.5 px-5">
                    <span className="font-semibold text-slate-900 dark:text-white">{f.name[language]}</span>
                    <span className="ml-2 font-mono text-[11.5px] text-slate-400">{f.code}</span>
                  </td>
                  <td className="py-3.5 px-5 text-right font-mono tabular-nums">{f.students}</td>
                  <td className="py-3.5 px-5 text-right font-mono tabular-nums">{f.teachers}</td>
                  <td className="py-3.5 px-5 text-right font-mono tabular-nums">{f.groups}</td>
                  <td className="py-3.5 px-5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-medium">
                    {f.attendanceRate}%
                  </td>
                  <td className="py-3.5 px-5 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                    {f.avgGpa.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
