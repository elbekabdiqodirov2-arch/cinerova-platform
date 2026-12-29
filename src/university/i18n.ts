import type { DayOfWeek, Language, ModuleId, UserRole } from './types';

export interface Translations {
  appName: string;
  termLabel: string;
  searchPlaceholder: string;
  noSearchResults: string;
  notifications: string;
  markAllRead: string;
  darkMode: string;
  lightMode: string;
  roleLabel: string;
  roles: Record<UserRole, string>;
  navGroups: {
    main: string;
    academic: string;
    campus: string;
    system: string;
  };
  modules: Record<ModuleId, string>;
  days: Record<DayOfWeek, string>;
  daysShort: Record<DayOfWeek, string>;
  dashboard: {
    welcome: string;
    subtitle: string;
    totalStudents: string;
    activeTeachers: string;
    avgAttendance: string;
    avgGpa: string;
    myGpa: string;
    myAttendance: string;
    pendingTasks: string;
    todayLessons: string;
    groupsManaged: string;
    openRequests: string;
    attendanceTrend: string;
    facultyComparison: string;
    timeframeWeek: string;
    timeframeMonth: string;
    timeframeTerm: string;
    attendanceLegend: string;
    progressLegend: string;
    todayScheduleTitle: string;
    viewAll: string;
    recentAnnouncements: string;
    quickQr: string;
    quickGrades: string;
    quickRequest: string;
    quickSchedule: string;
  };
  common: {
    save: string;
    cancel: string;
    add: string;
    delete: string;
    edit: string;
    close: string;
    search: string;
    all: string;
    filter: string;
    exportCsv: string;
    printReport: string;
    submit: string;
    status: string;
    date: string;
    room: string;
    group: string;
    teacher: string;
    subject: string;
    credits: string;
    actions: string;
    present: string;
    late: string;
    absent: string;
    lecture: string;
    practice: string;
    lab: string;
    emptyState: string;
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  uz: {
    appName: 'Cinerova talabasi',
    termLabel: '2026–2027 · Kuzgi semestr',
    searchPlaceholder: 'Talaba, fan, kitob yoki xona qidirish...',
    noSearchResults: 'Hech qanday natija topilmadi',
    notifications: 'Bildirishnomalar',
    markAllRead: 'Barchasini o‘qilgan qilish',
    darkMode: 'Tungi rejim',
    lightMode: 'Kunduzgi rejim',
    roleLabel: 'Rolni almashtirish',
    roles: {
      student: 'Talaba',
      teacher: 'O‘qituvchi',
      dean: 'Dekanat',
      admin: 'Administrator',
    },
    navGroups: {
      main: 'Asosiy',
      academic: 'O‘quv jarayoni',
      campus: 'Xizmatlar',
      system: 'Boshqaruv',
    },
    modules: {
      dashboard: 'Bosh sahifa',
      profile: 'Shaxsiy kabinet',
      schedule: 'Dars jadvali',
      attendance: 'Smart davomat',
      grades: 'Baholash va GPA',
      elearning: 'Elektron ta’lim',
      library: 'Elektron kutubxona',
      analytics: 'Statistika va hisobotlar',
      requests: 'Elektron murojaatlar',
      campus: 'Smart Campus',
      notifications: 'Xabarnomalar',
      security: 'Axborot xavfsizligi',
    },
    days: {
      mon: 'Dushanba',
      tue: 'Seshanba',
      wed: 'Chorshanba',
      thu: 'Payshanba',
      fri: 'Juma',
      sat: 'Shanba',
    },
    daysShort: {
      mon: 'Dush',
      tue: 'Sesh',
      wed: 'Chor',
      thu: 'Pay',
      fri: 'Jum',
      sat: 'Shan',
    },
    dashboard: {
      welcome: 'Xush kelibsiz',
      subtitle: 'Bugungi o‘quv jarayoni, davomat va akademik ko‘rsatkichlar bir joyda.',
      totalStudents: 'Jami talabalar',
      activeTeachers: 'Professor-o‘qituvchilar',
      avgAttendance: 'O‘rtacha davomat',
      avgGpa: 'O‘rtacha GPA',
      myGpa: 'Joriy GPA (4.0)',
      myAttendance: 'Shaxsiy davomat',
      pendingTasks: 'Topshirilmagan vazifalar',
      todayLessons: 'Bugungi darslar',
      groupsManaged: 'Biriktirilgan guruhlar',
      openRequests: 'Ko‘rib chiqilayotgan murojaatlar',
      attendanceTrend: 'Davomat va o‘zlashtirish dinamikasi',
      facultyComparison: 'Fakultetlar ko‘rsatkichlari',
      timeframeWeek: 'Haftalik',
      timeframeMonth: 'Oylik',
      timeframeTerm: 'Semestr',
      attendanceLegend: 'Davomat %',
      progressLegend: 'O‘zlashtirish %',
      todayScheduleTitle: 'Bugungi dars jadvali',
      viewAll: 'Barchasini ko‘rish',
      recentAnnouncements: 'So‘nggi e’lonlar',
      quickQr: 'QR davomat',
      quickGrades: 'Baholarni ko‘rish',
      quickRequest: 'Ariza yuborish',
      quickSchedule: 'Dars jadvali',
    },
    common: {
      save: 'Saqlash',
      cancel: 'Bekor qilish',
      add: 'Qo‘shish',
      delete: 'O‘chirish',
      edit: 'Tahrirlash',
      close: 'Yopish',
      search: 'Qidirish',
      all: 'Barchasi',
      filter: 'Filtr',
      exportCsv: 'Excel (CSV) yuklash',
      printReport: 'Chop etish / PDF',
      submit: 'Yuborish',
      status: 'Holat',
      date: 'Sana',
      room: 'Xona',
      group: 'Guruh',
      teacher: 'O‘qituvchi',
      subject: 'Fan',
      credits: 'Kredit',
      actions: 'Amallar',
      present: 'Kelgan',
      late: 'Kechikkan',
      absent: 'Kelmagan',
      lecture: 'Ma’ruza',
      practice: 'Amaliy',
      lab: 'Laboratoriya',
      emptyState: 'Ma’lumot topilmadi',
    },
  },
  ru: {
    appName: 'Cinerova talabasi',
    termLabel: '2026–2027 · Осенний семестр',
    searchPlaceholder: 'Поиск студента, предмета, книги или аудитории...',
    noSearchResults: 'Ничего не найдено',
    notifications: 'Уведомления',
    markAllRead: 'Отметить все прочитанными',
    darkMode: 'Тёмная тема',
    lightMode: 'Светлая тема',
    roleLabel: 'Сменить роль',
    roles: {
      student: 'Студент',
      teacher: 'Преподаватель',
      dean: 'Деканат',
      admin: 'Администратор',
    },
    navGroups: {
      main: 'Основное',
      academic: 'Учебный процесс',
      campus: 'Сервисы',
      system: 'Управление',
    },
    modules: {
      dashboard: 'Главная',
      profile: 'Личный кабинет',
      schedule: 'Расписание',
      attendance: 'QR-посещаемость',
      grades: 'Оценки и GPA',
      elearning: 'Электронное обучение',
      library: 'Библиотека',
      analytics: 'Статистика и отчёты',
      requests: 'Обращения',
      campus: 'Умный кампус',
      notifications: 'Объявления',
      security: 'Безопасность и аудит',
    },
    days: {
      mon: 'Понедельник',
      tue: 'Вторник',
      wed: 'Среда',
      thu: 'Четверг',
      fri: 'Пятница',
      sat: 'Суббота',
    },
    daysShort: {
      mon: 'Пн',
      tue: 'Вт',
      wed: 'Ср',
      thu: 'Чт',
      fri: 'Пт',
      sat: 'Сб',
    },
    dashboard: {
      welcome: 'Добро пожаловать',
      subtitle: 'Учебный процесс, посещаемость и академическая аналитика в единой системе.',
      totalStudents: 'Всего студентов',
      activeTeachers: 'Преподаватели',
      avgAttendance: 'Средняя посещаемость',
      avgGpa: 'Средний GPA',
      myGpa: 'Текущий GPA (4.0)',
      myAttendance: 'Личная посещаемость',
      pendingTasks: 'Активные задания',
      todayLessons: 'Занятия сегодня',
      groupsManaged: 'Группы в ведении',
      openRequests: 'Открытые обращения',
      attendanceTrend: 'Динамика посещаемости и успеваемости',
      facultyComparison: 'Показатели факультетов',
      timeframeWeek: 'Неделя',
      timeframeMonth: 'Месяц',
      timeframeTerm: 'Семестр',
      attendanceLegend: 'Посещаемость %',
      progressLegend: 'Успеваемость %',
      todayScheduleTitle: 'Расписание на сегодня',
      viewAll: 'Смотреть всё',
      recentAnnouncements: 'Последние объявления',
      quickQr: 'QR-посещаемость',
      quickGrades: 'Оценки',
      quickRequest: 'Подать заявку',
      quickSchedule: 'Расписание',
    },
    common: {
      save: 'Сохранить',
      cancel: 'Отмена',
      add: 'Добавить',
      delete: 'Удалить',
      edit: 'Изменить',
      close: 'Закрыть',
      search: 'Поиск',
      all: 'Все',
      filter: 'Фильтр',
      exportCsv: 'Скачать CSV (Excel)',
      printReport: 'Печать / PDF',
      submit: 'Отправить',
      status: 'Статус',
      date: 'Дата',
      room: 'Аудитория',
      group: 'Группа',
      teacher: 'Преподаватель',
      subject: 'Предмет',
      credits: 'Кредиты',
      actions: 'Действия',
      present: 'Присутствовал',
      late: 'Опоздал',
      absent: 'Отсутствовал',
      lecture: 'Лекция',
      practice: 'Практика',
      lab: 'Лабораторная',
      emptyState: 'Данные не найдены',
    },
  },
  en: {
    appName: 'Cinerova talabasi',
    termLabel: '2026–2027 · Fall Semester',
    searchPlaceholder: 'Search student, course, book, or room...',
    noSearchResults: 'No matching results',
    notifications: 'Notifications',
    markAllRead: 'Mark all read',
    darkMode: 'Dark mode',
    lightMode: 'Light mode',
    roleLabel: 'Switch role',
    roles: {
      student: 'Student',
      teacher: 'Lecturer',
      dean: 'Dean’s Office',
      admin: 'Administrator',
    },
    navGroups: {
      main: 'Overview',
      academic: 'Academics',
      campus: 'Services',
      system: 'Administration',
    },
    modules: {
      dashboard: 'Dashboard',
      profile: 'My Profile',
      schedule: 'Schedule',
      attendance: 'QR Attendance',
      grades: 'Grades & GPA',
      elearning: 'E-Learning',
      library: 'Digital Library',
      analytics: 'Analytics & Reports',
      requests: 'E-Requests',
      campus: 'Smart Campus',
      notifications: 'Announcements',
      security: 'Security & Audit',
    },
    days: {
      mon: 'Monday',
      tue: 'Tuesday',
      wed: 'Wednesday',
      thu: 'Thursday',
      fri: 'Friday',
      sat: 'Saturday',
    },
    daysShort: {
      mon: 'Mon',
      tue: 'Tue',
      wed: 'Wed',
      thu: 'Thu',
      fri: 'Fri',
      sat: 'Sat',
    },
    dashboard: {
      welcome: 'Welcome back',
      subtitle: 'Academic schedule, attendance, and performance analytics in one workspace.',
      totalStudents: 'Total students',
      activeTeachers: 'Faculty members',
      avgAttendance: 'Average attendance',
      avgGpa: 'Average GPA',
      myGpa: 'Current GPA (4.0)',
      myAttendance: 'Personal attendance',
      pendingTasks: 'Pending assignments',
      todayLessons: 'Today’s classes',
      groupsManaged: 'Managed groups',
      openRequests: 'Open requests',
      attendanceTrend: 'Attendance & progress trend',
      facultyComparison: 'Faculty performance',
      timeframeWeek: 'Week',
      timeframeMonth: 'Month',
      timeframeTerm: 'Semester',
      attendanceLegend: 'Attendance %',
      progressLegend: 'Progress %',
      todayScheduleTitle: 'Today’s schedule',
      viewAll: 'View all',
      recentAnnouncements: 'Recent announcements',
      quickQr: 'QR Attendance',
      quickGrades: 'View grades',
      quickRequest: 'New request',
      quickSchedule: 'Schedule',
    },
    common: {
      save: 'Save',
      cancel: 'Cancel',
      add: 'Add',
      delete: 'Delete',
      edit: 'Edit',
      close: 'Close',
      search: 'Search',
      all: 'All',
      filter: 'Filter',
      exportCsv: 'Export CSV (Excel)',
      printReport: 'Print / PDF',
      submit: 'Submit',
      status: 'Status',
      date: 'Date',
      room: 'Room',
      group: 'Group',
      teacher: 'Lecturer',
      subject: 'Course',
      credits: 'Credits',
      actions: 'Actions',
      present: 'Present',
      late: 'Late',
      absent: 'Absent',
      lecture: 'Lecture',
      practice: 'Seminar',
      lab: 'Laboratory',
      emptyState: 'No records found',
    },
  },
};
