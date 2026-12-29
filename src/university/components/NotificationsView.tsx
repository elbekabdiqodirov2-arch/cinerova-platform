import React, { useMemo, useState } from 'react';
import { CheckCheck, Plus, X } from 'lucide-react';
import { useUniversity } from '../context/UniversityContext';
import type { NotificationItem } from '../types';

const TYPE_LABELS: Record<NotificationItem['type'] | 'all', string> = {
  all: 'Barchasi',
  announcement: 'E’lon',
  schedule: 'Jadval',
  exam: 'Imtihon',
  grade: 'Baho',
  request: 'Murojaat',
  security: 'Xavfsizlik',
};

export const NotificationsView: React.FC = () => {
  const {
    notifications,
    markAllNotificationsRead,
    markNotificationRead,
    publishAnnouncement,
    role,
    t,
  } = useUniversity();

  const [filterType, setFilterType] = useState<NotificationItem['type'] | 'all'>('all');
  const [showPublish, setShowPublish] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [type, setType] = useState<NotificationItem['type']>('announcement');
  const [audience, setAudience] = useState<NotificationItem['audience']>('all');

  const canPublish = role === 'teacher' || role === 'dean' || role === 'admin';

  const filtered = useMemo(
    () => (filterType === 'all' ? notifications : notifications.filter((n) => n.type === filterType)),
    [filterType, notifications]
  );

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    publishAnnouncement({ title: title.trim(), body: body.trim(), type, audience });
    setTitle('');
    setBody('');
    setShowPublish(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-white dark:bg-[#0E1422] border border-slate-200 dark:border-slate-800">
          {(['all', 'announcement', 'schedule', 'exam', 'grade', 'request'] as const).map((tp) => (
            <button
              key={tp}
              onClick={() => setFilterType(tp)}
              className={`px-3 py-1.5 text-[12px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filterType === tp
                  ? 'bg-[#5B4DF5] text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {TYPE_LABELS[tp]}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={markAllNotificationsRead}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-[12.5px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <CheckCheck className="h-4 w-4" />
            {t.markAllRead}
          </button>
          {canPublish && (
            <button
              onClick={() => setShowPublish((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#5B4DF5] hover:bg-[#4E40E4] text-white text-[12.5px] font-medium whitespace-nowrap"
            >
              {showPublish ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {showPublish ? t.common.cancel : 'E’lon berish'}
            </button>
          )}
        </div>
      </div>

      {showPublish && canPublish && (
        <form
          onSubmit={handlePublish}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-1">
              <label className="block text-[12px] text-slate-500 dark:text-slate-400 mb-1.5">Turi</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as NotificationItem['type'])}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13px]"
              >
                <option value="announcement">E’lon</option>
                <option value="schedule">Jadval o‘zgarishi</option>
                <option value="exam">Imtihon eslatmasi</option>
              </select>
            </div>
            <div className="sm:col-span-1">
              <label className="block text-[12px] text-slate-500 dark:text-slate-400 mb-1.5">Auditoriya</label>
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value as NotificationItem['audience'])}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13px]"
              >
                <option value="all">Barchaga</option>
                <option value="students">Talabalarga</option>
                <option value="teachers">O‘qituvchilarga</option>
                <option value="staff">Dekanat xodimlariga</option>
              </select>
            </div>
            <div className="sm:col-span-1">
              <label className="block text-[12px] text-slate-500 dark:text-slate-400 mb-1.5">Sarlavha</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="E’lon sarlavhasi..."
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13px]"
              />
            </div>
          </div>
          <div>
            <label className="block text-[12px] text-slate-500 dark:text-slate-400 mb-1.5">Matn</label>
            <textarea
              required
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Xabar matnini kiriting..."
              className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13px]"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-[#5B4DF5] hover:bg-[#4E40E4] text-white text-[13px] font-medium"
            >
              Chop etish
            </button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-14 text-center text-[13.5px] text-slate-500 dark:text-slate-400">
            {t.common.emptyState}
          </div>
        ) : (
          filtered.map((n) => (
            <div
              key={n.id}
              onClick={() => !n.read && markNotificationRead(n.id)}
              className={`p-5 transition-colors ${
                !n.read
                  ? 'bg-[#5B4DF5]/[0.03] dark:bg-[#5B4DF5]/[0.07] cursor-pointer hover:bg-[#5B4DF5]/[0.06]'
                  : ''
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div className="space-y-1 max-w-3xl">
                  <div className="text-[12px] text-slate-500 dark:text-slate-400">
                    {TYPE_LABELS[n.type]} · {n.author}
                    {!n.read ? (
                      <span className="ml-2 font-semibold text-[#5B4DF5] dark:text-[#A59BFF]">Yangi</span>
                    ) : null}
                  </div>
                  <h3 className="font-display font-semibold text-[15.5px] text-slate-900 dark:text-white">
                    {n.title}
                  </h3>
                  <p className="text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {n.body}
                  </p>
                </div>
                <div className="font-mono text-[12px] tabular-nums text-slate-400 whitespace-nowrap">
                  {n.createdAt}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
