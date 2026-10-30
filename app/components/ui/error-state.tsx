"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Home, Loader2 } from "lucide-react";

export interface ErrorAction {
  label: string;
  loadingLabel: string;
  icon: ReactNode;
  onClick: () => void;
}

interface ErrorStateProps {
  code: string;
  title: string;
  description: string;
  /** Short support reference shown under the buttons (e.g. an error digest) */
  reference?: string;
  primary: ErrorAction;
  /** Defaults to a "Go Home" action */
  secondary?: ErrorAction | null;
}

const BASE_BUTTON =
  "inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl text-xs sm:text-sm font-semibold transition-all cursor-pointer select-none disabled:cursor-not-allowed w-full sm:w-auto";

const HOME_ACTION: ErrorAction = {
  label: "Go Home",
  loadingLabel: "Heading home...",
  icon: <Home className="w-4 h-4" />,
  onClick: () => window.location.assign("/"),
};

export function ErrorState({ code, title, description, reference, primary, secondary }: ErrorStateProps) {
  const [pending, setPending] = useState<"primary" | "secondary" | null>(null);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
    };
  }, []);

  const run = (which: "primary" | "secondary", action: ErrorAction) => {
    if (pending) return;
    setPending(which);
    // Safety net: if the action doesn't leave the page (e.g. nothing to go back to), re-enable the buttons
    resetTimer.current = setTimeout(() => setPending(null), 6000);
    action.onClick();
  };

  const second = secondary === undefined ? HOME_ACTION : secondary;

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-10 animate-in fade-in zoom-in-95 duration-300">
      {/* Brand glow across the top of the page: sized to the viewport on phones, a fixed phone-sized glow on larger screens */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 md:hidden"
        style={{
          background: "radial-gradient(ellipse 80% 60% at 50% 0%, hsl(var(--primary) / 0.28), transparent 70%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 hidden md:block"
        style={{
          background: "radial-gradient(ellipse 100% 480px at 50% 0%, hsl(var(--primary) / 0.15), transparent 70%)",
        }}
      />
      <div className="w-full max-w-lg text-center">
        <div className="flex flex-col items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="BingePulse" className="dark:hidden w-14 h-14 object-contain" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo_white.svg" alt="BingePulse" className="hidden dark:block w-14 h-14 object-contain" />

          <span className="mt-5 font-heading font-black text-6xl sm:text-7xl leading-none tracking-tight bg-gradient-to-b from-primary to-primary/30 bg-clip-text text-transparent">
            {code}
          </span>

          <h1 className="font-heading font-extrabold text-xl sm:text-2xl text-foreground mt-4 mb-2">{title}</h1>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-sm leading-relaxed font-medium">
            {description}
          </p>

          <div className="mt-8 flex w-full flex-col-reverse sm:flex-row items-center justify-center gap-3">
            {second && (
              <button
                onClick={() => run("secondary", second)}
                disabled={pending !== null}
                className={`${BASE_BUTTON} bg-secondary hover:bg-card-hover border border-border/60 text-foreground disabled:opacity-60`}
              >
                {pending === "secondary" ? <Loader2 className="w-4 h-4 animate-spin" /> : second.icon}
                {pending === "secondary" ? second.loadingLabel : second.label}
              </button>
            )}
            <button
              onClick={() => run("primary", primary)}
              disabled={pending !== null}
              className={`${BASE_BUTTON} bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg hover:shadow-glow enabled:hover:-translate-y-0.5 disabled:opacity-70`}
            >
              {pending === "primary" ? <Loader2 className="w-4 h-4 animate-spin" /> : primary.icon}
              {pending === "primary" ? primary.loadingLabel : primary.label}
            </button>
          </div>

          {reference && (
            <p className="mt-6 text-[10px] font-mono text-muted-foreground/70 break-all">Ref: {reference}</p>
          )}
        </div>
      </div>
    </div>
  );
}
