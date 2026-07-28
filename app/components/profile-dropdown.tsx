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
  ShieldCheck,
} from "lucide-react";
import { getCurrentUserAction, logoutAction } from "@/app/actions/auth-actions";
import { LoginModal } from "./login-modal";
import { toast } from "react-hot-toast";

interface SessionUser {
  email: string;
  role: "admin" | "user";
}

export function ProfileDropdown() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Fetch session user on mount
  useEffect(() => {
    async function loadUser() {
      try {
        const u = await getCurrentUserAction();
        setUser(u as any);
      } catch (err) {
        console.error("Failed to load session user:", err);
      } finally {
        setLoading(false);
      }
    }
    loadUser();
  }, []);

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

      {/* Dropdown Menu Container (Solid Solid bg-card, p-0 for edge-to-edge options) */}
      {isOpen && (
        <div className="absolute right-0 mt-2.5 w-56 rounded-2xl bg-card border border-border/60 shadow-xl overflow-hidden z-50 p-0 animate-in fade-in slide-in-from-top-2 duration-150 flex flex-col">
          {/* User Info Header */}
          {user ? (
            <div className="px-4 py-3 flex flex-col gap-0.5 text-left bg-muted/10">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-foreground truncate max-w-[170px]">
                  {user.email}
                </span>
                {user.role === "admin" && (
                  <ShieldCheck className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                )}
              </div>
              <span className="text-[10px] text-muted-foreground font-medium capitalize">
                {user.role} Account
              </span>
            </div>
          ) : (
            <div className="px-4 py-3 flex flex-col gap-0.5 text-left bg-muted/10">
              <span className="text-xs font-bold text-foreground">Guest Visitor</span>
              <span className="text-[9px] text-muted-foreground leading-normal">
                Sign in to customize lists
              </span>
            </div>
          )}

          <div className="h-px bg-border/40" />

          {/* Theme Switcher Toggle */}
          <button
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="flex items-center justify-between w-full px-4 py-2.5 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-card-hover/80 transition-colors cursor-pointer border-0 bg-transparent text-left"
          >
            <span className="flex items-center gap-2.5">
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              {theme === "dark" ? "Light Mode" : "Dark Mode"}
            </span>
          </button>

          {/* Admin Dashboard Option */}
          {user?.role === "admin" && (
            <Link
              href="/admin"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-2.5 w-full px-4 py-2.5 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-card-hover/80 transition-colors text-left"
            >
              <LayoutDashboard className="w-4 h-4 text-primary" />
              <span>Admin Dashboard</span>
            </Link>
          )}

          {/* Divider */}
          <div className="h-px bg-border/40" />

          {/* Login or Logout Option */}
          {user ? (
            <button
              onClick={handleLogout}
              className="flex items-center gap-2.5 w-full px-4 py-2.5 text-xs font-bold text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer border-0 bg-transparent text-left"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          ) : (
            <button
              onClick={() => {
                setIsOpen(false);
                setIsLoginOpen(true);
              }}
              className="flex items-center gap-2.5 w-full px-4 py-2.5 text-xs font-bold text-primary hover:text-primary-foreground hover:bg-primary transition-colors cursor-pointer border-0 bg-transparent text-left"
            >
              <LogIn className="w-4 h-4" />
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
