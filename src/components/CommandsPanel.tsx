import { useEffect, useMemo, useState } from "react";
import { Search, Shield, Terminal } from "lucide-react";
import {
  PUBLIC_BOT_COMMANDS,
  type CommandCategory,
  type PublicBotCommand,
} from "../data/commandsRegistry";

const CATEGORIES: Array<"Barchasi" | CommandCategory> = [
  "Barchasi",
  "Asosiy",
  "Maxfiy",
  "Boşqaruv",
  "Yordam",
];

export function CommandsPanel() {
  const [commands, setCommands] = useState<PublicBotCommand[]>(PUBLIC_BOT_COMMANDS);
  const [category, setCategory] = useState<"Barchasi" | CommandCategory>("Barchasi");
  const [query, setQuery] = useState("");

  useEffect(() => {
    let alive = true;
    fetch("/api/kino/commands")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (alive && Array.isArray(data?.commands) && data.commands.length > 0) {
          setCommands(data.commands as PublicBotCommand[]);
        }
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return commands.filter((item) => {
      if (category !== "Barchasi" && item.category !== category) return false;
      if (!q) return true;
      return (
        item.command.toLowerCase().includes(q) ||
        item.purpose.toLowerCase().includes(q) ||
        item.access.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [commands, category, query]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
            <Terminal className="h-5 w-5 text-[#1D4ED8] dark:text-blue-400 shrink-0" />
            <h2 className="text-lg font-bold tracking-tight">Buyruqlar jadvali</h2>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Botdagi barcha oçiq va maxsus buyruqlar (shu jumladan <code className="font-mono text-xs px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800">/maxfiy</code>) hamda ularning vazifalari.
          </p>
        </div>
        <div className="relative w-full sm:w-64 shrink-0">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buyruq qidiriş..."
            className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`h-9 px-3.5 rounded-lg text-xs font-semibold transition-colors border ${
                active
                  ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                  : "bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60">
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Buyruq
                </th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Kategoriya
                </th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Vazifasi
                </th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Ruxsat darajasi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.map((item) => (
                <tr
                  key={item.command}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="px-4 py-3 whitespace-nowrap">
                    <code className="font-mono text-sm font-semibold text-[#1D4ED8] dark:text-blue-400">
                      {item.command}
                    </code>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      {item.category}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-700 dark:text-slate-300 min-w-[240px]">
                    {item.purpose}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                      <Shield className="h-3.5 w-3.5 shrink-0" />
                      {item.access}
                    </span>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400"
                  >
                    Qidiruv böyiça buyruq topilmadi.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
