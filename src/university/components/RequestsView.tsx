import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useUniversity } from '../context/UniversityContext';
import type { RequestCategory, RequestStatus } from '../types';

const CATEGORY_LABELS: Record<RequestCategory, string> = {
  certificate: 'Ma’lumotnoma so‘rash',
  scholarship: 'Stipendiya masalasi',
  schedule: 'Jadval o‘zgarishi',
  technical: 'Texnik muammo',
  academic_leave: 'Akademik ta’til',
};

const STATUS_LABELS: Record<RequestStatus, { label: string; color: string }> = {
  submitted: { label: 'Yuborildi', color: 'text-slate-600 dark:text-slate-300' },
  in_review: { label: 'Ko‘rib chiqilmoqda', color: 'text-amber-700 dark:text-amber-400' },
  approved: { label: 'Tasdiqlandi', color: 'text-emerald-700 dark:text-emerald-400' },
  rejected: { label: 'Rad etildi', color: 'text-red-700 dark:text-red-400' },
};

export const RequestsView: React.FC = () => {
  const { requests, createRequest, updateRequestStatus, role, t } = useUniversity();
  const [showForm, setShowForm] = useState(false);
  const [category, setCategory] = useState<RequestCategory>('certificate');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [replyById, setReplyById] = useState<Record<string, string>>({});

  const canHandle = role === 'dean' || role === 'admin';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !description.trim()) return;
    createRequest({ category, subject: subject.trim(), description: description.trim() });
    setSubject('');
    setDescription('');
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-[18px] text-slate-900 dark:text-white">
            Dekanatga elektron murojaatlar
          </h2>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            Ma’lumotnoma so‘rash, ariza topshirish va ko‘rib chiqish jarayonini kuzatish.
          </p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#5B4DF5] hover:bg-[#4E40E4] text-white text-[13px] font-medium whitespace-nowrap self-start sm:self-auto"
        >
          {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showForm ? t.common.cancel : 'Yangi murojaat'}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] text-slate-500 dark:text-slate-400 mb-1.5">Murojaat turi</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as RequestCategory)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13px]"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[12px] text-slate-500 dark:text-slate-400 mb-1.5">Mavzu</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Qisqa sarlavha kiriting..."
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13px]"
              />
            </div>
          </div>
          <div>
            <label className="block text-[12px] text-slate-500 dark:text-slate-400 mb-1.5">Batafsil matn</label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Murojaatingiz mazmunini yozing..."
              className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13px]"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-[#5B4DF5] hover:bg-[#4E40E4] text-white text-[13px] font-medium"
            >
              {t.common.submit}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {requests.map((req) => {
          const st = STATUS_LABELS[req.status];
          return (
            <div
              key={req.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div>
                  <div className="font-mono text-[12px] tabular-nums text-slate-500 dark:text-slate-400">
                    {req.code} · {CATEGORY_LABELS[req.category]} · {req.createdAt}
                  </div>
                  <h3 className="mt-1 font-display font-semibold text-[15.5px] text-slate-900 dark:text-white">
                    {req.subject}
                  </h3>
                </div>
                <span className={`text-[13px] font-semibold whitespace-nowrap ${st.color}`}>
                  {st.label}
                </span>
              </div>
              <p className="text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                {req.description}
              </p>
              <div className="text-[12px] text-slate-500 dark:text-slate-400">
                Yuboruvchi: {req.studentName} · {req.group}
              </div>

              {req.reply && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 text-[13px] text-slate-700 dark:text-slate-200">
                  <span className="font-semibold">Dekanat javobi ({req.handledBy || 'Admin'}):</span>{' '}
                  {req.reply}
                </div>
              )}

              {canHandle && (req.status === 'submitted' || req.status === 'in_review') && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={replyById[req.id] || ''}
                    onChange={(e) => setReplyById((prev) => ({ ...prev, [req.id]: e.target.value }))}
                    placeholder="Dekanat izohi yoki topshiriq..."
                    className="flex-1 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13px]"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() =>
                        updateRequestStatus(
                          req.id,
                          'approved',
                          (replyById[req.id] || '').trim() || 'Murojaat tasdiqlandi.'
                        )
                      }
                      className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[12.5px] font-medium whitespace-nowrap"
                    >
                      Tasdiqlash
                    </button>
                    <button
                      onClick={() =>
                        updateRequestStatus(
                          req.id,
                          'rejected',
                          (replyById[req.id] || '').trim() || 'Qo‘shimcha ma’lumot talab etiladi.'
                        )
                      }
                      className="h-9 px-3.5 rounded-lg border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 text-[12.5px] font-medium hover:bg-red-50 dark:hover:bg-red-950/30 whitespace-nowrap"
                    >
                      Rad etish
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
