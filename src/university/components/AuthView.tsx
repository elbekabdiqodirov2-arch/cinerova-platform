import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, Mail, Moon, Sun, UserPlus } from 'lucide-react';
import { useUniversity } from '../context/UniversityContext';
import { CAMPUS_HERO_IMAGE, CREATOR_AVATAR_IMAGE, GROUPS_LIST } from '../seedData';
import type { Language, UserRole } from '../types';

const DEMO_ACCOUNTS: {
  role: UserRole;
  email: string;
  password: string;
  name: string;
}[] = [
  { role: 'student', email: 'talaba@smartuni.uz', password: 'Smart2026!', name: 'Madina Karimova' },
  { role: 'teacher', email: 'oqituvchi@smartuni.uz', password: 'Smart2026!', name: 'Prof. Dilnoza Abdullayeva' },
  { role: 'dean', email: 'dekan@smartuni.uz', password: 'Smart2026!', name: 'Prof. Rustam Xolmatov' },
  { role: 'admin', email: 'admin@smartuni.uz', password: 'Admin2026!', name: 'Abdiqodirov Elbek' },
];

export const AuthView: React.FC = () => {
  const { login, register, theme, toggleTheme, language, setLanguage, t } = useUniversity();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Login fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Register extra fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('+998 ');
  const [regRole, setRegRole] = useState<UserRole>('student');
  const [group, setGroup] = useState('ATT-21');
  const [department, setDepartment] = useState('Axborot tizimlari va texnologiyalari');

  const langs: { code: Language; label: string }[] = [
    { code: 'uz', label: 'UZ' },
    { code: 'ru', label: 'RU' },
    { code: 'en', label: 'EN' },
  ];

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await login(email, password);
      if (!res.ok) setError(res.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.trim().length < 6) {
      setError('Parol kamida 6 ta belgidan iborat bo‘lishi kerak.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await register({
        fullName,
        email,
        password,
        phone,
        role: regRole,
        group: regRole === 'student' ? group : undefined,
        department,
      });
      if (!res.ok) setError(res.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickDemo = async (acc: (typeof DEMO_ACCOUNTS)[number]) => {
    setError('');
    setEmail(acc.email);
    setPassword(acc.password);
    setMode('login');
    setSubmitting(true);
    try {
      const res = await login(acc.email, acc.password);
      if (!res.ok) setError(res.message);
    } finally {
      setSubmitting(false);
    }
  };

  const copy =
    language === 'ru'
      ? {
          loginTitle: 'Вход в систему',
          registerTitle: 'Регистрация аккаунта',
          loginSub: 'Войдите в свой кабинет студента, преподавателя или администратора.',
          registerSub: 'Создайте новую учётную запись в единой системе университета.',
          tabLogin: 'Вход',
          tabRegister: 'Регистрация',
          email: 'Электронная почта',
          password: 'Пароль',
          fullName: 'Полное имя (Ф.И.О.)',
          phone: 'Номер телефона',
          role: 'Роль в университете',
          department: 'Направление / Кафедра',
          submitLogin: 'Войти в кабинет',
          submitRegister: 'Создать аккаунт',
          quickTitle: 'Быстрый вход (демо-аккаунты)',
          quickHint: 'Нажмите на любую роль, чтобы войти одним кликом.',
          heroHeading: 'Единая цифровая экосистема университета',
          heroDesc: 'Расписание, QR-посещаемость, оценки и GPA, электронное обучение, библиотека и обращения в одном окне.',
          creatorLabel: 'Abdiqodirov Elbek yaratgan loyiha',
          creatorRole: 'Автор проекта · Разработчик',
        }
      : language === 'en'
      ? {
          loginTitle: 'Sign in',
          registerTitle: 'Create account',
          loginSub: 'Access your student, lecturer, dean, or administrator workspace.',
          registerSub: 'Register a new account in the unified university platform.',
          tabLogin: 'Sign in',
          tabRegister: 'Register',
          email: 'Email address',
          password: 'Password',
          fullName: 'Full name',
          phone: 'Phone number',
          role: 'University role',
          department: 'Major / Department',
          submitLogin: 'Sign in to workspace',
          submitRegister: 'Create account',
          quickTitle: 'Quick access (demo accounts)',
          quickHint: 'Select any role below to sign in instantly.',
          heroHeading: 'Unified digital university ecosystem',
          heroDesc: 'Timetable, QR attendance, grades & GPA, e-learning, library, and student requests in one workspace.',
          creatorLabel: 'Abdiqodirov Elbek yaratgan loyiha',
          creatorRole: 'Project Author · Creator',
        }
      : {
          loginTitle: 'Tizimga kirish',
          registerTitle: 'Ro‘yxatdan o‘tish',
          loginSub: 'Talaba, o‘qituvchi, dekanat yoki administrator kabinetiga kiring.',
          registerSub: 'Yagona raqamli universitet tizimida yangi hisob yarating.',
          tabLogin: 'Kirish',
          tabRegister: 'Ro‘yxatdan o‘tish',
          email: 'Elektron pochta',
          password: 'Parol',
          fullName: 'To‘liq ism (F.I.Sh.)',
          phone: 'Telefon raqam',
          role: 'Foydalanuvchi roli',
          department: 'Yo‘nalish / Kafedra',
          submitLogin: 'Kabinetga kirish',
          submitRegister: 'Hisob yaratish',
          quickTitle: 'Tezkor kirish (sinov hisoblari)',
          quickHint: 'Istalgan rolni bosing — darhol shu kabinetga kirasiz.',
          heroHeading: 'Yagona raqamli universitet ekotizimi',
          heroDesc: 'Dars jadvali, QR davomat, baholar va GPA, elektron ta’lim, kutubxona hamda murojaatlar bitta platformada.',
          creatorLabel: 'Abdiqodirov Elbek yaratgan loyiha',
          creatorRole: 'Loyiha muallifi · Asoschi',
        };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F5F7FB] dark:bg-[#070B14] text-slate-900 dark:text-slate-100">
      {/* Left Brand / Visual Panel */}
      <div className="relative lg:w-[46%] min-h-[260px] lg:min-h-screen overflow-hidden bg-slate-950 text-white flex flex-col justify-between p-7 lg:p-12">
        <img
          src={CAMPUS_HERO_IMAGE}
          alt="SMART UNIVERSITY Campus"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#070B14]/95 via-[#070B14]/70 to-[#1E1B4B]/55"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#5B4DF5] text-white font-display font-bold text-sm">
            CT
          </span>
          <span className="font-display font-bold text-[16px] tracking-tight text-white">
            {t.appName}
          </span>
        </div>

        <div className="relative z-10 max-w-md py-8 lg:py-0">
          <p className="font-mono text-[12px] text-indigo-200/90 mb-3">
            {t.termLabel}
          </p>
          <h1 className="font-display text-3xl lg:text-[38px] font-bold tracking-tight leading-[1.15] text-white [text-wrap:balance]">
            {copy.heroHeading}
          </h1>
          <p className="mt-4 text-[14.5px] text-slate-300 leading-relaxed">
            {copy.heroDesc}
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-4 pt-4 border-t border-white/15">
          <img
            src={CREATOR_AVATAR_IMAGE}
            alt="Abdiqodirov Elbek"
            referrerPolicy="no-referrer"
            className="h-16 w-16 rounded-xl object-cover object-top border border-white/25 bg-white shrink-0"
          />
          <div className="min-w-0">
            <div className="font-display text-[15px] font-bold text-white leading-snug">
              {copy.creatorLabel}
            </div>
            <div className="mt-0.5 text-[12.5px] text-indigo-200/85">
              {copy.creatorRole}
            </div>
          </div>
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex-1 flex flex-col p-6 lg:p-12">
        {/* Top controls: Language + Theme */}
        <div className="flex items-center justify-end gap-2 mb-6">
          <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-white dark:bg-[#0E1422] border border-slate-200 dark:border-slate-800">
            {langs.map((l) => (
              <button
                key={l.code}
                onClick={() => setLanguage(l.code)}
                className={`px-2.5 py-1 text-[11.5px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                  language === l.code
                    ? 'bg-slate-900 text-white dark:bg-[#5B4DF5]'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
          <button
            onClick={toggleTheme}
            className="h-9 w-9 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            aria-label={theme === 'dark' ? t.lightMode : t.darkMode}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <div className="flex-1 flex items-center justify-center">
          <div className="w-full max-w-md space-y-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                {mode === 'login' ? copy.loginTitle : copy.registerTitle}
              </h2>
              <p className="mt-1.5 text-[13.5px] text-slate-500 dark:text-slate-400">
                {mode === 'login' ? copy.loginSub : copy.registerSub}
              </p>
            </div>

            {/* Mode Switch */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-[#0E1422] border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`py-2 text-[13px] font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {copy.tabLogin}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`py-2 text-[13px] font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {copy.tabRegister}
              </button>
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-[13px] text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <form
              onSubmit={mode === 'login' ? handleLogin : handleRegister}
              className="space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] p-6"
            >
              {mode === 'register' && (
                <>
                  <div>
                    <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                      {copy.fullName}
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Azizbek Karimov"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13.5px]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                        {copy.role}
                      </label>
                      <select
                        value={regRole}
                        onChange={(e) => setRegRole(e.target.value as UserRole)}
                        className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13px]"
                      >
                        <option value="student">{t.roles.student}</option>
                        <option value="teacher">{t.roles.teacher}</option>
                        <option value="dean">{t.roles.dean}</option>
                      </select>
                    </div>
                    {regRole === 'student' ? (
                      <div>
                        <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                          {t.common.group}
                        </label>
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
                    ) : (
                      <div>
                        <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                          {copy.phone}
                        </label>
                        <input
                          type="text"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13px]"
                        />
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                      {copy.department}
                    </label>
                    <input
                      type="text"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13px]"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  {copy.email}
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="talaba@smartuni.uz"
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13.5px]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  {copy.password}
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-10 pl-9 pr-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13.5px]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    aria-label="Parolni ko‘rsatish"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-lg bg-[#5B4DF5] hover:bg-[#4E40E4] disabled:opacity-60 text-white text-[13.5px] font-medium transition-colors"
              >
                {mode === 'login' ? (
                  <>
                    <span>{copy.submitLogin}</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" />
                    <span>{copy.submitRegister}</span>
                  </>
                )}
              </button>
            </form>

            {/* Quick Demo Accounts */}
            <div className="space-y-2.5">
              <div>
                <h3 className="text-[12.5px] font-semibold text-slate-700 dark:text-slate-200">
                  {copy.quickTitle}
                </h3>
                <p className="text-[12px] text-slate-500 dark:text-slate-400">
                  {copy.quickHint}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={submitting}
                    onClick={() => handleQuickDemo(acc)}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] hover:border-[#5B4DF5] dark:hover:border-[#6D5EF8] text-left transition-colors"
                  >
                    <div className="text-[12.5px] font-semibold text-slate-900 dark:text-white">
                      {t.roles[acc.role]}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {acc.email}
                    </div>
                    <div className="font-mono text-[10.5px] text-[#5B4DF5] dark:text-[#A59BFF] mt-0.5">
                      {acc.password}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
