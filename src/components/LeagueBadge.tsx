import type { LeagueCode, LeagueFilter } from "../types";

export const LEAGUES: { id: LeagueFilter; label: string; fullName: string }[] = [
  { id: "ALL", label: "All Leagues", fullName: "Regional (All)" },
  { id: "CHL", label: "CHL", fullName: "Central Hockey League" },
  { id: "EHL", label: "EHL", fullName: "Eastern Hockey League" },
  { id: "LHTO", label: "LHTO", fullName: "Ligue Hockey Trente-Ouest" },
];

const BADGE_STYLES: Record<LeagueCode, string> = {
  CHL: "border-violet-500/40 bg-violet-500/15 text-violet-300",
  EHL: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  LHTO: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  OTHER: "border-slate-600/40 bg-slate-700/30 text-slate-300",
};

export function LeagueBadge({ league }: { league: LeagueCode }) {
  return (
    <span
      className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-bold tracking-wide ${
        BADGE_STYLES[league] ?? BADGE_STYLES.OTHER
      }`}
    >
      {league}
    </span>
  );
}
