import React, { useState } from 'react';
import { BookOpen, CheckCircle2, FileText, Send, X } from 'lucide-react';
import { useUniversity } from '../context/UniversityContext';
import { INITIAL_MATERIALS, QUIZ_QUESTIONS } from '../seedData';
import type { LearningMaterial } from '../types';

type Tab = 'materials' | 'assignments' | 'quiz';

export const ELearningView: React.FC = () => {
  const {
    assignments,
    submitAssignment,
    gradeAssignment,
    quizAttempts,
    recordQuizAttempt,
    role,
    t,
  } = useUniversity();

  const [tab, setTab] = useState<Tab>('materials');
  const [previewMat, setPreviewMat] = useState<LearningMaterial | null>(null);
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [gradeScoreById, setGradeScoreById] = useState<Record<string, number>>({});
  const [gradeFeedById, setGradeFeedById] = useState<Record<string, string>>({});

  // Quiz state
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [quizResult, setQuizResult] = useState<{ score: number; total: number } | null>(null);

  const canGrade = role === 'teacher' || role === 'dean' || role === 'admin';

  const handleSubmitQuiz = (e: React.FormEvent) => {
    e.preventDefault();
    let score = 0;
    QUIZ_QUESTIONS.forEach((q) => {
      if (answers[q.id] === q.correctIndex) score += 1;
    });
    setQuizResult({ score, total: QUIZ_QUESTIONS.length });
    recordQuizAttempt(score, QUIZ_QUESTIONS.length);
  };

  return (
    <div className="space-y-6">
      {/* Segmented tabs */}
      <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-white dark:bg-[#0E1422] border border-slate-200 dark:border-slate-800">
        {([
          { id: 'materials', label: 'Dars materiallari' },
          { id: 'assignments', label: 'Uy vazifalari' },
          { id: 'quiz', label: 'Onlayn test' },
        ] as { id: Tab; label: string }[]).map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`px-4 py-1.5 text-[13px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tab === item.id
                ? 'bg-[#5B4DF5] text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Materials */}
      {tab === 'materials' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {INITIAL_MATERIALS.map((mat) => (
            <div
              key={mat.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="text-[11.5px] font-mono text-slate-500 dark:text-slate-400">
                  {mat.format} · {mat.sizeMb} · {mat.pages} bet
                </div>
                <h3 className="mt-2 font-display font-semibold text-[15px] text-slate-900 dark:text-white leading-snug">
                  {mat.title}
                </h3>
                <p className="mt-1.5 text-[13px] text-slate-500 dark:text-slate-400 line-clamp-3">
                  {mat.summary}
                </p>
              </div>
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                <span className="text-[12px] text-slate-500 dark:text-slate-400 truncate">
                  {mat.teacherName}
                </span>
                <button
                  onClick={() => setPreviewMat(mat)}
                  className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#5B4DF5] dark:text-[#A59BFF] hover:underline whitespace-nowrap shrink-0"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Ko‘rish
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Assignments */}
      {tab === 'assignments' && (
        <div className="space-y-4">
          {assignments.map((asg) => {
            const statusText =
              asg.status === 'graded'
                ? 'Baholangan'
                : asg.status === 'submitted'
                ? 'Topshirilgan'
                : 'Kutilmoqda';
            const statusColor =
              asg.status === 'graded'
                ? 'text-emerald-700 dark:text-emerald-400'
                : asg.status === 'submitted'
                ? 'text-indigo-700 dark:text-indigo-400'
                : 'text-amber-700 dark:text-amber-400';

            return (
              <div
                key={asg.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 max-w-2xl">
                    <div className="text-[12px] text-slate-500 dark:text-slate-400">
                      {asg.subjectName} · Muddat: {asg.dueDate} · Maks. {asg.maxPoints} ball
                    </div>
                    <h3 className="font-display font-semibold text-[16px] text-slate-900 dark:text-white">
                      {asg.title}
                    </h3>
                    <p className="text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {asg.description}
                    </p>
                  </div>
                  <div className={`text-[13px] font-semibold whitespace-nowrap ${statusColor}`}>
                    {statusText}
                    {asg.score !== undefined ? ` · ${asg.score}/${asg.maxPoints}` : ''}
                  </div>
                </div>

                {asg.submissionNote && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 text-[13px] text-slate-600 dark:text-slate-300">
                    <span className="font-medium text-slate-900 dark:text-white">Javob:</span> {asg.submissionNote}
                    {asg.submittedAt && (
                      <span className="ml-2 font-mono text-[11.5px] text-slate-400">{asg.submittedAt}</span>
                    )}
                  </div>
                )}

                {asg.feedback && (
                  <div className="text-[13px] text-emerald-700 dark:text-emerald-400">
                    <span className="font-medium">O‘qituvchi izohi:</span> {asg.feedback}
                  </div>
                )}

                {/* Student submission control */}
                {role === 'student' && asg.status === 'pending' && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-2">
                    <input
                      type="text"
                      value={noteById[asg.id] || ''}
                      onChange={(e) => setNoteById((prev) => ({ ...prev, [asg.id]: e.target.value }))}
                      placeholder="GitHub havola yoki topshiriq izohini kiriting..."
                      className="flex-1 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13px]"
                    />
                    <button
                      onClick={() => {
                        const val = (noteById[asg.id] || '').trim();
                        if (!val) return;
                        submitAssignment(asg.id, val);
                        setNoteById((prev) => ({ ...prev, [asg.id]: '' }));
                      }}
                      className="h-10 px-4 inline-flex items-center justify-center gap-2 rounded-lg bg-[#5B4DF5] hover:bg-[#4E40E4] text-white text-[13px] font-medium whitespace-nowrap"
                    >
                      <Send className="h-4 w-4" />
                      Topshirish
                    </button>
                  </div>
                )}

                {/* Teacher grading control */}
                {canGrade && asg.status === 'submitted' && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-2">
                    <input
                      type="number"
                      min={0}
                      max={asg.maxPoints}
                      value={gradeScoreById[asg.id] ?? asg.maxPoints - 2}
                      onChange={(e) =>
                        setGradeScoreById((prev) => ({ ...prev, [asg.id]: Number(e.target.value) }))
                      }
                      className="w-24 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] font-mono text-[13px]"
                    />
                    <input
                      type="text"
                      value={gradeFeedById[asg.id] || ''}
                      onChange={(e) => setGradeFeedById((prev) => ({ ...prev, [asg.id]: e.target.value }))}
                      placeholder="O‘qituvchi izohi..."
                      className="flex-1 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13px]"
                    />
                    <button
                      onClick={() =>
                        gradeAssignment(
                          asg.id,
                          gradeScoreById[asg.id] ?? asg.maxPoints - 2,
                          (gradeFeedById[asg.id] || '').trim() || 'Qabul qilindi.'
                        )
                      }
                      className="h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium whitespace-nowrap"
                    >
                      Baholash
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Online Quiz */}
      {tab === 'quiz' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleSubmitQuiz}
            className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] p-6 space-y-6"
          >
            <div>
              <h3 className="font-display font-semibold text-[16px] text-slate-900 dark:text-white">
                Tezkor nazorat testi: Ma’lumotlar bazasi va Xavfsizlik
              </h3>
              <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1">
                5 ta savolga javob bering va darhol natijani ko‘ring.
              </p>
            </div>

            {QUIZ_QUESTIONS.map((q, idx) => (
              <div key={q.id} className="space-y-2.5 pt-4 border-t border-slate-100 dark:border-slate-800/80">
                <p className="text-[14px] font-medium text-slate-900 dark:text-white">
                  {idx + 1}. {q.question}
                </p>
                <div className="space-y-1.5">
                  {q.options.map((opt, optIdx) => {
                    const selected = answers[q.id] === optIdx;
                    const showCheck = quizResult !== null;
                    const isCorrect = optIdx === q.correctIndex;
                    return (
                      <label
                        key={opt}
                        className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg border text-[13px] cursor-pointer transition-colors ${
                          showCheck && isCorrect
                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                            : showCheck && selected && !isCorrect
                            ? 'border-red-400 bg-red-50 dark:bg-red-950/30 text-red-900 dark:text-red-200'
                            : selected
                            ? 'border-[#5B4DF5] bg-[#5B4DF5]/5 dark:bg-[#5B4DF5]/15 text-slate-900 dark:text-white'
                            : 'border-slate-200 dark:border-slate-700/80 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name={q.id}
                          checked={selected}
                          onChange={() => {
                            setAnswers((prev) => ({ ...prev, [q.id]: optIdx }));
                            setQuizResult(null);
                          }}
                          className="accent-[#5B4DF5]"
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-100 dark:border-slate-800/80">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-[#5B4DF5] hover:bg-[#4E40E4] text-white text-[13.5px] font-medium whitespace-nowrap"
              >
                Natijani tekshirish
              </button>
              {quizResult && (
                <div className="inline-flex items-center gap-2 text-[14px] font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  Natija: {quizResult.score} / {quizResult.total} ({Math.round((quizResult.score / quizResult.total) * 100)}%)
                </div>
              )}
            </div>
          </form>

          {/* Attempt history */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] p-5 h-fit">
            <h4 className="font-display font-semibold text-[15px] text-slate-900 dark:text-white mb-4">
              Oxirgi urinishlar
            </h4>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {quizAttempts.map((att) => (
                <li key={att.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-slate-900 dark:text-white truncate">
                      {att.subjectName}
                    </div>
                    <div className="font-mono text-[11px] tabular-nums text-slate-400 mt-0.5">{att.date}</div>
                  </div>
                  <div className="font-mono text-[14px] font-bold tabular-nums text-[#5B4DF5] dark:text-[#A59BFF] shrink-0">
                    {att.score}/{att.total}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Material Preview Modal */}
      {previewMat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-[12px] font-mono text-slate-500 dark:text-slate-400">
                  {previewMat.format} · {previewMat.pages} bet · {previewMat.sizeMb}
                </div>
                <h3 className="mt-1 font-display font-bold text-[17px] text-slate-900 dark:text-white">
                  {previewMat.title}
                </h3>
              </div>
              <button
                onClick={() => setPreviewMat(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label={t.common.close}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
              {previewMat.summary}
            </p>
            <div className="flex items-center gap-2 text-[12.5px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
              <FileText className="h-4 w-4" />
              <span>{previewMat.subjectName} · {previewMat.teacherName}</span>
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setPreviewMat(null)}
                className="px-4 py-2 rounded-lg bg-[#5B4DF5] hover:bg-[#4E40E4] text-white text-[13px] font-medium"
              >
                {t.common.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
