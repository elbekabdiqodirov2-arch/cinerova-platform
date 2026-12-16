import { useState, type FormEvent } from "react";
import { ArrowRightLeft, Lock, Plus, RefreshCw, Shield, Trash2 } from "lucide-react";
import type { AdminPermissions, TeamMember, TeamRole } from "../types/kino";

interface TeamPanelProps {
  members: TeamMember[];
  viewerRole: TeamRole;
  onAddMember: (input: {
    name: string;
    telegramUserId: number;
    username?: string;
    role: TeamRole;
    permissions: AdminPermissions;
  }) => Promise<void>;
  onUpdatePermissions: (
    memberId: string,
    permissions: AdminPermissions
  ) => Promise<void>;
  onRemoveMember: (memberId: string) => Promise<void>;
  onOpenCommandCenter?: (tab: "transfer_owner" | "replace_admin") => void;
}

const ROLE_LABELS: Record<TeamRole, string> = {
  founder: "OSNOVATEL (Founder)",
  owner: "EGASI (Owner)",
  admin: "ADMIN",
};

const PERMISSION_LABELS: Array<{
  key: keyof AdminPermissions;
  label: string;
  desc: string;
}> = [
  {
    key: "can_movies",
    label: "can_movies",
    desc: "Kino qo‘shish va tahrirlash",
  },
  {
    key: "can_import",
    label: "can_import",
    desc: "Kanal orqali kino import qilish",
  },
  {
    key: "can_broadcast",
    label: "can_broadcast",
    desc: "Ommaviy xabar yuborish",
  },
  {
    key: "can_ads",
    label: "can_ads",
    desc: "Reklamalarni boshqarish",
  },
];

