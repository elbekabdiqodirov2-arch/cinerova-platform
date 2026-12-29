import React, { useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { useUniversity } from '../context/UniversityContext';
import { GROUPS_LIST } from '../seedData';
import type { DayOfWeek, LessonType } from '../types';

const DAYS: DayOfWeek[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const PAIR_TIMES: Record<number, { start: string; end: string }> = {
  1: { start: '08:30', end: '09:50' },
  2: { start: '10:00', end: '11:20' },
  3: { start: '11:30', end: '12:50' },
  4: { start: '13:30', end: '14:50' },
  5: { start: '15:00', end: '16:20' },
};

export const ScheduleView: React.FC = () => {
  const { schedule, addScheduleItem, deleteScheduleItem, subjects, t, language, role } = useUniversity();
  const [selectedDay, setSelectedDay] = useState<DayOfWeek | 'all'>('all');
  const [selectedGroup, setSelectedGroup] = useState<string>('ATT-21');
  const [showAddForm, setShowAddForm] = useState(false);

  const [newDay, setNewDay] = useState<DayOfWeek>('mon');
  const [newPair, setNewPair] = useState<number>(4);
  const [newSubjectId, setNewSubjectId] = useState<string>(subjects[0]?.id || 'sub-db');
  const [newRoom, setNewRoom] = useState('A-204');
  const [newType, setNewType] = useState<LessonType>('practice');

  const canEdit = role === 'teacher' || role === 'dean' || role === 'admin';

  const filtered = useMemo(() => {
    return schedule
      .filter((item) => (selectedGroup === 'all' ? true : item.group === selectedGroup))
      .filter((item) => (selectedDay === 'all' ? true : item.day === selectedDay))
      .sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || a.pair - b.pair);
  }, [schedule, selectedDay, selectedGroup]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const sub = subjects.find((s) => s.id === newSubjectId) || subjects[0];
    const times = PAIR_TIMES[newPair] || PAIR_TIMES[1];
    addScheduleItem({
      day: newDay,
      pair: newPair,
      startTime: times.start,
      endTime: times.end,
      subjectId: sub.id,
      subjectName: sub.name.uz,
      teacherName: sub.teacherName,
      room: newRoom.trim().toUpperCase(),
      building: newRoom.trim().charAt(0).toUpperCase() || 'A',
      group: selectedGroup === 'all' ? 'ATT-21' : selectedGroup,
      lessonType: newType,
    });
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-white dark:bg-[#0E1422] border border-slate-200 dark:border-slate-800 overflow-x-auto max-w-full">
            <button
              onClick={() => setSelectedDay('all')}
              className={`px-3 py-1.5 text-[12.5px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedDay === 'all'
                  ? 'bg-[#5B4DF5] text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.common.all}
            </button>
            {DAYS.map((d) => (
              <button
                key={d}
                onClick={() => setSelectedDay(d)}
                className={`px-3 py-1.5 text-[12.5px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  selectedDay === d
                    ? 'bg-[#5B4DF5] text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.daysShort[d]}
              </button>
            ))}
          </div>

          <select
            value={selectedGroup}
            onChange={(e) => setSelectedGroup(e.target.value)}
            className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] text-[13px] font-medium text-slate-900 dark:text-slate-100"
          >
            <option value="all">{t.common.all} ({t.common.group})</option>
            {GROUPS_LIST.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>

        {canEdit && (
          <button
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#5B4DF5] hover:bg-[#4E40E4] text-white text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto"
          >
            {showAddForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showAddForm ? t.common.cancel : 'Dars qo‘shish'}
          </button>
        )}
      </div>

      {/* Add Lesson Form */}
      {showAddForm && canEdit && (
        <form
          onSubmit={handleAdd}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 items-end"
        >
          <div>
            <label className="block text-[12px] text-slate-500 dark:text-slate-400 mb-1">Kun</label>
            <select
              value={newDay}
              onChange={(e) => setNewDay(e.target.value as DayOfWeek)}
              className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13px]"
            >
              {DAYS.map((d) => (
                <option key={d} value={d}>{t.days[d]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[12px] text-slate-500 dark:text-slate-400 mb-1">Juftlik</label>
            <select
              value={newPair}
              onChange={(e) => setNewPair(Number(e.target.value))}
              className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13px]"
            >
              {Object.entries(PAIR_TIMES).map(([pair, tm]) => (
                <option key={pair} value={pair}>
                  {pair}-juftlik ({tm.start})
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-2">
            <label className="block text-[12px] text-slate-500 dark:text-slate-400 mb-1">{t.common.subject}</label>
            <select
              value={newSubjectId}
              onChange={(e) => setNewSubjectId(e.target.value)}
              className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13px]"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name[language]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[12px] text-slate-500 dark:text-slate-400 mb-1">{t.common.room}</label>
            <input
              type="text"
              required
              value={newRoom}
              onChange={(e) => setNewRoom(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13px]"
            />
          </div>
          <div className="flex items-center gap-2">
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as LessonType)}
              className="flex-1 h-10 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13px]"
            >
              <option value="lecture">{t.common.lecture}</option>
              <option value="practice">{t.common.practice}</option>
              <option value="lab">{t.common.lab}</option>
            </select>
            <button
              type="submit"
              className="h-10 px-4 rounded-lg bg-[#5B4DF5] hover:bg-[#4E40E4] text-white text-[13px] font-medium whitespace-nowrap"
            >
              {t.common.save}
            </button>
          </div>
        </form>
      )}

      {/* Schedule Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[12px] font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-5 whitespace-nowrap">Kun / Vaqt</th>
                <th className="py-3.5 px-5 whitespace-nowrap">{t.common.subject}</th>
                <th className="py-3.5 px-5 whitespace-nowrap">{t.common.teacher}</th>
                <th className="py-3.5 px-5 whitespace-nowrap">{t.common.group}</th>
                <th className="py-3.5 px-5 whitespace-nowrap text-right">{t.common.room}</th>
                {canEdit && <th className="py-3.5 px-5 whitespace-nowrap text-right">{t.common.actions}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-[13.5px]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={canEdit ? 6 : 5} className="py-12 text-center text-slate-500 dark:text-slate-400">
                    {t.common.emptyState}
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <div className="font-medium text-slate-900 dark:text-white">{t.days[item.day]}</div>
                      <div className="font-mono text-[12px] tabular-nums text-slate-500 dark:text-slate-400">
                        {item.startTime}–{item.endTime} · {item.pair}-juftlik
                      </div>
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-slate-900 dark:text-white">{item.subjectName}</div>
                      <div className="text-[12px] text-slate-500 dark:text-slate-400">
                        {t.common[item.lessonType]}
                        {item.changed && item.changeNote ? (
                          <span className="ml-2 text-amber-700 dark:text-amber-400 font-medium">
                            · {item.changeNote}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {item.teacherName}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-[12.5px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {item.group}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-medium text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                      {item.room}
                    </td>
                    {canEdit && (
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <button
                          onClick={() => deleteScheduleItem(item.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                          aria-label={t.common.delete}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    )}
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
