import React, { useMemo, useState } from 'react';
import { Bookmark, BookOpen, Search, X } from 'lucide-react';
import { useUniversity } from '../context/UniversityContext';
import { LIBRARY_BOOKS } from '../seedData';
import type { LibraryBook } from '../types';

const CATEGORY_LABELS: Record<LibraryBook['category'] | 'all' | 'saved', string> = {
  all: 'Barchasi',
  saved: 'Saqlanganlar',
  programming: 'Dasturlash',
  database: 'Ma’lumotlar bazasi',
  security: 'Xavfsizlik',
  ai: 'Sun’iy intellekt',
  mathematics: 'Matematika',
  management: 'Boshqaruv',
};

const COVER_STYLES: Record<LibraryBook['coverTone'], string> = {
  indigo: 'from-indigo-950 to-slate-900',
  navy: 'from-slate-900 to-blue-950',
  slate: 'from-zinc-900 to-slate-800',
  emerald: 'from-emerald-950 to-slate-900',
  amber: 'from-amber-950 to-slate-900',
  violet: 'from-violet-950 to-slate-900',
};

export const LibraryView: React.FC = () => {
  const { bookmarks, toggleBookmark, t } = useUniversity();
  const [category, setCategory] = useState<LibraryBook['category'] | 'all' | 'saved'>('all');
  const [query, setQuery] = useState('');
  const [selectedBook, setSelectedBook] = useState<LibraryBook | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return LIBRARY_BOOKS.filter((book) => {
      if (category === 'saved' && !bookmarks.includes(book.id)) return false;
      if (category !== 'all' && category !== 'saved' && book.category !== category) return false;
      if (q && !book.title.toLowerCase().includes(q) && !book.author.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [bookmarks, category, query]);

  return (
    <div className="space-y-6">
      {/* Filter & Search bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-white dark:bg-[#0E1422] border border-slate-200 dark:border-slate-800">
          {(['all', 'saved', 'programming', 'database', 'security', 'ai', 'mathematics', 'management'] as const).map(
            (cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 text-[12px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  category === cat
                    ? 'bg-[#5B4DF5] text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {CATEGORY_LABELS[cat]}
                {cat === 'saved' ? ` (${bookmarks.length})` : ''}
              </button>
            )
          )}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Kitob yoki muallif qidirish..."
            className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] text-[13px]"
          />
        </div>
      </div>

      {/* Books Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] py-16 text-center text-[13.5px] text-slate-500 dark:text-slate-400">
          {t.common.emptyState}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((book) => {
            const saved = bookmarks.includes(book.id);
            return (
              <article
                key={book.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] overflow-hidden flex flex-col"
              >
                <div className={`p-5 bg-gradient-to-br ${COVER_STYLES[book.coverTone]} text-white min-h-[126px] flex flex-col justify-between`}>
                  <div className="flex items-center justify-between text-[11px] font-mono text-white/70">
                    <span>{CATEGORY_LABELS[book.category]}</span>
                    <span className="tabular-nums">{book.year}</span>
                  </div>
                  <h3 className="font-display font-bold text-[16px] leading-snug text-white mt-3">
                    {book.title}
                  </h3>
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="text-[12.5px] font-medium text-slate-700 dark:text-slate-300">
                      {book.author}
                    </div>
                    <p className="mt-2 text-[13px] text-slate-500 dark:text-slate-400 line-clamp-2">
                      {book.description}
                    </p>
                    <div className="mt-3 text-[11.5px] font-mono tabular-nums text-slate-400">
                      {book.pages} bet · {book.language} · ★ {book.rating}
                    </div>
                  </div>
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                    <button
                      onClick={() => setSelectedBook(book)}
                      className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#5B4DF5] dark:text-[#A59BFF] hover:underline whitespace-nowrap"
                    >
                      <BookOpen className="h-4 w-4" />
                      Mundarijani ochish
                    </button>
                    <button
                      onClick={() => toggleBookmark(book.id)}
                      className={`p-2 rounded-lg transition-colors ${
                        saved
                          ? 'text-[#5B4DF5] bg-[#5B4DF5]/10'
                          : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                      aria-label={saved ? 'Saqlanganlardan olish' : 'Saqlash'}
                    >
                      <Bookmark className="h-4 w-4" fill={saved ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Book Reader / Outline Modal */}
      {selectedBook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-[12px] font-mono text-slate-500 dark:text-slate-400">
                  {selectedBook.author} · {selectedBook.year} · ISBN {selectedBook.isbn}
                </div>
                <h3 className="mt-1 font-display font-bold text-[18px] text-slate-900 dark:text-white">
                  {selectedBook.title}
                </h3>
              </div>
              <button
                onClick={() => setSelectedBook(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label={t.common.close}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
              {selectedBook.description}
            </p>
            <div>
              <h4 className="text-[12.5px] font-semibold text-slate-900 dark:text-white mb-2">Asosiy boblar</h4>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800/80 text-[13px] text-slate-600 dark:text-slate-300">
                {selectedBook.chapters.map((ch) => (
                  <li key={ch} className="py-2">{ch}</li>
                ))}
              </ul>
            </div>
            <div className="flex items-center justify-between pt-2">
              <button
                onClick={() => toggleBookmark(selectedBook.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-[13px] font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Bookmark
                  className="h-4 w-4"
                  fill={bookmarks.includes(selectedBook.id) ? 'currentColor' : 'none'}
                />
                {bookmarks.includes(selectedBook.id) ? 'Saqlangan' : 'Saqlab qo‘yish'}
              </button>
              <button
                onClick={() => setSelectedBook(null)}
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
