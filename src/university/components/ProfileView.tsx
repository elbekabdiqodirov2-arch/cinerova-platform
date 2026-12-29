import React, { useMemo, useState } from 'react';
import { Check, Edit3, Mail, MapPin, Phone, Save } from 'lucide-react';
import { useUniversity } from '../context/UniversityContext';
import { CAMPUS_HERO_IMAGE } from '../seedData';
import { calculateWeightedGpa } from '../utils';

export const ProfileView: React.FC = () => {
  const { currentUser, updateCurrentUser, role, t, grades, attendance } = useUniversity();
  const [editing, setEditing] = useState(false);
  const [email, setEmail] = useState(currentUser.email);
  const [phone, setPhone] = useState(currentUser.phone);
  const [address, setAddress] = useState(currentUser.address);
  const [savedMsg, setSavedMsg] = useState(false);

  const studentGrades = useMemo(
    () => grades.filter((g) => g.studentId === 'stu-2026-0142'),
    [grades]
  );
  const totalCredits = useMemo(
    () => studentGrades.reduce((sum, g) => sum + g.credits, 0),
    [studentGrades]
  );
  const gpa4 = useMemo(() => calculateWeightedGpa(studentGrades, 4), [studentGrades]);
  const attendedCount = useMemo(
    () => attendance.filter((a) => a.studentId === 'stu-2026-0142' && a.status !== 'absent').length,
    [attendance]
  );

  const handleStartEdit = () => {
    setEmail(currentUser.email);
    setPhone(currentUser.phone);
    setAddress(currentUser.address);
    setEditing(true);
    setSavedMsg(false);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateCurrentUser({ email: email.trim(), phone: phone.trim(), address: address.trim() });
    setEditing(false);
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Header profile banner */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] overflow-hidden">
        <div className="relative h-32 bg-slate-900">
          <img
            src={CAMPUS_HERO_IMAGE}
            alt="Campus"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0E1422]/85 to-transparent" />
        </div>
        <div className="px-6 pb-6 -mt-12 relative flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4">
            <img
              src={currentUser.avatar}
              alt={currentUser.fullName}
              referrerPolicy="no-referrer"
              className="h-24 w-24 rounded-xl object-cover border-4 border-white dark:border-[#0E1422] bg-slate-800 shrink-0"
            />
            <div className="pb-1">
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                {currentUser.fullName}
              </h2>
              <p className="text-[13.5px] text-slate-600 dark:text-slate-300 mt-0.5">
                {t.roles[role]} · {currentUser.title}
              </p>
              <p className="text-[12px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-1">
                {currentUser.studentId || currentUser.id} · {currentUser.enrollmentYear}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {savedMsg && (
              <span className="inline-flex items-center gap-1 text-[12.5px] font-medium text-emerald-600 dark:text-emerald-400">
                <Check className="h-4 w-4" />
                Saqlandi
              </span>
            )}
            {!editing && (
              <button
                onClick={handleStartEdit}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-[13px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Edit3 className="h-4 w-4" />
                {t.common.edit}
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main info / editable form */}
        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] p-6">
          <h3 className="font-display font-semibold text-[16px] text-slate-900 dark:text-white mb-5">
            Shaxsiy va akademik ma’lumotlar
          </h3>

          {editing ? (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    Elektron pochta
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13.5px] text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    Telefon raqam
                  </label>
                  <input
                    type="text"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13.5px] text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  Yashash manzili
                </label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13.5px] text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#5B4DF5] hover:bg-[#4E40E4] text-white text-[13px] font-medium whitespace-nowrap"
                >
                  <Save className="h-4 w-4" />
                  {t.common.save}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-[13px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  {t.common.cancel}
                </button>
              </div>
            </form>
          ) : (
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5 text-[13.5px]">
              <div>
                <dt className="text-[12px] text-slate-500 dark:text-slate-400">Fakultet</dt>
                <dd className="mt-1 font-medium text-slate-900 dark:text-white">{currentUser.faculty}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-slate-500 dark:text-slate-400">Yo‘nalish / Kafedra</dt>
                <dd className="mt-1 font-medium text-slate-900 dark:text-white">{currentUser.department}</dd>
              </div>
              {currentUser.group && (
                <div>
                  <dt className="text-[12px] text-slate-500 dark:text-slate-400">Guruh va kurs</dt>
                  <dd className="mt-1 font-medium text-slate-900 dark:text-white tabular-nums">
                    {currentUser.group} · {currentUser.yearOfStudy}-kurs
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-[12px] text-slate-500 dark:text-slate-400">O‘qish / Xizmat holati</dt>
                <dd className="mt-1 font-medium text-emerald-700 dark:text-emerald-400">
                  Faol · {currentUser.enrollmentYear}-yildan
                </dd>
              </div>
              <div className="flex items-start gap-2.5">
                <Mail className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <dt className="text-[12px] text-slate-500 dark:text-slate-400">Email</dt>
                  <dd className="mt-0.5 font-medium text-slate-900 dark:text-white break-all">{currentUser.email}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Phone className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <dt className="text-[12px] text-slate-500 dark:text-slate-400">Telefon</dt>
                  <dd className="mt-0.5 font-medium text-slate-900 dark:text-white tabular-nums">{currentUser.phone}</dd>
                </div>
              </div>
              <div className="sm:col-span-2 flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <dt className="text-[12px] text-slate-500 dark:text-slate-400">Manzil</dt>
                  <dd className="mt-0.5 font-medium text-slate-900 dark:text-white">{currentUser.address}</dd>
                </div>
              </div>
            </dl>
          )}
        </div>

        {/* Academic summary side panel */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] p-6 space-y-5">
          <h3 className="font-display font-semibold text-[16px] text-slate-900 dark:text-white">
            Akademik ko‘rsatkichlar
          </h3>
          <div className="space-y-4 divide-y divide-slate-100 dark:divide-slate-800/80">
            <div className="pb-4 flex items-center justify-between">
              <span className="text-[13px] text-slate-500 dark:text-slate-400">Semestr GPA (4.0)</span>
              <span className="font-mono text-[20px] font-bold text-slate-900 dark:text-white tabular-nums">
                {gpa4.toFixed(2)}
              </span>
            </div>
            <div className="pb-4 flex items-center justify-between">
              <span className="text-[13px] text-slate-500 dark:text-slate-400">Joriy kreditlar</span>
              <span className="font-mono text-[18px] font-semibold text-slate-900 dark:text-white tabular-nums">
                {totalCredits} / 30
              </span>
            </div>
            <div className="pb-4 flex items-center justify-between">
              <span className="text-[13px] text-slate-500 dark:text-slate-400">Qayd etilgan darslar</span>
              <span className="font-mono text-[18px] font-semibold text-slate-900 dark:text-white tabular-nums">
                {attendedCount}
              </span>
            </div>
            <div className="pt-1">
              <div className="flex items-center justify-between text-[12px] text-slate-500 dark:text-slate-400 mb-2">
                <span>O‘quv reja bajarilishi</span>
                <span className="font-mono tabular-nums text-slate-900 dark:text-white">76%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className="h-full w-[76%] rounded-full bg-[#5B4DF5]" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
