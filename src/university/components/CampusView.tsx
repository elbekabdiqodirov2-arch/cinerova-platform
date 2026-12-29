import React, { useMemo, useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import { useUniversity } from '../context/UniversityContext';
import { CAMPUS_BUILDINGS, CAMPUS_HERO_IMAGE, CAMPUS_ROOMS } from '../seedData';

export const CampusView: React.FC = () => {
  const { language, theme } = useUniversity();
  const [selectedCode, setSelectedCode] = useState<string>('A');
  const [roomQuery, setRoomQuery] = useState('');

  const selectedBuilding = useMemo(
    () => CAMPUS_BUILDINGS.find((b) => b.code === selectedCode) || CAMPUS_BUILDINGS[0],
    [selectedCode]
  );

  const filteredRooms = useMemo(() => {
    const q = roomQuery.trim().toLowerCase();
    return CAMPUS_ROOMS.filter((r) => {
      if (q) {
        return (
          r.number.toLowerCase().includes(q) ||
          r.equipment.toLowerCase().includes(q) ||
          (r.currentClass || '').toLowerCase().includes(q)
        );
      }
      return r.buildingCode === selectedCode;
    });
  }, [roomQuery, selectedCode]);

  const mapBg = theme === 'dark' ? '#0B101D' : '#EEF2F8';
  const roadColor = theme === 'dark' ? '#1E293B' : '#CBD5E1';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Interactive Campus SVG Map */}
        <div className="xl:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] p-5 lg:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-semibold text-[16px] text-slate-900 dark:text-white">
                Universitet binolari xaritasi
              </h2>
              <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
                Xonalar va xizmatlarni ko‘rish uchun bino ustiga bosing.
              </p>
            </div>
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#141C2E]">
              {CAMPUS_BUILDINGS.map((b) => (
                <button
                  key={b.code}
                  onClick={() => {
                    setSelectedCode(b.code);
                    setRoomQuery('');
                  }}
                  className={`px-2.5 py-1 text-[12px] font-mono font-semibold rounded-md transition-colors ${
                    selectedCode === b.code
                      ? 'bg-[#5B4DF5] text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {b.code}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
            <svg viewBox="0 0 600 370" className="w-full h-auto block" role="img" aria-label="Campus Map">
              <rect width="600" height="370" fill={mapBg} />
              {/* Walkways */}
              <path d="M0 195 H600 M285 0 V370" stroke={roadColor} strokeWidth="14" strokeLinecap="round" />
              <circle cx="285" cy="195" r="24" fill={theme === 'dark' ? '#131C31' : '#DCE4F0'} stroke={roadColor} strokeWidth="3" />

              {CAMPUS_BUILDINGS.map((b) => {
                const active = b.code === selectedCode;
                return (
                  <g
                    key={b.id}
                    onClick={() => {
                      setSelectedCode(b.code);
                      setRoomQuery('');
                    }}
                    className="cursor-pointer"
                  >
                    <rect
                      x={b.x}
                      y={b.y}
                      width={b.w}
                      height={b.h}
                      rx={12}
                      fill={
                        active
                          ? '#5B4DF5'
                          : theme === 'dark'
                          ? '#141D31'
                          : '#FFFFFF'
                      }
                      stroke={active ? '#A59BFF' : theme === 'dark' ? '#29354D' : '#CBD5E1'}
                      strokeWidth={active ? 2 : 1.5}
                    />
                    <text
                      x={b.x + 18}
                      y={b.y + 34}
                      fill={active ? '#FFFFFF' : theme === 'dark' ? '#F1F5F9' : '#0F172A'}
                      fontFamily="Manrope, sans-serif"
                      fontWeight="700"
                      fontSize="20"
                    >
                      {b.code}
                    </text>
                    <text
                      x={b.x + 18}
                      y={b.y + 58}
                      fill={active ? 'rgba(255,255,255,0.92)' : theme === 'dark' ? '#CBD5E1' : '#334155'}
                      fontFamily="DM Sans, sans-serif"
                      fontSize="12.5"
                      fontWeight="600"
                    >
                      {b.name[language].slice(0, 26)}
                    </text>
                    <text
                      x={b.x + 18}
                      y={b.y + 78}
                      fill={active ? 'rgba(255,255,255,0.75)' : theme === 'dark' ? '#94A3B8' : '#64748B'}
                      fontFamily="JetBrains Mono, monospace"
                      fontSize="11"
                    >
                      {b.floors} qavat · {CAMPUS_ROOMS.filter((r) => r.buildingCode === b.code).length} xona
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Selected Building Details */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] overflow-hidden flex flex-col">
          <div className="relative h-36 bg-slate-900">
            <img
              src={CAMPUS_HERO_IMAGE}
              alt={selectedBuilding.name[language]}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-70"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0E1422] via-[#0E1422]/30 to-transparent" />
            <div className="absolute bottom-3 left-5 right-5 text-white">
              <div className="font-mono text-[11.5px] text-indigo-200">
                Bino {selectedBuilding.code} · {selectedBuilding.floors} qavat
              </div>
              <h3 className="font-display font-bold text-[17px] leading-snug">
                {selectedBuilding.name[language]}
              </h3>
            </div>
          </div>
          <div className="p-5 flex-1 space-y-4">
            <p className="text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
              {selectedBuilding.description[language]}
            </p>
            <div>
              <h4 className="text-[12px] font-semibold text-slate-900 dark:text-white mb-2">
                Asosiy xizmatlar
              </h4>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800/80 text-[13px] text-slate-600 dark:text-slate-300">
                {selectedBuilding.services.map((srv) => (
                  <li key={srv} className="py-2 flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-[#5B4DF5] dark:text-[#A59BFF] shrink-0" />
                    <span>{srv}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Room Finder Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1422] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="font-display font-semibold text-[15px] text-slate-900 dark:text-white">
            Auditoriya qidiruvi {roomQuery ? '' : `— Bino ${selectedCode}`}
          </h3>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={roomQuery}
              onChange={(e) => setRoomQuery(e.target.value)}
              placeholder="Xona raqami yoki jihoz..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] text-[13px]"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[12px] font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-5">Xona</th>
                <th className="py-3 px-5">Qavat</th>
                <th className="py-3 px-5 text-right">Sig‘im</th>
                <th className="py-3 px-5">Jihozlar</th>
                <th className="py-3 px-5">Joriy bandlik</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-[13.5px]">
              {filteredRooms.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-5 font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                    {r.number}
                  </td>
                  <td className="py-3 px-5 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {r.floor}-qavat
                  </td>
                  <td className="py-3 px-5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {r.capacity} o‘rin
                  </td>
                  <td className="py-3 px-5 text-slate-700 dark:text-slate-300">{r.equipment}</td>
                  <td className="py-3 px-5 text-slate-600 dark:text-slate-300">{r.currentClass || 'Bo‘sh'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
