import { useState, useEffect } from "react";

// Reusable brand mark used everywhere a logo can appear: the dashboard
// sidebar/topbar (Student, Teacher, School Admin, Platform Admin — see
// layouts/DashboardLayout.tsx), the school-admin branding preview, and the
// public login page. Centralizing it here means "what happens when there is
// no logo, or the logo URL 404s" is answered in exactly one place instead of
// being reimplemented (and forgotten) on every page.
//
// Fallback rules, in order:
//   1. `src` provided and loads successfully -> show the image.
//   2. `src` provided but fails to load (broken upload, deleted file,
//      network hiccup) -> swap to the fallback mark. This is the case a
//      plain <img> can silently get wrong (a broken-image icon) — we catch
//      it via onError and never let that render.
//   3. No `src` at all -> fallback mark immediately, no failed request.
//
// School fallbacks use initials. Assignment Hub itself uses an embedded
// original logo image in compact contexts, matching the public wordmark.
const SIZE_CLASSES = {
  sm: "h-10 w-10 rounded-xl",
  md: "h-14 w-14 rounded-2xl",
  lg: "h-16 w-16 rounded-2xl",
  // Used by the public login page's brand mark — the one place a much
  // larger logo is shown outside a dashboard sidebar/topbar.
  xl: "h-36 w-36 rounded-[28px]",
  // Horizontal Assignment Hub wordmark used on public authentication pages.
  wordmark: "h-20 w-64 rounded-2xl",
} as const;

const TEXT_SIZE_CLASSES = {
  sm: "text-xs",
  md: "text-base",
  lg: "text-lg",
  xl: "text-4xl",
  wordmark: "text-2xl",
} as const;

export type LogoSize = keyof typeof SIZE_CLASSES;

const WORDMARK_SIZES = {
  sm: {
    frame: "h-10 w-44",
    image: "w-[194px]",
  },
  md: {
    frame: "h-12 w-52",
    image: "w-[228px]",
  },
} as const;

function getInitials(name?: string | null): string {
  const trimmed = (name ?? "").trim();
  if (!trimmed || trimmed.toLowerCase() === "assignment hub") return "AH";
  const initials = trimmed
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  return initials || "AH";
}

function AssignmentHubMark() {
  // Clip the original horizontal logo to its mark; never redraw the brand.
  return (
    <svg
      viewBox="60 365 330 350"
      className="h-full w-full"
      role="img"
      aria-label="Assignment Hub logo"
    >
      <image href="/logo.webp" width="1448" height="1086" />
    </svg>
  );
}

export function AssignmentHubWordmark({
  size = "sm",
  className = "",
}: {
  size?: keyof typeof WORDMARK_SIZES | "auth";
  className?: string;
}) {
  if (size === "auth") {
    return (
      <svg viewBox="64 380 1330 330" role="img" aria-label="Assignment Hub" className={`h-auto w-56 max-w-full mix-blend-multiply ${className}`}>
        <image href="/logo.webp" width="1448" height="1086" />
      </svg>
    );
  }
  const dimensions = WORDMARK_SIZES[size];

  return (
    <div
      className={`relative shrink-0 overflow-hidden bg-white ${dimensions.frame} ${className}`}
      role="img"
      aria-label="Assignment Hub"
    >
      <img
        src="/logo.webp"
        alt=""
        aria-hidden="true"
        className={`absolute left-1/2 top-1/2 max-w-none -translate-x-1/2 -translate-y-1/2 ${dimensions.image}`}
        loading="eager"
        fetchPriority="high"
      />
    </div>
  );
}

export function Logo({
  src,
  name,
  size = "md",
  className = "",
}: {
  /** Logo image URL (e.g. school.logoUrl). Falsy/undefined shows the fallback mark. */
  src?: string | null;
  /** School or brand name, used for alt text and the initials fallback. */
  name?: string | null;
  size?: LogoSize;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);

  // Reset the broken flag whenever the source changes (e.g. school branding
  // was just updated) so a previous failure doesn't stick around forever.
  useEffect(() => {
    setBroken(false);
  }, [src]);

  const showImage = !!src && !broken;
  const initials = getInitials(name);
  const showAssignmentHubMark =
    !src && name?.trim().toLowerCase() === "assignment hub" && !broken;

  return (
    <div
      className={`flex ${SIZE_CLASSES[size]} shrink-0 items-center justify-center overflow-hidden bg-white shadow-lg ring-1 ring-black/5 ${className}`}
      aria-hidden={showImage ? undefined : true}
    >
      {showImage ? (
        <img
          src={src as string}
          alt={name ? `${name} logo` : "School logo"}
          className="h-full w-full object-contain p-1.5"
          loading="lazy"
          onError={() => setBroken(true)}
        />
      ) : showAssignmentHubMark ? (
        <AssignmentHubMark />
      ) : (
        <div
          className={`flex h-full w-full items-center justify-center bg-gradient-to-br from-[#101820] to-[#1c2a38] ${TEXT_SIZE_CLASSES[size]} font-bold text-[#B5E61D]`}
        >
          {initials}
        </div>
      )}
    </div>
  );
}
