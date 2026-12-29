import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { TRANSLATIONS, type Translations } from '../i18n';
import {
  DEFAULT_USERS,
  INITIAL_ASSIGNMENTS,
  INITIAL_ATTENDANCE,
  INITIAL_AUDIT_LOGS,
  INITIAL_GRADES,
  INITIAL_NOTIFICATIONS,
  INITIAL_REQUESTS,
  INITIAL_SCHEDULE,
  INITIAL_SUBJECTS,
} from '../seedData';
import type {
  Assignment,
  AttendanceRecord,
  AuditLogEntry,
  AuthAccount,
  GradeRecord,
  Language,
  ModuleId,
  NotificationItem,
  QrSession,
  QuizAttempt,
  RequestCategory,
  RequestStatus,
  ScheduleItem,
  Subject,
  ThemeMode,
  UniversityRequest,
  UserProfile,
  UserRole,
} from '../types';
import { generateSessionToken, hashPassword, nowIsoShort, todayDateStr } from '../utils';

interface PersistedState {
  theme: ThemeMode;
  language: Language;
  isAuthenticated: boolean;
  activeEmail: string | null;
  accounts: AuthAccount[];
  role: UserRole;
  users: Record<UserRole, UserProfile>;
  schedule: ScheduleItem[];
  attendance: AttendanceRecord[];
  grades: GradeRecord[];
  assignments: Assignment[];
  quizAttempts: QuizAttempt[];
  bookmarks: string[];
  requests: UniversityRequest[];
  notifications: NotificationItem[];
  auditLogs: AuditLogEntry[];
  lastBackup: string;
}

const STORAGE_KEY = 'smart_university_v2_state';

function loadInitialState(): PersistedState {
  const defaults: PersistedState = {
    theme: 'dark',
    language: 'uz',
    isAuthenticated: false,
    activeEmail: null,
    accounts: [],
    role: 'student',
    users: DEFAULT_USERS,
    schedule: INITIAL_SCHEDULE,
    attendance: INITIAL_ATTENDANCE,
    grades: INITIAL_GRADES,
    assignments: INITIAL_ASSIGNMENTS,
    quizAttempts: [
      {
        id: 'qa-init',
        subjectId: 'sub-db',
        subjectName: 'Ma’lumotlar bazasi va Xavfsizlik',
        score: 4,
        total: 5,
        date: '2026-12-25 18:10',
      },
    ],
    bookmarks: ['bk-1', 'bk-3'],
    requests: INITIAL_REQUESTS,
    notifications: INITIAL_NOTIFICATIONS,
    auditLogs: INITIAL_AUDIT_LOGS,
    lastBackup: '2026-12-28 16:30',
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      ...defaults,
      ...parsed,
      users: parsed.users
        ? {
            ...DEFAULT_USERS,
            ...parsed.users,
            admin: {
              ...DEFAULT_USERS.admin,
              ...parsed.users.admin,
              fullName: DEFAULT_USERS.admin.fullName,
              avatar: DEFAULT_USERS.admin.avatar,
            },
          }
        : DEFAULT_USERS,
    };
  } catch {
    return defaults;
  }
}

interface UniversityContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  t: Translations;
  isAuthenticated: boolean;
  accountsCount: number;
  login: (email: string, password: string) => Promise<{ ok: boolean; message: string }>;
  register: (payload: {
    fullName: string;
    email: string;
    password: string;
    phone: string;
    role: UserRole;
    group?: string;
    department: string;
  }) => Promise<{ ok: boolean; message: string }>;
  logout: () => void;
  role: UserRole;
  setRole: (role: UserRole) => void;
  currentUser: UserProfile;
  updateCurrentUser: (patch: Partial<UserProfile>) => void;
  activeModule: ModuleId;
  setActiveModule: (mod: ModuleId) => void;
  subjects: Subject[];
  schedule: ScheduleItem[];
  addScheduleItem: (item: Omit<ScheduleItem, 'id'>) => void;
  deleteScheduleItem: (id: string) => void;
  attendance: AttendanceRecord[];
  activeQrSession: QrSession | null;
  startQrSession: (params: { subjectId: string; group: string; room: string; durationSec: number }) => QrSession;
  rotateQrToken: () => void;
  stopQrSession: () => void;
  checkInWithQr: (tokenInput: string) => { ok: boolean; message: string };
  grades: GradeRecord[];
  updateGrade: (id: string, midterm1: number, midterm2: number, finalExam: number) => void;
  assignments: Assignment[];
  submitAssignment: (id: string, note: string) => void;
  gradeAssignment: (id: string, score: number, feedback: string) => void;
  quizAttempts: QuizAttempt[];
  recordQuizAttempt: (score: number, total: number) => void;
  bookmarks: string[];
  toggleBookmark: (bookId: string) => void;
  requests: UniversityRequest[];
  createRequest: (payload: { category: RequestCategory; subject: string; description: string }) => void;
  updateRequestStatus: (id: string, status: RequestStatus, reply: string) => void;
  notifications: NotificationItem[];
  unreadCount: number;
  markAllNotificationsRead: () => void;
  markNotificationRead: (id: string) => void;
  publishAnnouncement: (payload: {
    title: string;
    body: string;
    type: NotificationItem['type'];
    audience: NotificationItem['audience'];
  }) => void;
  auditLogs: AuditLogEntry[];
  logAction: (action: string, module: ModuleId, details: string, severity?: AuditLogEntry['severity']) => void;
  lastBackup: string;
  triggerBackup: () => void;
  resetDemoData: () => void;
}

