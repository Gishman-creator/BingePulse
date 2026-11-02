"use client";

import { useState } from "react";
import {
  Shield,
  UserPlus,
  Trash2,
  Loader2,
  Mail,
  UserCheck,
  ArrowLeft,
  Calendar,
  Copy,
  Check,
  ChevronDown,
  ClipboardList,
  Flame,
  Tv,
  CheckCircle2,
  Radar,
  Library,
  Users,
} from "lucide-react";
import {
  adminAddUserAction,
  adminDeleteUserAction,
  adminGetUsersAction,
} from "@/app/actions/auth-actions";
import { toast } from "react-hot-toast";
import Link from "next/link";

interface User {
  id: number;
  email: string;
  role: "admin" | "user";
  created_at: string;
}

type Accent = "amber" | "indigo" | "emerald" | "purple" | "primary";

export interface TitleCategory {
  key: string;
  label: string;
  /** Categories sharing a group are copied together under that heading (e.g. Up Next) */
  group?: string;
  accent: Accent;
  titles: string[];
}

interface AdminDashboardClientProps {
  initialUsers: User[];
  categories: TitleCategory[];
}

// Full class names so Tailwind can see them
const ACCENTS: Record<Accent, { icon: string; text: string }> = {
  amber: { icon: "bg-amber-500/10 text-amber-500 border-amber-500/20", text: "text-amber-500" },
  indigo: { icon: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20", text: "text-indigo-400" },
  emerald: { icon: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20", text: "text-emerald-400" },
  purple: { icon: "bg-purple-500/10 text-purple-400 border-purple-500/20", text: "text-purple-400" },
  primary: { icon: "bg-primary/10 text-primary border-primary/20", text: "text-primary" },
};

const CATEGORY_ICONS: Record<string, typeof Flame> = {
  watching: Flame,
  "up-next": Flame,
  tracked: Tv,
  completed: CheckCircle2,
  radar: Radar,
  all: Library,
};

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for non-secure contexts / denied clipboard permission
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(area);
      return ok;
    } catch {
      return false;
    }
  }
}

const panel = "bg-card/80 backdrop-blur-md border border-border/40 rounded-3xl shadow-md";
const fieldLabel = "text-[10px] font-bold uppercase tracking-wider text-muted-foreground";
const fieldInput =
  "w-full px-4 py-2.5 text-xs bg-muted/35 hover:bg-muted/50 focus:bg-card border border-border/60 focus:border-primary rounded-xl outline-none transition-all placeholder:text-muted-foreground/60";

