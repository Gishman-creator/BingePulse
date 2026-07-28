"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { X, Loader2, Mail, Lock, ShieldAlert } from "lucide-react";
import { loginWithCredentialsAction, loginWithGoogleAction } from "@/app/actions/auth-actions";
import { toast } from "react-hot-toast";

declare global {
  interface Window {
    google: any;
  }
}

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: { email: string; role: "admin" | "user" }) => void;
}

export function LoginModal({ isOpen, onClose, onSuccess }: LoginModalProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showEmailLogin, setShowEmailLogin] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  // Prevent background scrolling when modal is open
  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    const originalTouchAction = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "none";

    return () => {
      document.body.style.overflow = originalOverflow;
      document.body.style.touchAction = originalTouchAction;
    };
  }, [isOpen]);

  // Load Google GIS Script dynamically
  useEffect(() => {
    if (!isOpen) return;

    const initGoogleGSI = () => {
      if (typeof window === "undefined" || !window.google) return;

      const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "1028775454659-4v98o7qgpl8k5f4p61n3f2k4m48j3l5l.apps.googleusercontent.com"; // Fallback client ID or local dev client ID

      try {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response: any) => {
            setIsLoading(true);
            const res = await loginWithGoogleAction(response.credential);
            setIsLoading(false);
            if (res.success && res.user) {
              toast.success("Signed in with Google!");
              onSuccess(res.user as any);
              onClose();
            } else {
              toast.error(res.message || "Unauthorized Google Account.");
            }
          },
        });

        const container = document.getElementById("google-signin-btn");
        if (container) {
          window.google.accounts.id.renderButton(container, {
            type: "standard",
            theme: "filled_blue",
            size: "large",
            text: "signin_with",
            shape: "pill",
            width: 280,
          });
        }
      } catch (err) {
        console.warn("Failed to initialize Google Sign-In:", err);
      }
    };

    const existingScript = document.getElementById("google-gsi-script");
    if (!existingScript) {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.id = "google-gsi-script";
      script.async = true;
      script.defer = true;
      script.onload = () => {
        // Wait a brief moment to ensure window.google is set
        setTimeout(initGoogleGSI, 200);
      };
      document.body.appendChild(script);
    } else {
      initGoogleGSI();
    }
  }, [isOpen, showEmailLogin, onClose, onSuccess]);

  if (!isOpen || !mounted) return null;

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error("Please fill in all fields.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await loginWithCredentialsAction(email, password);
      if (res.success && res.user) {
        toast.success("Welcome back!");
        onSuccess(res.user as any);
        onClose();
      } else {
        toast.error(res.message || "Invalid credentials.");
      }
    } catch (err) {
      toast.error("An error occurred during sign-in.");
    } finally {
      setIsLoading(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm h-[100dvh] w-full overscroll-none touch-none overflow-y-auto custom-scrollbar animate-in fade-in duration-200">
      <div className="relative w-full max-w-sm bg-card border border-border/80 rounded-3xl shadow-2xl p-6 sm:p-8 animate-in zoom-in-95 duration-200 my-auto">
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground transition-all cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Modal Header */}
        <div className="text-center space-y-2 mb-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.svg"
            alt="BingePulse Logo"
            className="dark:hidden w-11 h-11 object-contain mx-auto"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo_white.svg"
            alt="BingePulse Logo"
            className="hidden dark:block w-11 h-11 object-contain mx-auto"
          />
          <h2 className="font-heading font-black text-xl text-foreground">
            Sign In to Binge<span className="text-primary">Pulse</span>
          </h2>
          <p className="text-xs text-muted-foreground">
            Log in to manage your library, track titles, and sync air schedules
          </p>
        </div>

        {/* Syncing/Loading Overlay */}
        {isLoading && (
          <div className="absolute inset-0 bg-card/75 backdrop-blur-sm z-30 flex flex-col items-center justify-center gap-3 rounded-3xl">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
            <span className="text-xs font-semibold text-muted-foreground">Verifying login...</span>
          </div>
        )}

        <div className="space-y-4 flex flex-col items-center">
          {/* Google Sign In Button */}
          {!showEmailLogin && (
            <div className="w-full flex justify-center py-2">
              <div id="google-signin-btn" className="min-h-[40px] flex items-center justify-center"></div>
            </div>
          )}

          {/* Email Credentials Login Form */}
          {showEmailLogin ? (
            <form onSubmit={handleCredentialsSubmit} className="w-full space-y-3.5 text-left">
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@domain.com"
                    className="w-full pl-10 pr-4 py-2 text-xs bg-muted/30 hover:bg-muted/50 focus:bg-card border border-border/80 rounded-xl focus:border-primary outline-none transition-all placeholder:text-muted-foreground/60"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-2 text-xs bg-muted/30 hover:bg-muted/50 focus:bg-card border border-border/80 rounded-xl focus:border-primary outline-none transition-all placeholder:text-muted-foreground/60"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-primary hover:bg-primary/95 text-primary-foreground font-semibold text-xs transition-all shadow-md shadow-primary/10 cursor-pointer"
              >
                Sign In
              </button>

              <button
                type="button"
                onClick={() => setShowEmailLogin(false)}
                className="w-full text-center text-[10px] font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer mt-1"
              >
                Back to Google login
              </button>
            </form>
          ) : (
            <div className="w-full text-center">
              <span className="text-[10px] text-muted-foreground block py-1">— OR —</span>
              <button
                onClick={() => setShowEmailLogin(true)}
                className="mt-2 text-xs font-semibold text-primary hover:text-primary/80 transition-colors cursor-pointer"
              >
                Login with Email instead
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
