"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { X, Loader2 } from "lucide-react";
import { loginWithGoogleAction } from "@/app/actions/auth-actions";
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
  const [isLoading, setIsLoading] = useState(false);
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

      const clientId =
        process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
        "683239593836-vmfpft7q7646jkeuv1pqagt9el6vhnil.apps.googleusercontent.com";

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
        setTimeout(initGoogleGSI, 200);
      };
      document.body.appendChild(script);
    } else {
      initGoogleGSI();
    }
  }, [isOpen, onClose, onSuccess]);

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm h-[100dvh] w-full overscroll-none touch-none overflow-y-auto custom-scrollbar animate-in fade-in duration-200">
      <div className="relative w-full max-w-sm bg-card border border-border/80 rounded-3xl shadow-2xl p-6 sm:p-8 animate-in zoom-in-95 duration-200 my-auto">
        {/* Close Button */}
        <button
          onClick={onClose}
          aria-label="Close modal"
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
            Log in with your admin Google account to manage your library and watch history.
          </p>
        </div>

        {/* Syncing/Loading Overlay */}
        {isLoading && (
          <div className="absolute inset-0 bg-card/75 backdrop-blur-sm z-30 flex flex-col items-center justify-center gap-3 rounded-3xl">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
            <span className="text-xs font-semibold text-muted-foreground">Verifying login...</span>
          </div>
        )}

        {/* Google Sign In Button Only */}
        <div className="w-full flex justify-center py-2">
          <div id="google-signin-btn" className="min-h-[40px] flex items-center justify-center"></div>
        </div>
      </div>
    </div>,
    document.body
  );
}