export function AdminDashboardClient({ initialUsers, categories }: AdminDashboardClientProps) {
  const [users, setUsers] = useState<User[]>(initialUsers);
  const [emailInput, setEmailInput] = useState("");
  const [roleInput, setRoleInput] = useState<"admin" | "user">("user");
  const [passwordInput, setPasswordInput] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (key: string, label: string, text: string, count: number) => {
    if (count === 0) {
      toast.error(`No titles in ${label} to copy.`);
      return;
    }
    if (await copyText(text)) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((k) => (k === key ? null : k)), 1800);
      toast.success(`Copied ${count} ${count === 1 ? "title" : "titles"} from ${label}.`);
    } else {
      toast.error("Couldn't access the clipboard.");
    }
  };

  // Everything, grouped by heading. "All Titles" is left out so nothing is listed twice.
  const copyEverything = () => {
    const sections: { heading: string; titles: string[] }[] = [];
    for (const cat of categories) {
      if (cat.key === "all") continue;
      const heading = cat.group ? `${cat.group} - ${cat.label}` : cat.label;
      sections.push({ heading, titles: cat.titles });
    }
    const text = sections
      .map((s) => `${s.heading} (${s.titles.length})\n${s.titles.join("\n")}`)
      .join("\n\n");
    const count = sections.reduce((n, s) => n + s.titles.length, 0);
    handleCopy("everything", "all categories", text, count);
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput) {
      toast.error("Please provide an email address.");
      return;
    }

    setActionLoading(true);
    try {
      const res = await adminAddUserAction(emailInput, roleInput, passwordInput || "password123");
      if (res.success) {
        toast.success(res.message);
        setEmailInput("");
        setPasswordInput("");
        setRoleInput("user");
        // Reload list
        const list = await adminGetUsersAction();
        setUsers(list as User[]);
      } else {
        toast.error(res.message);
      }
    } catch (err) {
      toast.error("Failed to add user.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteUser = async (id: number, email: string) => {
    if (email === "yvanmigisha@gmail.com") {
      toast.error("Cannot delete primary admin account!");
      return;
    }

    if (!confirm(`Are you sure you want to remove ${email} from the whitelist?`)) {
      return;
    }

    setActionLoading(true);
    try {
      const res = await adminDeleteUserAction(id);
      if (res.success) {
        toast.success(res.message);
        // Reload list
        const list = await adminGetUsersAction();
        setUsers(list as User[]);
      } else {
        toast.error(res.message);
      }
    } catch (err) {
      toast.error("Failed to delete user.");
    } finally {
      setActionLoading(false);
    }
  };

  const allCategory = categories.find((c) => c.key === "all");
  const adminCount = users.filter((u) => u.role === "admin").length;

  return (
    <div className="space-y-10 animate-in fade-in duration-300">
      {/* Header: sits directly on the page like the category pages */}
      <header className="pb-6 border-b border-border/40 space-y-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Hub
        </Link>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-heading font-extrabold text-2xl sm:text-3xl leading-tight flex items-center gap-3">
              <Shield className="w-7 h-7 text-primary flex-shrink-0" /> Admin Dashboard
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1 line-clamp-2">
              Export your library titles and manage who can access BingePulse.
            </p>
          </div>
          <div className="flex-shrink-0 text-right">
            <span className="font-heading font-black text-3xl sm:text-4xl text-foreground block leading-none">
              {allCategory?.titles.length ?? 0}
            </span>
            <span className="text-[11px] sm:text-xs font-semibold mt-1.5 block text-primary">
              Titles in Library
            </span>
          </div>
        </div>
      </header>

      {/* Export titles */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-heading font-extrabold text-xl">Copy Titles</h2>
            <p className="text-xs text-muted-foreground mt-1 leading-4">
              Copy title names, one per line, from any category
            </p>
          </div>
          <button
            type="button"
            onClick={copyEverything}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary hover:bg-primary/95 text-primary-foreground font-semibold text-xs transition-all shadow-md shadow-primary/10 cursor-pointer flex-shrink-0"
          >
            {copiedKey === "everything" ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <ClipboardList className="w-3.5 h-3.5" />
            )}
            Copy All Categories
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
          {categories.map((cat) => {
            const Icon = CATEGORY_ICONS[cat.key] ?? Library;
            const theme = ACCENTS[cat.accent];
            const isOpen = openKey === cat.key;
            const copied = copiedKey === cat.key;
            const text = cat.titles.join("\n");

            return (
              <div key={cat.key} className={`${panel} p-5 space-y-4`}>
                <div className="flex items-center gap-4">
                  <div className={`p-3 rounded-xl border flex-shrink-0 ${theme.icon}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-heading font-semibold text-sm text-foreground/90 truncate">
                      {cat.label}
                    </h3>
                    <span className="text-xs text-muted-foreground block">
                      {cat.group ? `${cat.group} queue` : "Library category"}
                    </span>
                  </div>
                  <span className="font-heading font-black text-3xl text-foreground leading-none">
                    {cat.titles.length}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(cat.key, cat.label, text, cat.titles.length)}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      copied
                        ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                        : "bg-muted/20 border-border/60 text-foreground hover:bg-card"
                    }`}
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? "Copied" : "Copy Titles"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenKey(isOpen ? null : cat.key)}
                    aria-expanded={isOpen}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-border/60 bg-muted/20 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-card transition-all cursor-pointer"
                  >
                    {isOpen ? "Hide" : "View"}
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                </div>

                {isOpen && (
                  <ol className="max-h-64 overflow-y-auto custom-scrollbar rounded-2xl border border-border/40 bg-muted/10 divide-y divide-border/20 text-xs">
                    {cat.titles.length === 0 ? (
                      <li className="p-4 text-center text-muted-foreground">Nothing here yet.</li>
                    ) : (
                      cat.titles.map((title, i) => (
                        <li key={`${title}-${i}`} className="flex gap-3 px-3.5 py-2">
                          <span className={`w-6 text-right font-bold tabular-nums ${theme.text}`}>{i + 1}</span>
                          <span className="font-semibold text-foreground">{title}</span>
                        </li>
                      ))
                    )}
                  </ol>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Access management */}
      <section className="space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-heading font-extrabold text-xl flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" /> Access{" "}
              <span className="text-sm font-semibold text-muted-foreground">({users.length})</span>
            </h2>
            <p className="text-xs text-muted-foreground mt-1 leading-4">
              {adminCount} {adminCount === 1 ? "admin" : "admins"} · Logged-in users are permitted to edit lists
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Whitelist Form Panel */}
          <div className={`${panel} lg:col-span-1 p-6 space-y-4 text-left`}>
            <h3 className="font-heading font-extrabold text-base text-foreground flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-primary" /> Whitelist User
            </h3>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Allow an email address to login.
            </p>

            <form onSubmit={handleAddUser} className="space-y-4 pt-2">
              <div className="space-y-1.5">
                <label className={fieldLabel}>Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="user@example.com"
                    className={`${fieldInput} pl-10`}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className={fieldLabel}>Credentials Password (Optional)</label>
                <input
                  type="text"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="password123"
                  className={fieldInput}
                />
                <span className="text-[10px] text-muted-foreground block">
                  Fallback password if logging in via email instead of Google.
                </span>
              </div>

              <div className="space-y-1.5">
                <label className={fieldLabel}>Role Permission</label>
                <select
                  value={roleInput}
                  onChange={(e) => setRoleInput(e.target.value as "admin" | "user")}
                  className={`${fieldInput} font-semibold text-foreground`}
                >
                  <option value="user">User (Track list edits only)</option>
                  <option value="admin">Admin (Manage whitelist users)</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={actionLoading}
                className="w-full py-2.5 rounded-xl bg-primary hover:bg-primary/95 text-primary-foreground font-semibold text-xs transition-all shadow-md shadow-primary/10 cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {actionLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <UserCheck className="w-3.5 h-3.5" />
                )}
                Add to Whitelist
              </button>
            </form>
          </div>

          {/* User Whitelist List Panel */}
          <div className={`${panel} lg:col-span-2 p-6 space-y-4 text-left`}>
            <h3 className="font-heading font-extrabold text-base text-foreground">
              Currently Whitelisted Users ({users.length})
            </h3>

            <div className="border border-border/40 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto custom-scrollbar">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-muted/20 border-b border-border/40 font-semibold text-muted-foreground">
                      <th className="p-3.5">Email</th>
                      <th className="p-3.5">Role</th>
                      <th className="p-3.5">Added Date</th>
                      <th className="p-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/20">
                    {users.map((item) => (
                      <tr key={item.id} className="hover:bg-muted/10 transition-colors">
                        <td className="p-3.5 font-semibold text-foreground">{item.email}</td>
                        <td className="p-3.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase ${
                              item.role === "admin"
                                ? "bg-primary/15 text-primary border border-primary/20"
                                : "bg-indigo-500/15 text-indigo-400 border border-indigo-500/20"
                            }`}
                          >
                            {item.role}
                          </span>
                        </td>
                        <td className="p-3.5 text-muted-foreground font-medium">
                          <span className="flex items-center gap-1 whitespace-nowrap">
                            <Calendar className="w-3.5 h-3.5" />
                            {new Date(item.created_at).toLocaleDateString()}
                          </span>
                        </td>
                        <td className="p-3.5 text-right">
                          {item.email !== "yvanmigisha@gmail.com" ? (
                            <button
                              onClick={() => handleDeleteUser(item.id, item.email)}
                              disabled={actionLoading}
                              className="p-1.5 rounded-lg text-rose-400 hover:text-rose-500 hover:bg-rose-500/10 transition-all cursor-pointer inline-flex border-0 bg-transparent"
                              title="Remove User"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          ) : (
                            <span className="text-[10px] text-muted-foreground font-bold italic pr-2">
                              Owner
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
