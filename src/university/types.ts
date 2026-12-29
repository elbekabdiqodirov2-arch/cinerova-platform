export type Language = 'uz' | 'ru' | 'en';
export type ThemeMode = 'dark' | 'light';
export type UserRole = 'student' | 'teacher' | 'dean' | 'admin';

export type ModuleId =
  | 'dashboard'
  | 'profile'
  | 'schedule'
  | 'attendance'
  | 'grades'
  | 'elearning'
  | 'library'
  | 'analytics'
  | 'requests'
  | 'campus'
  | 'notifications'
  | 'security';

export interface UserProfile {
  id: string;
  fullName: string;
  role: UserRole;
  email: string;
  phone: string;
  faculty: string;
  department: string;
  group?: string;
  studentId?: string;
  yearOfStudy?: number;
  title: string;
  avatar: string;
  address: string;
  enrollmentYear: number;
  status: 'active' | 'academic_leave';
}

export interface AuthAccount {
  id: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  fullName: string;
  phone: string;
  faculty: string;
  department: string;
  group?: string;
  studentId?: string;
  createdAt: string;
}

export interface FacultyStat {
  id: string;
  code: string;
  name: Record<Language, string>;
  students: number;
  teachers: number;
  groups: number;
  attendanceRate: number;
  avgGpa: number;
}

export interface Subject {
  id: string;
  code: string;
  name: Record<Language, string>;
  credits: number;
  teacherName: string;
  facultyCode: string;
  semester: number;
  type: 'core' | 'elective';
  hoursTotal: number;
}

export type DayOfWeek = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';
export type LessonType = 'lecture' | 'practice' | 'lab';

export interface ScheduleItem {
  id: string;
  day: DayOfWeek;
  pair: number; // 1..5
  startTime: string;
  endTime: string;
  subjectId: string;
  subjectName: string;
  teacherName: string;
  room: string;
  building: string;
  group: string;
  lessonType: LessonType;
  changed?: boolean;
  changeNote?: string;
}

export type AttendanceStatus = 'present' | 'late' | 'absent';

export interface AttendanceRecord {
  id: string;
  sessionId: string;
  studentId: string;
  studentName: string;
  group: string;
  subjectName: string;
  room: string;
  date: string;
  time: string;
  status: AttendanceStatus;
  method: 'qr' | 'manual';
  tokenUsed?: string;
}

export interface QrSession {
  id: string;
  subjectId: string;
  subjectName: string;
  group: string;
  room: string;
  teacherName: string;
  token: string;
  createdAt: number;
  expiresAt: number;
  durationSec: number;
  active: boolean;
}

export interface GradeRecord {
  id: string;
  studentId: string;
  studentName: string;
  group: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  credits: number;
  midterm1: number; // max 25
  midterm2: number; // max 25
  finalExam: number; // max 50
  updatedAt: string;
  updatedBy: string;
}

export interface LearningMaterial {
  id: string;
  subjectId: string;
  subjectName: string;
  title: string;
  format: 'PDF' | 'PPTX' | 'DOCX';
  sizeMb: string;
  uploadedAt: string;
  teacherName: string;
  summary: string;
  pages: number;
}

export type AssignmentStatus = 'pending' | 'submitted' | 'graded';

export interface Assignment {
  id: string;
  subjectId: string;
  subjectName: string;
  title: string;
  description: string;
  dueDate: string;
  maxPoints: number;
  status: AssignmentStatus;
  submissionNote?: string;
  submittedAt?: string;
  score?: number;
  feedback?: string;
}

export interface QuizQuestion {
  id: string;
  subjectId: string;
  question: string;
  options: string[];
  correctIndex: number;
}

export interface QuizAttempt {
  id: string;
  subjectId: string;
  subjectName: string;
  score: number;
  total: number;
  date: string;
}

export interface LibraryBook {
  id: string;
  title: string;
  author: string;
  year: number;
  category: 'programming' | 'database' | 'security' | 'ai' | 'mathematics' | 'management';
  pages: number;
  language: string;
  isbn: string;
  description: string;
  chapters: string[];
  coverTone: 'indigo' | 'navy' | 'slate' | 'emerald' | 'amber' | 'violet';
  rating: number;
  downloads: number;
}

export type RequestCategory = 'certificate' | 'scholarship' | 'schedule' | 'technical' | 'academic_leave';
export type RequestStatus = 'submitted' | 'in_review' | 'approved' | 'rejected';

export interface UniversityRequest {
  id: string;
  code: string;
  studentId: string;
  studentName: string;
  group: string;
  category: RequestCategory;
  subject: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  status: RequestStatus;
  reply?: string;
  handledBy?: string;
}

export interface CampusBuilding {
  id: string;
  code: string;
  name: Record<Language, string>;
  floors: number;
  description: Record<Language, string>;
  services: string[];
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CampusRoom {
  id: string;
  buildingCode: string;
  number: string;
  floor: number;
  type: 'lecture' | 'lab' | 'library' | 'office' | 'hall';
  capacity: number;
  equipment: string;
  currentClass?: string;
}

export type NotificationType = 'announcement' | 'schedule' | 'exam' | 'grade' | 'request' | 'security';

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  author: string;
  createdAt: string;
  read: boolean;
  pinned?: boolean;
  audience: 'all' | 'students' | 'teachers' | 'staff';
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  module: ModuleId;
  details: string;
  ip: string;
  severity: 'info' | 'warning' | 'critical';
}

export interface PermissionRow {
  module: ModuleId;
  student: string;
  teacher: string;
  dean: string;
  admin: string;
}
