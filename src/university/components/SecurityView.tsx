import React from 'react';
import { DatabaseBackup, RotateCcw } from 'lucide-react';
import { useUniversity } from '../context/UniversityContext';
import { RBAC_MATRIX } from '../seedData';

export const SecurityView: React.FC = () => {
  const { auditLogs, lastBackup, triggerBackup, resetDemoData, role, currentUser, accountsCount, t } = useUniversity();
  const isStaff = role === 'dean' || role === 'admin';
  const visibleLogs = isStaff
    ? auditLogs
    : auditLogs.filter((l) => l.actorName === currentUser.fullName).slice(0, 10);

  const severityColor = (sev: 'info' | 'warning' | 'critical') => {
    if (sev === 'critical') return 'text-red-700 dark:text-red-400';
    if (sev === 'warning') return 'text-amber-700 dark:text-amber-400';
    return 'text-slate-600 dark:text-slate-300';
  };

  return (
    <div className="space-y-6">
      {/* Backup & Demo Data Controls */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] p-5 lg:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-[17px] text-slate-900 dark:text-white">
            Xavfsizlik, RBAC va zaxiralash
          </h2>
          <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400 tabular-nums">
            Oxirgi zaxira nusxa: <span className="font-mono text-slate-800 dark:text-slate-200">{lastBackup}</span> · Ro‘yxatdan o‘tgan hisoblar: <span className="font-mono text-slate-800 dark:text-slate-200">{accountsCount}</span> · Audit yozuvlari: <span className="font-mono text-slate-800 dark:text-slate-200">{auditLogs.length}</span>
          </p>
        </div>
        {role === 'admin' ? (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={triggerBackup}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#5B4DF5] hover:bg-[#4E40E4] text-white text-[13px] font-medium whitespace-nowrap"
            >
              <DatabaseBackup className="h-4 w-4" />
              Zaxira nusxa olish
            </button>
            <button
              onClick={resetDemoData}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-[13px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" />
              Boshlang‘ich holat
            </button>
          </div>
        ) : (
          <div className="text-[12.5px] font-medium text-amber-700 dark:text-amber-400">
            Zaxiralash faqat Administrator uchun ochiq
          </div>
        )}
      </div>

      {/* RBAC Matrix */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="font-display font-semibold text-[15.5px] text-slate-900 dark:text-white">
            Rollar va ruxsatlar matritsasi (RBAC)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[12px] font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-5">Modul</th>
                <th className="py-3 px-4">{t.roles.student}</th>
                <th className="py-3 px-4">{t.roles.teacher}</th>
                <th className="py-3 px-4">{t.roles.dean}</th>
                <th className="py-3 px-5">{t.roles.admin}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-[13px]">
              {RBAC_MATRIX.map((row) => (
                <tr key={row.module} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-5 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                    {t.modules[row.module]}
                  </td>
                  <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{row.student}</td>
                  <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{row.teacher}</td>
                  <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{row.dean}</td>
                  <td className="py-2.5 px-5 font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                    {row.admin}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Log */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="font-display font-semibold text-[15.5px] text-slate-900 dark:text-white">
            {isStaff ? 'Amallar tarixi (To‘liq audit log)' : 'Shaxsiy kirish va amallar tarixi'}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[12px] font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-5 whitespace-nowrap">Vaqt</th>
                <th className="py-3 px-5 whitespace-nowrap">Foydalanuvchi</th>
                <th className="py-3 px-5 whitespace-nowrap">Amal</th>
                <th className="py-3 px-5">Tafsilotlar</th>
                <th className="py-3 px-5 text-right whitespace-nowrap">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-[13px]">
              {visibleLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    {t.common.emptyState}
                  </td>
                </tr>
              ) : (
                visibleLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-5 font-mono text-[12px] tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {log.timestamp}
                  </td>
                  <td className="py-3 px-5 whitespace-nowrap">
                    <div className="font-medium text-slate-900 dark:text-white">{log.actorName}</div>
                    <div className="text-[11.5px] text-slate-400">{t.roles[log.actorRole]}</div>
                  </td>
                  <td className={`py-3 px-5 font-medium whitespace-nowrap ${severityColor(log.severity)}`}>
                    {log.action}
                  </td>
                  <td className="py-3 px-5 text-slate-600 dark:text-slate-300">{log.details}</td>
                  <td className="py-3 px-5 text-right font-mono text-[12px] tabular-nums text-slate-400 whitespace-nowrap">
                    {log.ip}
                  </td>
                </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
