import React, { useMemo, useState } from 'react';
import { Download, Edit3, Save, X } from 'lucide-react';
import { useUniversity } from '../context/UniversityContext';
import { calculateWeightedGpa, exportCsvFile, getGradeTotal, getLetterGrade } from '../utils';

export const GradesView: React.FC = () => {
  const { grades, updateGrade, role, t, logAction } = useUniversity();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [m1, setM1] = useState(0);
  const [m2, setM2] = useState(0);
  const [fin, setFin] = useState(0);
  const [scale, setScale] = useState<4 | 5>(4);

  const canEdit = role === 'teacher' || role === 'dean' || role === 'admin';

  const visibleGrades = useMemo(
    () => (role === 'student' ? grades.filter((g) => g.studentId === 'stu-2026-0142') : grades),
    [grades, role]
  );

  const studentOwnGrades = useMemo(
    () => grades.filter((g) => g.studentId === 'stu-2026-0142'),
    [grades]
  );

  const gpa = useMemo(() => calculateWeightedGpa(studentOwnGrades, scale), [studentOwnGrades, scale]);
  const totalCredits = useMemo(
    () => studentOwnGrades.reduce((sum, g) => sum + g.credits, 0),
    [studentOwnGrades]
  );
  const avgScore = useMemo(() => {
    if (visibleGrades.length === 0) return 0;
    const sum = visibleGrades.reduce((acc, g) => acc + getGradeTotal(g), 0);
    return Number((sum / visibleGrades.length).toFixed(1));
  }, [visibleGrades]);

  const startEdit = (id: string, curM1: number, curM2: number, curFin: number) => {
    setEditingId(id);
    setM1(curM1);
    setM2(curM2);
    setFin(curFin);
  };

  const saveEdit = () => {
    if (!editingId) return;
    updateGrade(editingId, m1, m2, fin);
    setEditingId(null);
  };

  const handleExport = () => {
    exportCsvFile(
      'smart-university-grades.csv',
      ['Talaba', 'Guruh', 'Kod', 'Fan', 'Kredit', 'Oraliq 1', 'Oraliq 2', 'Yakuniy', 'Jami', 'Baho'],
      visibleGrades.map((g) => {
        const tot = getGradeTotal(g);
        return [
          g.studentName,
          g.group,
          g.subjectCode,
          g.subjectName,
          g.credits,
          g.midterm1,
          g.midterm2,
          g.finalExam,
          tot,
          getLetterGrade(tot).letter,
        ];
      })
    );
    logAction('Baholar qaydnomasi yuklandi', 'grades', `${visibleGrades.length} ta satr CSV formatda`);
  };

  return (
    <div className="space-y-6">
      {/* KPI summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] p-5 flex items-center justify-between gap-4">
          <div>
            <div className="text-[12.5px] text-slate-500 dark:text-slate-400">
              GPA ko‘rsatkichi ({scale}.0 shkalada)
            </div>
            <div className="mt-1.5 font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
              {gpa.toFixed(2)}
            </div>
          </div>
          <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#141C2E]">
            {([4, 5] as const).map((sc) => (
              <button
                key={sc}
                onClick={() => setScale(sc)}
                className={`px-2.5 py-1 text-[12px] font-mono font-semibold rounded-md transition-colors ${
                  scale === sc
                    ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {sc}.0
              </button>
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] p-5">
          <div className="text-[12.5px] text-slate-500 dark:text-slate-400">O‘rtacha o‘zlashtirish balli</div>
          <div className="mt-1.5 font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {avgScore} <span className="text-[15px] font-normal text-slate-400">/ 100</span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] p-5">
          <div className="text-[12.5px] text-slate-500 dark:text-slate-400">Umumiy semestr kreditlari</div>
          <div className="mt-1.5 font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {totalCredits}
          </div>
        </div>
      </div>

      {/* Grades Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-semibold text-[15.5px] text-slate-900 dark:text-white">
              Fanlar bo‘yicha baholar qaydnomasi
            </h3>
            <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
              {canEdit
                ? 'O‘qituvchi/Dekanat rejimida baholarni bevosita tahrirlash mumkin.'
                : 'Talaba rejimida faqat shaxsiy baholaringiz ko‘rsatiladi (RLS tamoyili).'}
            </p>
          </div>
          <button
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-[12.5px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap self-start sm:self-auto"
          >
            <Download className="h-4 w-4" />
            {t.common.exportCsv}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[12px] font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-5 whitespace-nowrap">{t.common.subject}</th>
                {role !== 'student' && <th className="py-3.5 px-5 whitespace-nowrap">Talaba</th>}
                <th className="py-3.5 px-4 text-right whitespace-nowrap">{t.common.credits}</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">Oraliq 1 (25)</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">Oraliq 2 (25)</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">Yakuniy (50)</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">Jami</th>
                <th className="py-3.5 px-5 text-right whitespace-nowrap">Baho</th>
                {canEdit && <th className="py-3.5 px-4 text-right whitespace-nowrap">{t.common.actions}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-[13.5px]">
              {visibleGrades.map((g) => {
                const isEditing = editingId === g.id;
                const total = isEditing ? m1 + m2 + fin : getGradeTotal(g);
                const info = getLetterGrade(total);
                return (
                  <tr key={g.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-slate-900 dark:text-white">{g.subjectName}</div>
                      <div className="font-mono text-[11.5px] text-slate-500 dark:text-slate-400">
                        {g.subjectCode} · {g.updatedAt}
                      </div>
                    </td>
                    {role !== 'student' && (
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="font-medium text-slate-900 dark:text-white">{g.studentName}</div>
                        <div className="font-mono text-[11.5px] text-slate-500 dark:text-slate-400">{g.group}</div>
                      </td>
                    )}
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {g.credits}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                      {isEditing ? (
                        <input
                          type="number"
                          min={0}
                          max={25}
                          value={m1}
                          onChange={(e) => setM1(Number(e.target.value))}
                          className="w-16 h-8 px-2 text-right rounded border border-[#5B4DF5] bg-slate-50 dark:bg-[#111827]"
                        />
                      ) : (
                        g.midterm1
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                      {isEditing ? (
                        <input
                          type="number"
                          min={0}
                          max={25}
                          value={m2}
                          onChange={(e) => setM2(Number(e.target.value))}
                          className="w-16 h-8 px-2 text-right rounded border border-[#5B4DF5] bg-slate-50 dark:bg-[#111827]"
                        />
                      ) : (
                        g.midterm2
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                      {isEditing ? (
                        <input
                          type="number"
                          min={0}
                          max={50}
                          value={fin}
                          onChange={(e) => setFin(Number(e.target.value))}
                          className="w-16 h-8 px-2 text-right rounded border border-[#5B4DF5] bg-slate-50 dark:bg-[#111827]"
                        />
                      ) : (
                        g.finalExam
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                      {total}
                    </td>
                    <td
                      className={`py-3.5 px-5 text-right font-semibold whitespace-nowrap ${
                        total >= 90
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : total >= 70
                          ? 'text-indigo-700 dark:text-indigo-400'
                          : total >= 60
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {info.letter} · {info.label}
                    </td>
                    {canEdit && (
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={saveEdit}
                              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                              aria-label={t.common.save}
                            >
                              <Save className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => setEditingId(null)}
                              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                              aria-label={t.common.cancel}
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => startEdit(g.id, g.midterm1, g.midterm2, g.finalExam)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-[#5B4DF5] hover:bg-slate-100 dark:hover:bg-slate-800"
                            aria-label={t.common.edit}
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
