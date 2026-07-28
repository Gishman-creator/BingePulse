import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4 animate-in fade-in zoom-in-95 duration-300">
      {/* Plain Logo without effects */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo.svg"
        alt="BingePulse Logo"
        className="dark:hidden w-20 h-20 sm:w-24 sm:h-24 object-contain mx-auto"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo_white.svg"
        alt="BingePulse Logo"
        className="hidden dark:block w-20 h-20 sm:w-24 sm:h-24 object-contain mx-auto"
      />

      {/* 404 Page Not Found heading in primary font and bold */}
      <h1 className="font-heading font-black text-2xl sm:text-3xl text-foreground mb-1.5">
        404 Page Not Found
      </h1>

      {/* Description Text directly near the logo/heading */}
      <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto leading-relaxed font-medium mb-8">
        The page or media title you are attempting to reach does not exist or has been relocated. Let’s get you back on track!
      </p>

      {/* Return Button */}
      <Link
        href="/"
        className="inline-flex items-center gap-2 px-6 py-3 mt-12 rounded-2xl text-xs sm:text-sm font-semibold bg-primary hover:bg-primary/90 text-primary-foreground transition-all shadow-lg hover:shadow-glow hover:-translate-y-0.5"
      >
        <ArrowLeft className="w-4 h-4" /> Return to Home
      </Link>
    </div>
  );
}
