import { useState } from "react";

interface TeamAvatarProps {
  name: string;
  logoUrl?: string | null;
  size?: "sm" | "md" | "lg";
}

function getInitials(name: string): string {
  const words = name
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "HT";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function TeamAvatar({ name, logoUrl, size = "md" }: TeamAvatarProps) {
  const [imgError, setImgError] = useState(false);

  const sizeClass =
    size === "sm"
      ? "h-6 w-6 text-[10px]"
      : size === "lg"
        ? "h-14 w-14 text-lg"
        : "h-8 w-8 text-xs";

  if (logoUrl && !imgError) {
    return (
      <div
        className={`${sizeClass} shrink-0 overflow-hidden rounded-lg bg-white/95 p-0.5 ring-1 ring-slate-700/60 flex items-center justify-center`}
      >
        <img
          src={logoUrl}
          alt={name}
          loading="lazy"
          onError={() => setImgError(true)}
          className="h-full w-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} shrink-0 rounded-lg bg-gradient-to-br from-sky-500/25 to-indigo-500/25 text-sky-200 font-bold ring-1 ring-sky-400/30 flex items-center justify-center`}
    >
      {getInitials(name)}
    </div>
  );
}