export function TeamPanel({
  members,
  viewerRole,
  onAddMember,
  onUpdatePermissions,
  onRemoveMember,
  onOpenCommandCenter,
}: TeamPanelProps) {
  const [name, setName] = useState("");
  const [telegramId, setTelegramId] = useState("");
  const [username, setUsername] = useState("");
  const [role, setRole] = useState<TeamRole>("admin");
  const [perms, setPerms] = useState<AdminPermissions>({
    can_movies: true,
    can_import: true,
    can_broadcast: false,
    can_ads: false,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const adminCount = members.filter((m) => m.role === "admin").length;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const uid = Number(telegramId.trim());
    if (!name.trim() || !Number.isInteger(uid) || uid <= 0) {
      setError("Xodim ismi va to‘g‘ri Telegram ID raqamini kiriting.");
      return;
    }
    setBusy(true);
    try {
      await onAddMember({
        name: name.trim(),
        telegramUserId: uid,
        username: username.trim() || undefined,
        role,
        permissions: perms,
      });
      setName("");
      setTelegramId("");
      setUsername("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Xodim qo‘shishda xatolik."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRoleChange = async (member: TeamMember, nextRole: TeamRole) => {
    if (member.role === "founder" || member.role === nextRole) return;
    setError(null);
    try {
      await onAddMember({
        name: member.name,
        telegramUserId: member.telegramUserId,
        username: member.username,
        role: nextRole,
        permissions: member.permissions,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Rolni o‘zgartirishda xatolik."
      );
    }
  };

  return (
    <div className="space-y-6">
      <div
        className={`grid grid-cols-1 gap-4 ${
          viewerRole === "founder" ? "md:grid-cols-3" : "md:grid-cols-2"
        }`}
      >
        {viewerRole === "founder" && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
            <p className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-400">
              OSNOVATEL (Founder)
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Platformaning mutlaq va yashirin egasi. Barcha boshqaruv huquqlari va himoya direktivalariga ega.
            </p>
          </div>
        )}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex flex-col justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              EGASI (Owner)
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Platformani boshqaradi, Adminlar qo‘shadi va ularning ruxsatlarini belgilaydi.
            </p>
          </div>
          {onOpenCommandCenter && (
            <button
              type="button"
              onClick={() => onOpenCommandCenter("transfer_owner")}
              className="self-start inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#1D4ED8]"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              <span>Owner vakolatini o‘tkazish</span>
            </button>
          )}
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex flex-col justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              ADMIN ({adminCount} / 5 ta)
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Belgilangan vakolatlar doirasida ishlaydi. Eng ko‘pi bilan 5 ta Admin qo‘shish mumkin.
            </p>
          </div>
          {onOpenCommandCenter && (
            <button
              type="button"
              onClick={() => onOpenCommandCenter("replace_admin")}
              className="self-start inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#1D4ED8]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Admin almashtirish</span>
            </button>
          )}
        </div>
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
      >
        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
          Yangi Admin yoki Owner qo‘shish
        </h3>

        {error && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400">
            {error}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Ism
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Masalan: Azizbek"
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Telegram ID
            </label>
            <input
              type="text"
              value={telegramId}
              onChange={(e) => setTelegramId(e.target.value)}
              placeholder="642819201"
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              @username (ixtiyoriy)
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="@aziz_admin"
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Daraja (Rol)
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as TeamRole)}
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm"
            >
              <option value="admin">Admin (max 5 ta)</option>
              <option value="owner">Owner (Egasi)</option>
            </select>
          </div>
        </div>

        {role === "admin" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            {PERMISSION_LABELS.map((item) => (
              <label
                key={item.key}
                className="flex items-start gap-2.5 rounded-lg border border-slate-200 dark:border-slate-800 p-3 cursor-pointer text-xs"
              >
                <input
                  type="checkbox"
                  checked={perms[item.key]}
                  onChange={(e) =>
                    setPerms((prev) => ({
                      ...prev,
                      [item.key]: e.target.checked,
                    }))
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1D4ED8]"
                />
                <div>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 block">
                    {item.label}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {item.desc}
                  </span>
                </div>
              </label>
            ))}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy || (role === "admin" && adminCount >= 5)}
            className="inline-flex h-10 items-center gap-1.5 px-4 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-xs font-semibold text-white disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>
              {role === "admin" && adminCount >= 5
                ? "Admin limiti to‘lgan (5/5)"
                : "Jamoaga qo‘shish"}
            </span>
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Vakolatli boshqaruv jamoasi
          </h3>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {members.map((m) => (
            <div key={m.id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Shield className="h-4 w-4 text-[#1D4ED8] dark:text-blue-400 shrink-0" />
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {m.name}
                    </p>
                    <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {ROLE_LABELS[m.role]} · ID: {m.telegramUserId}
                      {m.username ? ` · ${m.username}` : ""}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Qo‘shgan: {m.addedBy || "Tizim"} · Sana:{" "}
                      {new Date(m.addedAt).toLocaleDateString("uz-UZ")}
                    </p>
                  </div>
                </div>

                {m.role === "founder" ? (
                  <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 dark:bg-blue-950/40 px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-400">
                    <Lock className="h-3 w-3" />
                    <span>Himoyalangan</span>
                  </span>
                ) : (
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Xodim rolini almashtirish"
                      value={m.role}
                      disabled={m.role === "owner" && adminCount >= 5}
                      onChange={(e) =>
                        void handleRoleChange(m, e.target.value as TeamRole)
                      }
                      className="h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 text-xs font-medium"
                    >
                      <option value="admin">Admin</option>
                      <option value="owner">Owner</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => void onRemoveMember(m.id)}
                      aria-label="Xodimni o‘chirish"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>

              {m.role === "admin" && (
                <div className="flex flex-wrap gap-2">
                  {PERMISSION_LABELS.map((item) => {
                    const enabled = m.permissions[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() =>
                          void onUpdatePermissions(m.id, {
                            ...m.permissions,
                            [item.key]: !enabled,
                          })
                        }
                        className={`px-3 py-1.5 rounded-md border text-xs font-medium transition-colors ${
                          enabled
                            ? "border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400"
                            : "border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        <span className="font-mono">{item.label}</span>:{" "}
                        {enabled ? "Ruxsat bor" : "Yo‘q"}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
