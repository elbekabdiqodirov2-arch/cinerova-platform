import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { CheckCircle2, Download, QrCode, RefreshCw, ShieldAlert, Square } from 'lucide-react';
import { useUniversity } from '../context/UniversityContext';
import { GROUPS_LIST } from '../seedData';
import { exportCsvFile } from '../utils';

export const AttendanceView: React.FC = () => {
  const {
    subjects,
    language,
    t,
    attendance,
    activeQrSession,
    startQrSession,
    rotateQrToken,
    stopQrSession,
    checkInWithQr,
    logAction,
  } = useUniversity();

  const [subjectId, setSubjectId] = useState(subjects[0]?.id || 'sub-db');
  const [group, setGroup] = useState('ATT-21');
  const [room, setRoom] = useState('A-204');
  const [durationSec, setDurationSec] = useState(90);

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  const [tokenInput, setTokenInput] = useState('');
  const [checkFeedback, setCheckFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'present' | 'late' | 'absent'>('all');

  useEffect(() => {
    if (!activeQrSession) {
      setQrDataUrl('');
      setSecondsLeft(0);
      return;
    }

    const payload = JSON.stringify({
      sys: 'SMART_UNIVERSITY_2',
      sid: activeQrSession.id,
      tok: activeQrSession.token,
      grp: activeQrSession.group,
      exp: activeQrSession.expiresAt,
    });

    QRCode.toDataURL(payload, {
      width: 240,
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));

    const updateTimer = () => {
      const rem = Math.max(0, Math.ceil((activeQrSession.expiresAt - Date.now()) / 1000));
      setSecondsLeft(rem);
    };
    updateTimer();
    const timer = window.setInterval(updateTimer, 1000);
    return () => window.clearInterval(timer);
  }, [activeQrSession]);

  const counts = useMemo(() => {
    return {
      present: attendance.filter((a) => a.status === 'present').length,
      late: attendance.filter((a) => a.status === 'late').length,
      absent: attendance.filter((a) => a.status === 'absent').length,
    };
  }, [attendance]);

  const filteredRecords = useMemo(
    () => (statusFilter === 'all' ? attendance : attendance.filter((a) => a.status === statusFilter)),
    [attendance, statusFilter]
  );

  const handleStartSession = () => {
    const ses = startQrSession({ subjectId, group, room, durationSec });
    setTokenInput(ses.token);
    setCheckFeedback(null);
  };

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    const res = checkInWithQr(tokenInput);
    setCheckFeedback(res);
  };

  const handleExport = () => {
    exportCsvFile(
      'smart-university-attendance.csv',
      ['Sana', 'Vaqt', 'Talaba', 'Guruh', 'Fan', 'Xona', 'Holat', 'Usul'],
      filteredRecords.map((r) => [
        r.date,
        r.time,
        r.studentName,
        r.group,
        r.subjectName,
        r.room,
        t.common[r.status],
        r.method.toUpperCase(),
      ])
    );
    logAction('Davomat hisoboti yuklandi', 'attendance', `${filteredRecords.length} ta yozuv CSV formatda`);
  };

  const statusColor = (status: 'present' | 'late' | 'absent') => {
    if (status === 'present') return 'text-emerald-700 dark:text-emerald-400';
    if (status === 'late') return 'text-amber-700 dark:text-amber-400';
    return 'text-red-700 dark:text-red-400';
  };

  return (
    <div className="space-y-6">
      {/* Top Split: Teacher QR Generator + Student Check-In Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Generator */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="font-display font-semibold text-[16px] text-slate-900 dark:text-white">
                O‘qituvchi: Vaqtinchalik QR yaratish
              </h2>
              {activeQrSession && (
                <span className="font-mono text-[12.5px] font-semibold tabular-nums text-[#5B4DF5] dark:text-[#A59BFF]">
                  {secondsLeft > 0 ? `${secondsLeft}s` : 'Muddati tugadi'}
                </span>
              )}
            </div>

            {!activeQrSession ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-[12px] text-slate-500 dark:text-slate-400 mb-1">{t.common.subject}</label>
                  <select
                    value={subjectId}
                    onChange={(e) => setSubjectId(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13px]"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>{s.name[language]}</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[12px] text-slate-500 dark:text-slate-400 mb-1">{t.common.group}</label>
                    <select
                      value={group}
                      onChange={(e) => setGroup(e.target.value)}
                      className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13px]"
                    >
                      {GROUPS_LIST.map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] text-slate-500 dark:text-slate-400 mb-1">{t.common.room}</label>
                    <input
                      type="text"
                      value={room}
                      onChange={(e) => setRoom(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] text-slate-500 dark:text-slate-400 mb-1">Muddat</label>
                    <select
                      value={durationSec}
                      onChange={(e) => setDurationSec(Number(e.target.value))}
                      className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13px]"
                    >
                      <option value={60}>60 soniya</option>
                      <option value={90}>90 soniya</option>
                      <option value={180}>3 daqiqa</option>
                    </select>
                  </div>
                </div>
                <button
                  onClick={handleStartSession}
                  className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-lg bg-[#5B4DF5] hover:bg-[#4E40E4] text-white text-[13.5px] font-medium transition-colors"
                >
                  <QrCode className="h-4 w-4" />
                  QR davomat sessiyasini boshlash
                </button>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-center gap-6">
                <div className="p-3 rounded-xl bg-white border border-slate-200 shrink-0">
                  {qrDataUrl ? (
                    <img src={qrDataUrl} alt="Attendance QR Code" className="h-40 w-40 block" />
                  ) : (
                    <div className="h-40 w-40 flex items-center justify-center text-slate-400 text-[12px]">QR</div>
                  )}
                </div>
                <div className="flex-1 text-center sm:text-left space-y-2.5">
                  <div>
                    <div className="text-[12px] text-slate-500 dark:text-slate-400">{activeQrSession.group} · {activeQrSession.room}</div>
                    <div className="font-semibold text-[15px] text-slate-900 dark:text-white">{activeQrSession.subjectName}</div>
                  </div>
                  <div>
                    <div className="text-[11.5px] text-slate-500 dark:text-slate-400">Bir martalik tekshiruv kodi</div>
                    <div className="font-mono text-2xl font-bold tracking-[0.2em] text-[#5B4DF5] dark:text-[#A59BFF] tabular-nums">
                      {activeQrSession.token}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                    <button
                      onClick={() => {
                        rotateQrToken();
                        setCheckFeedback(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[12.5px] font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Yangilash
                    </button>
                    <button
                      onClick={stopQrSession}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400 text-[12.5px] font-medium hover:bg-red-50 dark:hover:bg-red-950/30 whitespace-nowrap"
                    >
                      <Square className="h-3.5 w-3.5" />
                      Yakunlash
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
          <p className="text-[12px] text-slate-500 dark:text-slate-400 pt-3 border-t border-slate-100 dark:border-slate-800/80">
            Soxta qaydlarni cheklash uchun har bir sessiya vaqtinchalik token bilan yaratiladi va muddati o‘tgach avtomatik rad etiladi.
          </p>
        </div>

        {/* Student Check-In */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] p-6 flex flex-col justify-between gap-5">
          <div>
            <h2 className="font-display font-semibold text-[16px] text-slate-900 dark:text-white mb-2">
              Talaba: Qatnashganini tasdiqlash
            </h2>
            <p className="text-[13px] text-slate-500 dark:text-slate-400 mb-5">
              Chapdagi faol QR-kod tokenini kiriting va server tekshiruvi orqali davomatni qayd eting.
            </p>

            <form onSubmit={handleVerify} className="space-y-4">
              <div>
                <label htmlFor="qr-token-input" className="block text-[12px] text-slate-500 dark:text-slate-400 mb-1.5">
                  6 belgili QR token
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="qr-token-input"
                    type="text"
                    maxLength={8}
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value.toUpperCase())}
                    placeholder="Masalan: K7M4P2"
                    className="flex-1 h-11 px-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] font-mono text-[16px] font-semibold tracking-[0.15em] uppercase text-slate-900 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="h-11 px-5 rounded-lg bg-[#5B4DF5] hover:bg-[#4E40E4] text-white text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0"
                  >
                    Tasdiqlash
                  </button>
                </div>
              </div>

              {activeQrSession && (
                <button
                  type="button"
                  onClick={() => setTokenInput(activeQrSession.token)}
                  className="text-[12.5px] font-medium text-[#5B4DF5] dark:text-[#A59BFF] hover:underline"
                >
                  Faol kodni kiritish ({activeQrSession.token})
                </button>
              )}

              {checkFeedback && (
                <div
                  className={`p-3.5 rounded-lg border text-[13px] flex items-start gap-2.5 ${
                    checkFeedback.ok
                      ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                      : 'border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  {checkFeedback.ok ? (
                    <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
                  ) : (
                    <ShieldAlert className="h-4 w-4 mt-0.5 shrink-0" />
                  )}
                  <span>{checkFeedback.message}</span>
                </div>
              )}
            </form>
          </div>

          {/* Summary counts */}
          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800/80">
            <div>
              <div className="text-[12px] text-slate-500 dark:text-slate-400">{t.common.present}</div>
              <div className="font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {counts.present}
              </div>
            </div>
            <div>
              <div className="text-[12px] text-slate-500 dark:text-slate-400">{t.common.late}</div>
              <div className="font-mono text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {counts.late}
              </div>
            </div>
            <div>
              <div className="text-[12px] text-slate-500 dark:text-slate-400">{t.common.absent}</div>
              <div className="font-mono text-2xl font-bold text-red-600 dark:text-red-400 tabular-nums">
                {counts.absent}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Attendance Log Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#141C2E] self-start">
            {(['all', 'present', 'late', 'absent'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 text-[12px] font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {st === 'all' ? t.common.all : t.common[st]}
              </button>
            ))}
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
                <th className="py-3 px-5 whitespace-nowrap">{t.common.date}</th>
                <th className="py-3 px-5 whitespace-nowrap">Talaba</th>
                <th className="py-3 px-5 whitespace-nowrap">{t.common.subject}</th>
                <th className="py-3 px-5 whitespace-nowrap">{t.common.room}</th>
                <th className="py-3 px-5 whitespace-nowrap">Usul</th>
                <th className="py-3 px-5 whitespace-nowrap text-right">{t.common.status}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-[13.5px]">
              {filteredRecords.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-5 font-mono text-[12.5px] tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {rec.date} · {rec.time}
                  </td>
                  <td className="py-3 px-5">
                    <div className="font-medium text-slate-900 dark:text-white">{rec.studentName}</div>
                    <div className="text-[11.5px] font-mono text-slate-500 dark:text-slate-400">{rec.group}</div>
                  </td>
                  <td className="py-3 px-5 text-slate-700 dark:text-slate-300">{rec.subjectName}</td>
                  <td className="py-3 px-5 font-mono text-[12.5px] text-slate-600 dark:text-slate-300 whitespace-nowrap">{rec.room}</td>
                  <td className="py-3 px-5 font-mono text-[12px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {rec.method === 'qr' ? `QR · ${rec.tokenUsed || '—'}` : 'Qo‘lda'}
                  </td>
                  <td className={`py-3 px-5 text-right font-semibold whitespace-nowrap ${statusColor(rec.status)}`}>
                    {t.common[rec.status]}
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
