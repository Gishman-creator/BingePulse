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

interface AdminDashboardClientProps {
  initialUsers: User[];
}

export function AdminDashboardClient({ initialUsers }: AdminDashboardClientProps) {
  const [users, setUsers] = useState<User[]>(initialUsers);
  const [emailInput, setEmailInput] = useState("");
  const [roleInput, setRoleInput] = useState<"admin" | "user">("user");
  const [passwordInput, setPasswordInput] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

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

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in duration-300">
      {/* Header and Back Link */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border/40 pb-6 text-left">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground mb-3 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Hub
          </Link>
          <h1 className="font-heading font-black text-3xl text-foreground flex items-center gap-3">
            <Shield className="w-8 h-8 text-primary" /> Admin Dashboard
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Whitelist users, assign roles, and manage access to BingePulse tracker operations.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Whitelist Form Panel */}
        <div className="md:col-span-1 bg-card/40 border border-border/40 backdrop-blur-md rounded-3xl p-6 h-fit space-y-4 text-left">
          <h2 className="font-heading font-extrabold text-base text-foreground flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-primary" /> Whitelist User
          </h2>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            Allow an email address to login. Logged-in users are permitted to edit lists.
          </p>

          <form onSubmit={handleAddUser} className="space-y-4 pt-2">
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="user@example.com"
                  className="w-full pl-10 pr-4 py-2 text-xs bg-muted/35 hover:bg-muted/50 focus:bg-card border border-border/60 focus:border-primary rounded-xl outline-none transition-all placeholder:text-muted-foreground/60"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Credentials Password (Optional)
              </label>
              <input
                type="text"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="password123"
                className="w-full px-4 py-2 text-xs bg-muted/35 hover:bg-muted/50 focus:bg-card border border-border/60 focus:border-primary rounded-xl outline-none transition-all placeholder:text-muted-foreground/60"
              />
              <span className="text-[9px] text-muted-foreground block">
                Fallback password if logging in via email instead of Google.
              </span>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Role Permission
              </label>
              <select
                value={roleInput}
                onChange={(e) => setRoleInput(e.target.value as any)}
                className="w-full px-3 py-2 text-xs bg-muted/35 hover:bg-muted/50 focus:bg-card border border-border/60 focus:border-primary rounded-xl outline-none transition-all text-foreground font-semibold"
              >
                <option value="user">User (Track list edits only)</option>
                <option value="admin">Admin (Manage whitelist users)</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={actionLoading}
              className="w-full py-2.5 rounded-xl bg-primary hover:bg-primary/95 text-primary-foreground font-semibold text-xs transition-all shadow-md shadow-primary/10 cursor-pointer flex items-center justify-center gap-1.5"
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
        <div className="md:col-span-2 bg-card/40 border border-border/40 backdrop-blur-md rounded-3xl p-6 space-y-4 text-left">
          <h2 className="font-heading font-extrabold text-base text-foreground">
            Currently Whitelisted Users ({users.length})
          </h2>

          <div className="border border-border/40 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-muted/40 border-b border-border/40 font-semibold text-muted-foreground">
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
                        <span className="flex items-center gap-1">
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
    </div>
  );
}
