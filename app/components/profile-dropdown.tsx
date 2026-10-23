"use client";

import { useState, useEffect, useRef } from "react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  User as UserIcon,
  LogOut,
  Moon,
  Sun,
  LayoutDashboard,
  LogIn,
  Loader2,
} from "lucide-react";
import { clearNotificationsCache } from "@/lib/notifications-store";
import { logoutAction } from "@/app/actions/auth-actions";
import { LoginModal } from "./login-modal";
import { toast } from "react-hot-toast";

interface SessionUser {
  email: string;
  role: "admin" | "user";
}

export function ProfileDropdown({ initialUser = null }: { initialUser?: SessionUser | null }) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(initialUser);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // The layout supplies the session on every render, so there is no loading state or extra request
  useEffect(() => {
    setUser(initialUser);
  }, [initialUser?.email, initialUser?.role]);

  // Handle clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setLoading(true);
    setIsOpen(false);
    await logoutAction();
    clearNotificationsCache();
    setUser(null);
    setLoading(false);
    toast.success("Successfully logged out!");
    router.refresh();
  };

  const handleLoginSuccess = (newUser: { email: string; role: "admin" | "user" }) => {
    setUser(newUser);
    router.refresh();
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Dropdown Toggle Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 p-1.5 rounded-full bg-card/60 hover:bg-card border border-border/60 text-muted-foreground hover:text-foreground transition-all shadow-sm flex-shrink-0 cursor-pointer select-none"
      >
        {loading ? (
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
        ) : user ? (
          <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-primary to-violet-500 flex items-center justify-center text-white text-xs font-bold uppercase shadow-sm">
            {user.email.charAt(0)}
          </div>
        ) : (
          <div className="w-7 h-7 rounded-full bg-slate-100 dark:bg-zinc-900 border border-border/40 flex items-center justify-center text-slate-600 dark:text-zinc-400">
            <UserIcon className="w-4 h-4" />
          </div>
        )}
      </button>

      {/* Dropdown menu: same structure as the notifications dropdown (header, divided rows, footer) */}
      {isOpen && (
        <div className="absolute right-0 top-full mt-2.5 w-72 rounded-2xl bg-card border border-border/70 shadow-xl overflow-hidden z-50 animate-in fade-in slide-in-from-top-3 duration-200 flex flex-col">
          {/* Header */}
          <div className="px-4 py-3.5 border-b border-border/50 flex items-center gap-3">
            {user ? (
              <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-primary to-violet-500 flex items-center justify-center text-white text-sm font-bold uppercase shadow-sm flex-shrink-0">
                {user.email.charAt(0)}
              </div>
            ) : (
              <div className="w-10 h-10 rounded-full bg-muted/50 border border-border/60 flex items-center justify-center text-muted-foreground flex-shrink-0">
                <UserIcon className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-foreground truncate">
                {user ? user.email : "Guest visitor"}
              </p>
              <p className="text-xs text-muted-foreground truncate mt-0.5">
                {user ? (user.role === "admin" ? "Admin account" : "Signed in") : "Sign in to customize your lists"}
              </p>
            </div>
          </div>

          {/* Rows */}
          <div className="divide-y divide-border/40">
            <button
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="flex items-center gap-3 w-full px-4 py-3 text-left hover:bg-background/70 transition-colors cursor-pointer"
            >
              <span className="w-8 flex items-center justify-center text-muted-foreground flex-shrink-0">
                {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold text-foreground">Appearance</span>
                <span className="block text-xs text-muted-foreground">
                  Switch to {theme === "dark" ? "light" : "dark"} mode
                </span>
              </span>
            </button>

            {user?.role === "admin" && (
              <Link
                href="/admin"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-3 w-full px-4 py-3 text-left hover:bg-background/70 transition-colors"
              >
                <span className="w-8 flex items-center justify-center text-muted-foreground flex-shrink-0">
                  <LayoutDashboard className="w-4 h-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold text-foreground">Admin Dashboard</span>
                  <span className="block text-xs text-muted-foreground">Manage users and the library</span>
                </span>
              </Link>
            )}
          </div>

          {/* Footer */}
          {user ? (
            <button
              onClick={handleLogout}
              className="flex items-center justify-center gap-2 px-4 py-2.5 border-t border-border/50 text-xs font-semibold text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          ) : (
            <button
              onClick={() => {
                setIsOpen(false);
                setIsLoginOpen(true);
              }}
              className="flex items-center justify-center gap-2 px-4 py-2.5 border-t border-border/50 text-xs font-semibold text-muted-foreground hover:text-primary-foreground hover:bg-primary transition-colors cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      )}

      {/* Login Modal */}
      <LoginModal
        isOpen={isLoginOpen}
        onClose={() => setIsLoginOpen(false)}
        onSuccess={handleLoginSuccess}
      />
    </div>
  );
}
