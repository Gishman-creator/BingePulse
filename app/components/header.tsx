"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { underlyingPath } from "@/app/components/title-panel/underlying-page";
import {
  Flame,
  Tv,
  CheckCircle2,
  Radar,
  LayoutDashboard,
  Menu,
  X,
} from "lucide-react";
import { ProfileDropdown } from "./profile-dropdown";
import { NotificationCenter } from "./notification-center";

interface HeaderProps {
  initialUser?: { email: string; role: "admin" | "user" } | null;
  counts?: {
    upNext: number;
    trackedSeries: number;
    completed: number;
    radar: number;
  };
}

export function Header({ counts, initialUser = null }: HeaderProps) {
  const realPathname = usePathname();
  // While a title is open, highlight the page it was opened from (the last page seen, or ?from= after a reload)
  const [reloadedFrom, setReloadedFrom] = useState<string | null>(null);
  const lastPageRef = useRef<string | null>(null);
  if (!realPathname.startsWith("/media/")) lastPageRef.current = realPathname;
  useEffect(() => {
    setReloadedFrom(underlyingPath(new URLSearchParams(window.location.search).get("from")));
  }, [realPathname]);
  const pathname = realPathname.startsWith("/media/") ? lastPageRef.current ?? reloadedFrom ?? "/" : realPathname;
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const mobileButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function handleClickOutside(event: Event) {
      if (
        isMobileMenuOpen &&
        mobileMenuRef.current &&
        !mobileMenuRef.current.contains(event.target as Node) &&
        mobileButtonRef.current &&
        !mobileButtonRef.current.contains(event.target as Node)
      ) {
        setIsMobileMenuOpen(false);
      }
    }
    document.addEventListener("pointerdown", handleClickOutside);
    return () => document.removeEventListener("pointerdown", handleClickOutside);
  }, [isMobileMenuOpen]);

  const navLinks = [
    {
      href: "/up-next",
      label: "Up Next",
      icon: Flame,
      count: counts?.upNext,
      color: "text-amber-500",
    },
    {
      href: "/tracked-series",
      label: "Tracked Series",
      icon: Tv,
      count: counts?.trackedSeries,
      color: "text-indigo-400",
    },
    {
      href: "/completed",
      label: "Completed",
      icon: CheckCircle2,
      count: counts?.completed,
      color: "text-emerald-400",
    },
    {
      href: "/radar",
      label: "Radar",
      icon: Radar,
      count: counts?.radar,
      color: "text-purple-400",
    },
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/40 bg-background/80 backdrop-blur-xl transition-all">
      <div className="site-header-inner max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Logo & Brand Monogram */}
        <Link href="/" className="flex items-center gap-3 group flex-shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.svg"
            alt="BingePulse Logo"
            className="dark:hidden w-8 h-8 sm:w-9 sm:h-9 object-contain group-hover:scale-105 transition-transform flex-shrink-0"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo_white.svg"
            alt="BingePulse Logo"
            className="hidden dark:block w-8 h-8 sm:w-9 sm:h-9 object-contain group-hover:scale-105 transition-transform flex-shrink-0"
          />
          <div className="flex flex-col">
            <span className="font-heading font-extrabold text-lg tracking-tight flex items-center group-hover:text-primary transition-colors">
              Binge<span className="text-primary">Pulse</span>
            </span>
            <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest -mt-1 hidden sm:block">
              Watchlist Tracker
            </span>
          </div>
        </Link>

        {/* Navigation Links */}
        <nav className="hidden lg:flex items-center gap-1 bg-muted/20 p-1 rounded-2xl border border-border/40">
          <Link
            href="/"
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              pathname === "/"
                ? "bg-card text-foreground shadow-sm border border-border/40"
                : "text-muted-foreground hover:text-foreground hover:bg-card/40"
            }`}
          >
            <LayoutDashboard className="w-3.5 h-3.5" /> Hub
          </Link>
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? "bg-card text-foreground shadow-sm border border-border/40"
                    : "text-muted-foreground hover:text-foreground hover:bg-card/40"
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? link.color : ""}`} />
                {link.label}
                {link.count !== undefined && link.count > 0 && (
                  <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-primary/15 text-primary">
                    {link.count}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-1 lg:flex-none justify-end">
          {/* Notification Center */}
          <NotificationCenter />

          {/* Profile Dropdown (Includes Login/Logout and Theme Switcher) */}
          <ProfileDropdown initialUser={initialUser} />

          {/* Mobile Hamburger Menu Toggle */}
          <button
            ref={mobileButtonRef}
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="lg:hidden p-2 rounded-xl bg-card/60 hover:bg-card border border-border/60 text-muted-foreground hover:text-foreground transition-all shadow-sm flex-shrink-0 cursor-pointer"
            title="Toggle Menu"
          >
            {isMobileMenuOpen ? <X className="w-4.5 h-4.5" /> : <Menu className="w-4.5 h-4.5" />}
          </button>
        </div>
      </div>

      {/* Mobile Absolute Dropdown Navigation Menu */}
      {isMobileMenuOpen && (
        <div ref={mobileMenuRef} className="lg:hidden absolute top-16 left-0 right-0 border-b border-border/40 bg-background/95 backdrop-blur-xl transition-all shadow-lg z-50 p-4 animate-in slide-in-from-top duration-200">
          <nav className="flex flex-col gap-2 text-left">
            <Link
              href="/"
              onClick={() => setIsMobileMenuOpen(false)}
              className={`flex items-center gap-3 px-4 py-3.5 rounded-xl text-xs font-semibold transition-all border border-transparent ${
                pathname === "/" 
                  ? "bg-secondary text-primary font-bold border-border/40" 
                  : "text-foreground/60 hover:text-foreground hover:bg-secondary/40"
              }`}
            >
              <LayoutDashboard className={`w-4 h-4 transition-colors ${pathname === "/" ? "text-primary" : "text-foreground/60"}`} /> Hub
            </Link>
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center gap-3 px-4 py-3.5 rounded-xl text-xs font-semibold transition-all border border-transparent ${
                    isActive 
                      ? "bg-secondary text-primary font-bold border-border/40" 
                      : "text-foreground/60 hover:text-foreground hover:bg-secondary/40"
                  }`}
                >
                  <Icon className={`w-4 h-4 transition-colors ${isActive ? link.color : "text-foreground/60"}`} />
                  <span>{link.label}</span>
                  {link.count !== undefined && link.count > 0 && (
                    <span className="ml-auto px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-primary/15 text-primary">
                      {link.count}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