const UniversityContext = createContext<UniversityContextValue | null>(null);

export const UniversityProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [activeQrSession, setActiveQrSession] = useState<QrSession | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.lang = state.language;
  }, [state.theme, state.language]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  const appendAudit = useCallback(
    (
      prev: PersistedState,
      action: string,
      module: ModuleId,
      details: string,
      severity: AuditLogEntry['severity'] = 'info'
    ): AuditLogEntry[] => {
      const actor = prev.users[prev.role];
      const entry: AuditLogEntry = {
        id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp: nowIsoShort(),
        actorName: actor.fullName,
        actorRole: prev.role,
        action,
        module,
        details,
        ip: '10.14.2.18',
        severity,
      };
      return [entry, ...prev.auditLogs].slice(0, 60);
    },
    []
  );

  const toggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  const setLanguage = useCallback((language: Language) => {
    setState((prev) => ({ ...prev, language }));
  }, []);

  // Seed default demo accounts with SHA-256 hashes (no plaintext stored)
  useEffect(() => {
    if (state.accounts.length > 0) return;
    let cancelled = false;
    (async () => {
      const smartHash = await hashPassword('Smart2026!');
      const adminHash = await hashPassword('Admin2026!');
      if (cancelled) return;
      const seeded: AuthAccount[] = [
        {
          id: DEFAULT_USERS.student.id,
          email: 'talaba@smartuni.uz',
          passwordHash: smartHash,
          role: 'student',
          fullName: DEFAULT_USERS.student.fullName,
          phone: DEFAULT_USERS.student.phone,
          faculty: DEFAULT_USERS.student.faculty,
          department: DEFAULT_USERS.student.department,
          group: DEFAULT_USERS.student.group,
          studentId: DEFAULT_USERS.student.studentId,
          createdAt: '2026-09-01 09:00',
        },
        {
          id: DEFAULT_USERS.teacher.id,
          email: 'oqituvchi@smartuni.uz',
          passwordHash: smartHash,
          role: 'teacher',
          fullName: DEFAULT_USERS.teacher.fullName,
          phone: DEFAULT_USERS.teacher.phone,
          faculty: DEFAULT_USERS.teacher.faculty,
          department: DEFAULT_USERS.teacher.department,
          createdAt: '2026-09-01 09:00',
        },
        {
          id: DEFAULT_USERS.dean.id,
          email: 'dekan@smartuni.uz',
          passwordHash: smartHash,
          role: 'dean',
          fullName: DEFAULT_USERS.dean.fullName,
          phone: DEFAULT_USERS.dean.phone,
          faculty: DEFAULT_USERS.dean.faculty,
          department: DEFAULT_USERS.dean.department,
          createdAt: '2026-09-01 09:00',
        },
        {
          id: DEFAULT_USERS.admin.id,
          email: 'admin@smartuni.uz',
          passwordHash: adminHash,
          role: 'admin',
          fullName: DEFAULT_USERS.admin.fullName,
          phone: DEFAULT_USERS.admin.phone,
          faculty: DEFAULT_USERS.admin.faculty,
          department: DEFAULT_USERS.admin.department,
          createdAt: '2026-09-01 09:00',
        },
      ];
      setState((prev) => (prev.accounts.length > 0 ? prev : { ...prev, accounts: seeded }));
    })();
    return () => {
      cancelled = true;
    };
  }, [state.accounts.length]);

  const login = useCallback(
    async (emailInput: string, passwordInput: string): Promise<{ ok: boolean; message: string }> => {
      const normalized = emailInput.trim().toLowerCase();
      const inputHash = await hashPassword(passwordInput);

      let found = state.accounts.find((a) => a.email.toLowerCase() === normalized);
      // Fallback check if user clicks immediately before async seed settles
      if (!found && state.accounts.length === 0) {
        const smartHash = await hashPassword('Smart2026!');
        const adminHash = await hashPassword('Admin2026!');
        const fallbackMap: Record<string, { role: UserRole; hash: string }> = {
          'talaba@smartuni.uz': { role: 'student', hash: smartHash },
          'oqituvchi@smartuni.uz': { role: 'teacher', hash: smartHash },
          'dekan@smartuni.uz': { role: 'dean', hash: smartHash },
          'admin@smartuni.uz': { role: 'admin', hash: adminHash },
        };
        const hit = fallbackMap[normalized];
        if (hit && hit.hash === inputHash) {
          const u = DEFAULT_USERS[hit.role];
          found = {
            id: u.id,
            email: normalized,
            passwordHash: hit.hash,
            role: hit.role,
            fullName: u.fullName,
            phone: u.phone,
            faculty: u.faculty,
            department: u.department,
            group: u.group,
            studentId: u.studentId,
            createdAt: nowIsoShort(),
          };
        }
      }

      if (!found || found.passwordHash !== inputHash) {
        setState((prev) => ({
          ...prev,
          auditLogs: appendAudit(
            prev,
            'Noto‘g‘ri kirish urinishi',
            'security',
            `Email: ${normalized || 'bo‘sh'}`,
            'warning'
          ),
        }));
        return { ok: false, message: 'Email yoki parol noto‘g‘ri. Sinov hisoblaridan birini tanlab ko‘ring.' };
      }

      const acc = found;
      setState((prev) => {
        const updatedProfile: UserProfile = {
          ...prev.users[acc.role],
          id: acc.id,
          fullName: acc.fullName,
          email: acc.email,
          phone: acc.phone,
          faculty: acc.faculty,
          department: acc.department,
          group: acc.group ?? prev.users[acc.role].group,
          studentId: acc.studentId ?? prev.users[acc.role].studentId,
        };
        const nextUsers = { ...prev.users, [acc.role]: updatedProfile };
        return {
          ...prev,
          isAuthenticated: true,
          activeEmail: acc.email,
          role: acc.role,
          users: nextUsers,
          auditLogs: appendAudit(
            { ...prev, role: acc.role, users: nextUsers },
            'Tizimga kirish',
            'security',
            `${acc.fullName} (${acc.email}) muvaffaqiyatli kirdi`
          ),
        };
      });
      setActiveModule('dashboard');
      return { ok: true, message: 'OK' };
    },
    [appendAudit, state.accounts]
  );

  const register = useCallback(
    async (payload: {
      fullName: string;
      email: string;
      password: string;
      phone: string;
      role: UserRole;
      group?: string;
      department: string;
    }): Promise<{ ok: boolean; message: string }> => {
      const normalized = payload.email.trim().toLowerCase();
      if (!normalized || !payload.fullName.trim()) {
        return { ok: false, message: 'Ism va elektron pochta majburiy.' };
      }
      if (state.accounts.some((a) => a.email.toLowerCase() === normalized)) {
        return { ok: false, message: 'Bu email bilan hisob allaqachon mavjud.' };
      }
      const passwordHash = await hashPassword(payload.password);
      const safeRole: UserRole = payload.role === 'admin' ? 'student' : payload.role;
      const newId = `${safeRole.slice(0, 3)}-${Date.now().toString().slice(-6)}`;
      const studentCode = safeRole === 'student' ? `SU-2026-${Math.floor(1000 + Math.random() * 9000)}` : undefined;
      const newAcc: AuthAccount = {
        id: newId,
        email: normalized,
        passwordHash,
        role: safeRole,
        fullName: payload.fullName.trim(),
        phone: payload.phone.trim() || '+998 90 000 00 00',
        faculty: 'Axborot texnologiyalari fakulteti',
        department: payload.department.trim() || 'Axborot tizimlari va texnologiyalari',
        group: safeRole === 'student' ? payload.group || 'ATT-21' : undefined,
        studentId: studentCode,
        createdAt: nowIsoShort(),
      };

      setState((prev) => {
        const updatedProfile: UserProfile = {
          ...prev.users[safeRole],
          id: newAcc.id,
          fullName: newAcc.fullName,
          email: newAcc.email,
          phone: newAcc.phone,
          faculty: newAcc.faculty,
          department: newAcc.department,
          group: newAcc.group,
          studentId: newAcc.studentId,
          title:
            safeRole === 'student'
              ? 'Yangi talaba · Kunduzgi ta’lim'
              : safeRole === 'teacher'
              ? 'O‘qituvchi'
              : 'Dekanat xodimi',
          enrollmentYear: 2026,
        };
        const nextUsers = { ...prev.users, [safeRole]: updatedProfile };
        return {
          ...prev,
          isAuthenticated: true,
          activeEmail: newAcc.email,
          role: safeRole,
          accounts: [...prev.accounts, newAcc],
          users: nextUsers,
          auditLogs: appendAudit(
            { ...prev, role: safeRole, users: nextUsers },
            'Yangi ro‘yxatdan o‘tish',
            'security',
            `${newAcc.fullName} (${newAcc.email} · ${safeRole})`
          ),
        };
      });
      setActiveModule('dashboard');
      return { ok: true, message: 'OK' };
    },
    [appendAudit, state.accounts]
  );

  const logout = useCallback(() => {
    setActiveQrSession(null);
    setState((prev) => ({
      ...prev,
      isAuthenticated: false,
      activeEmail: null,
      auditLogs: appendAudit(prev, 'Tizimdan chiqish', 'security', `${prev.users[prev.role].fullName} chiqdi`),
    }));
    setActiveModule('dashboard');
  }, [appendAudit]);

  const setRole = useCallback(
    (role: UserRole) => {
      setState((prev) => ({
        ...prev,
        role,
        auditLogs: appendAudit(
          { ...prev, role },
          'Rol almashtirildi',
          'security',
          `${prev.users[role].fullName} (${role}) sifatida tizimga kirildi`,
          'info'
        ),
      }));
    },
    [appendAudit]
  );

  const updateCurrentUser = useCallback(
    (patch: Partial<UserProfile>) => {
      setState((prev) => ({
        ...prev,
        users: {
          ...prev.users,
          [prev.role]: {
            ...prev.users[prev.role],
            ...patch,
          },
        },
        auditLogs: appendAudit(prev, 'Profil yangilandi', 'profile', 'Shaxsiy aloqa ma’lumotlari saqlandi'),
      }));
    },
    [appendAudit]
  );

  const addScheduleItem = useCallback(
    (item: Omit<ScheduleItem, 'id'>) => {
      setState((prev) => {
        const newItem: ScheduleItem = { ...item, id: `sch-${Date.now()}` };
        const ntf: NotificationItem = {
          id: `ntf-${Date.now()}`,
          type: 'schedule',
          title: `Yangi dars qo‘shildi: ${item.subjectName}`,
          body: `${item.group} guruhi · ${item.room} xona · ${item.startTime}–${item.endTime}`,
          author: prev.users[prev.role].fullName,
          createdAt: nowIsoShort(),
          read: false,
          audience: 'all',
        };
        return {
          ...prev,
          schedule: [...prev.schedule, newItem],
          notifications: [ntf, ...prev.notifications],
          auditLogs: appendAudit(
            prev,
            'Dars qo‘shildi',
            'schedule',
            `${item.group} · ${item.subjectName} (${item.room})`
          ),
        };
      });
    },
    [appendAudit]
  );

  const deleteScheduleItem = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.schedule.find((s) => s.id === id);
        return {
          ...prev,
          schedule: prev.schedule.filter((s) => s.id !== id),
          auditLogs: target
            ? appendAudit(prev, 'Dars o‘chirildi', 'schedule', `${target.group} · ${target.subjectName}`)
            : prev.auditLogs,
        };
      });
    },
    [appendAudit]
  );

  const startQrSession = useCallback(
    ({ subjectId, group, room, durationSec }: { subjectId: string; group: string; room: string; durationSec: number }) => {
      const subject = INITIAL_SUBJECTS.find((s) => s.id === subjectId) || INITIAL_SUBJECTS[0];
      const now = Date.now();
      const session: QrSession = {
        id: `ses-${now}`,
        subjectId: subject.id,
        subjectName: subject.name.uz,
        group,
        room,
        teacherName: state.users[state.role].fullName,
        token: generateSessionToken(6),
        createdAt: now,
        expiresAt: now + durationSec * 1000,
        durationSec,
        active: true,
      };
      setActiveQrSession(session);
      setState((prev) => ({
        ...prev,
        auditLogs: appendAudit(
          prev,
          'QR davomat boshlandi',
          'attendance',
          `${subject.name.uz} · ${group} · ${room} (${durationSec}s)`
        ),
      }));
      return session;
    },
    [appendAudit, state.role, state.users]
  );

  const rotateQrToken = useCallback(() => {
    setActiveQrSession((curr) => {
      if (!curr) return null;
      const now = Date.now();
      return {
        ...curr,
        token: generateSessionToken(6),
        createdAt: now,
        expiresAt: now + curr.durationSec * 1000,
      };
    });
  }, []);

  const stopQrSession = useCallback(() => {
    setActiveQrSession(null);
  }, []);

  const checkInWithQr = useCallback(
    (tokenInput: string): { ok: boolean; message: string } => {
      const clean = tokenInput.trim().toUpperCase();
      if (!clean) {
        return { ok: false, message: 'Kod kiritilmagan.' };
      }
      if (!activeQrSession || !activeQrSession.active) {
        setState((prev) => ({
          ...prev,
          auditLogs: appendAudit(
            prev,
            'Faol QR sessiya topilmadi',
            'attendance',
            `Kiritilgan kod: ${clean}`,
            'warning'
          ),
        }));
        return { ok: false, message: 'Hozirda faol QR sessiya mavjud emas. Avval dars uchun QR yarating.' };
      }
      if (Date.now() > activeQrSession.expiresAt) {
        setState((prev) => ({
          ...prev,
          auditLogs: appendAudit(
            prev,
            'Muddati o‘tgan QR urinishi',
            'attendance',
            `Kod ${clean} muddati tugagan`,
            'warning'
          ),
        }));
        return { ok: false, message: 'QR-kodning amal qilish muddati tugagan. Yangi kodni skanerlang.' };
      }
      if (clean !== activeQrSession.token) {
        setState((prev) => ({
          ...prev,
          auditLogs: appendAudit(
            prev,
            'Noto‘g‘ri QR token',
            'attendance',
            `Soxta yoki xato kod: ${clean}`,
            'warning'
          ),
        }));
        return { ok: false, message: 'Kod noto‘g‘ri. Server tekshiruvidan o‘tmadi.' };
      }

      const elapsedSec = (Date.now() - activeQrSession.createdAt) / 1000;
      const status: AttendanceRecord['status'] = elapsedSec > activeQrSession.durationSec * 0.75 ? 'late' : 'present';
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const stu = state.users.student;

      setState((prev) => {
        const already = prev.attendance.some(
          (a) => a.sessionId === activeQrSession.id && a.studentId === stu.id
        );
        if (already) return prev;
        const record: AttendanceRecord = {
          id: `att-${Date.now()}`,
          sessionId: activeQrSession.id,
          studentId: stu.id,
          studentName: stu.fullName,
          group: stu.group || activeQrSession.group,
          subjectName: activeQrSession.subjectName,
          room: activeQrSession.room,
          date: todayDateStr(),
          time: timeStr,
          status,
          method: 'qr',
          tokenUsed: clean,
        };
        return {
          ...prev,
          attendance: [record, ...prev.attendance],
          auditLogs: appendAudit(
            prev,
            'Davomat tasdiqlandi',
            'attendance',
            `${stu.fullName} · ${activeQrSession.subjectName} (${status})`
          ),
        };
      });

      return {
        ok: true,
        message:
          status === 'present'
            ? `Davomat muvaffaqiyatli tasdiqlandi (Kelgan · ${timeStr}).`
            : `Davomat qayd etildi (Kechikkan · ${timeStr}).`,
      };
    },
    [activeQrSession, appendAudit, state.users.student]
  );

  const updateGrade = useCallback(
    (id: string, midterm1: number, midterm2: number, finalExam: number) => {
      const m1 = Math.max(0, Math.min(25, Math.round(midterm1)));
      const m2 = Math.max(0, Math.min(25, Math.round(midterm2)));
      const fin = Math.max(0, Math.min(50, Math.round(finalExam)));
      setState((prev) => {
        const target = prev.grades.find((g) => g.id === id);
        if (!target) return prev;
        const actorName = prev.users[prev.role].fullName;
        const updated = prev.grades.map((g) =>
          g.id === id
            ? { ...g, midterm1: m1, midterm2: m2, finalExam: fin, updatedAt: nowIsoShort(), updatedBy: actorName }
            : g
        );
        const total = m1 + m2 + fin;
        const ntf: NotificationItem = {
          id: `ntf-${Date.now()}`,
          type: 'grade',
          title: `Baho yangilandi: ${target.subjectName}`,
          body: `${target.studentName} uchun yangi jami ball: ${total}/100 (${actorName}).`,
          author: 'Baholash tizimi',
          createdAt: nowIsoShort(),
          read: false,
          audience: 'students',
        };
        return {
          ...prev,
          grades: updated,
          notifications: [ntf, ...prev.notifications],
          auditLogs: appendAudit(
            prev,
            'Baho tahrirlandi',
            'grades',
            `${target.studentName} · ${target.subjectCode} → ${total}/100`
          ),
        };
      });
    },
    [appendAudit]
  );

  const submitAssignment = useCallback(
    (id: string, note: string) => {
      setState((prev) => {
        const target = prev.assignments.find((a) => a.id === id);
        if (!target) return prev;
        return {
          ...prev,
          assignments: prev.assignments.map((a) =>
            a.id === id
              ? { ...a, status: 'submitted', submissionNote: note, submittedAt: nowIsoShort() }
              : a
          ),
          auditLogs: appendAudit(prev, 'Topshiriq yuborildi', 'elearning', target.title),
        };
      });
    },
    [appendAudit]
  );

  const gradeAssignment = useCallback(
    (id: string, score: number, feedback: string) => {
      setState((prev) => {
        const target = prev.assignments.find((a) => a.id === id);
        if (!target) return prev;
        return {
          ...prev,
          assignments: prev.assignments.map((a) =>
            a.id === id
              ? {
                  ...a,
                  status: 'graded',
                  score: Math.max(0, Math.min(a.maxPoints, Math.round(score))),
                  feedback,
                }
              : a
          ),
          auditLogs: appendAudit(prev, 'Topshiriq baholandi', 'elearning', `${target.title} → ${score}/${target.maxPoints}`),
        };
      });
    },
    [appendAudit]
  );

  const recordQuizAttempt = useCallback(
    (score: number, total: number) => {
      setState((prev) => ({
        ...prev,
        quizAttempts: [
          {
            id: `qa-${Date.now()}`,
            subjectId: 'sub-db',
            subjectName: 'Ma’lumotlar bazasi va Xavfsizlik',
            score,
            total,
            date: nowIsoShort(),
          },
          ...prev.quizAttempts,
        ].slice(0, 10),
        auditLogs: appendAudit(prev, 'Onlayn test yakunlandi', 'elearning', `Natija: ${score}/${total}`),
      }));
    },
    [appendAudit]
  );

  const toggleBookmark = useCallback((bookId: string) => {
    setState((prev) => {
      const exists = prev.bookmarks.includes(bookId);
      return {
        ...prev,
        bookmarks: exists ? prev.bookmarks.filter((b) => b !== bookId) : [...prev.bookmarks, bookId],
      };
    });
  }, []);

  const createRequest = useCallback(
    (payload: { category: RequestCategory; subject: string; description: string }) => {
      setState((prev) => {
        const stu = prev.users.student;
        const code = `MR-2026-${String(prev.requests.length + 53).padStart(3, '0')}`;
        const req: UniversityRequest = {
          id: `req-${Date.now()}`,
          code,
          studentId: stu.id,
          studentName: stu.fullName,
          group: stu.group || 'ATT-21',
          category: payload.category,
          subject: payload.subject,
          description: payload.description,
          createdAt: nowIsoShort(),
          updatedAt: nowIsoShort(),
          status: 'submitted',
        };
        const ntf: NotificationItem = {
          id: `ntf-${Date.now()}`,
          type: 'request',
          title: `Yangi murojaat: ${code}`,
          body: `${stu.fullName} — ${payload.subject}`,
          author: 'Elektron murojaatlar',
          createdAt: nowIsoShort(),
          read: false,
          audience: 'staff',
        };
        return {
          ...prev,
          requests: [req, ...prev.requests],
          notifications: [ntf, ...prev.notifications],
          auditLogs: appendAudit(prev, 'Murojaat yuborildi', 'requests', `${code} · ${payload.subject}`),
        };
      });
    },
    [appendAudit]
  );

  const updateRequestStatus = useCallback(
    (id: string, status: RequestStatus, reply: string) => {
      setState((prev) => {
        const target = prev.requests.find((r) => r.id === id);
        if (!target) return prev;
        const handler = prev.users[prev.role].fullName;
        const ntf: NotificationItem = {
          id: `ntf-${Date.now()}`,
          type: 'request',
          title: `Murojaat holati yangilandi (${target.code})`,
          body: reply || `Yangi holat: ${status}`,
          author: handler,
          createdAt: nowIsoShort(),
          read: false,
          audience: 'students',
        };
        return {
          ...prev,
          requests: prev.requests.map((r) =>
            r.id === id
              ? { ...r, status, reply: reply || r.reply, handledBy: handler, updatedAt: nowIsoShort() }
              : r
          ),
          notifications: [ntf, ...prev.notifications],
          auditLogs: appendAudit(prev, 'Murojaat ko‘rib chiqildi', 'requests', `${target.code} → ${status}`),
        };
      });
    },
    [appendAudit]
  );

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const publishAnnouncement = useCallback(
    (payload: {
      title: string;
      body: string;
      type: NotificationItem['type'];
      audience: NotificationItem['audience'];
    }) => {
      setState((prev) => {
        const ntf: NotificationItem = {
          id: `ntf-${Date.now()}`,
          type: payload.type,
          title: payload.title,
          body: payload.body,
          author: prev.users[prev.role].fullName,
          createdAt: nowIsoShort(),
          read: false,
          audience: payload.audience,
        };
        return {
          ...prev,
          notifications: [ntf, ...prev.notifications],
          auditLogs: appendAudit(prev, 'E’lon chop etildi', 'notifications', payload.title),
        };
      });
    },
    [appendAudit]
  );

  const logAction = useCallback(
    (
      action: string,
      module: ModuleId,
      details: string,
      severity: AuditLogEntry['severity'] = 'info'
    ) => {
      setState((prev) => ({
        ...prev,
        auditLogs: appendAudit(prev, action, module, details, severity),
      }));
    },
    [appendAudit]
  );

  const triggerBackup = useCallback(() => {
    const ts = nowIsoShort();
    setState((prev) => ({
      ...prev,
      lastBackup: ts,
      auditLogs: appendAudit(prev, 'Zaxira nusxa yaratildi', 'security', `Snapshot saqlandi (${ts})`),
    }));
  }, [appendAudit]);

  const resetDemoData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setState(loadInitialState());
    setActiveQrSession(null);
  }, []);

  const unreadCount = state.notifications.filter((n) => !n.read).length;

  return (
    <UniversityContext.Provider
      value={{
        theme: state.theme,
        toggleTheme,
        language: state.language,
        setLanguage,
        t: TRANSLATIONS[state.language],
        isAuthenticated: state.isAuthenticated,
        accountsCount: state.accounts.length,
        login,
        register,
        logout,
        role: state.role,
        setRole,
        currentUser: state.users[state.role],
        updateCurrentUser,
        activeModule,
        setActiveModule,
        subjects: INITIAL_SUBJECTS,
        schedule: state.schedule,
        addScheduleItem,
        deleteScheduleItem,
        attendance: state.attendance,
        activeQrSession,
        startQrSession,
        rotateQrToken,
        stopQrSession,
        checkInWithQr,
        grades: state.grades,
        updateGrade,
        assignments: state.assignments,
        submitAssignment,
        gradeAssignment,
        quizAttempts: state.quizAttempts,
        recordQuizAttempt,
        bookmarks: state.bookmarks,
        toggleBookmark,
        requests: state.requests,
        createRequest,
        updateRequestStatus,
        notifications: state.notifications,
        unreadCount,
        markAllNotificationsRead,
        markNotificationRead,
        publishAnnouncement,
        auditLogs: state.auditLogs,
        logAction,
        lastBackup: state.lastBackup,
        triggerBackup,
        resetDemoData,
      }}
    >
      {children}
    </UniversityContext.Provider>
  );
};

export function useUniversity(): UniversityContextValue {
  const ctx = useContext(UniversityContext);
  if (!ctx) throw new Error('useUniversity must be used within UniversityProvider');
  return ctx;
}
