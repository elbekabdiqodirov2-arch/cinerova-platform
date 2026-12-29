import type { GradeRecord } from './types';

export function getGradeTotal(g: Pick<GradeRecord, 'midterm1' | 'midterm2' | 'finalExam'>): number {
  return Math.max(0, Math.min(100, Math.round(g.midterm1 + g.midterm2 + g.finalExam)));
}

export function getLetterGrade(score: number): { letter: string; gpa4: number; mark5: number; label: string } {
  if (score >= 90) return { letter: 'A', gpa4: 4.0, mark5: 5, label: 'A’lo' };
  if (score >= 80) return { letter: 'B', gpa4: 3.5, mark5: 4, label: 'Yaxshi' };
  if (score >= 70) return { letter: 'C', gpa4: 3.0, mark5: 4, label: 'Qoniqarli+' };
  if (score >= 60) return { letter: 'D', gpa4: 2.0, mark5: 3, label: 'Qoniqarli' };
  return { letter: 'F', gpa4: 0.0, mark5: 2, label: 'Qayta topshirish' };
}

export function calculateWeightedGpa(records: GradeRecord[], scale: 4 | 5 = 4): number {
  if (records.length === 0) return 0;
  let totalCredits = 0;
  let weighted = 0;
  for (const r of records) {
    const score = getGradeTotal(r);
    const info = getLetterGrade(score);
    const point = scale === 4 ? info.gpa4 : info.mark5;
    weighted += point * r.credits;
    totalCredits += r.credits;
  }
  return totalCredits > 0 ? Number((weighted / totalCredits).toFixed(2)) : 0;
}

export function generateSessionToken(length = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint32Array(length);
    crypto.getRandomValues(arr);
    for (let i = 0; i < length; i++) {
      result += chars[arr[i] % chars.length];
    }
  } else {
    for (let i = 0; i < length; i++) {
      result += chars[Math.floor(Math.random() * chars.length)];
    }
  }
  return result;
}

export function nowIsoShort(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function todayDateStr(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function exportCsvFile(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escape = (val: string | number) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csvLines = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))];
  const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function hashPassword(plain: string): Promise<string> {
  const input = `smart_university_salt_v2:${plain}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv_${(h >>> 0).toString(16)}`;
}
