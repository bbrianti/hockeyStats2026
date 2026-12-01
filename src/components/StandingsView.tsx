import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Layers, Search, Star } from "lucide-react";
import type { LeagueCode, LeagueFilter, TeamStanding } from "../types";
import { LEAGUES, LeagueBadge } from "./LeagueBadge";
import { TeamAvatar } from "./TeamAvatar";

interface StandingsViewProps {
  teams: TeamStanding[];
  favorites: Set<number>;
  activeLeague: LeagueFilter;
  onChangeLeague: (league: LeagueFilter) => void;
  onToggleFavorite: (teamId: number) => void;
  onSelectTeam: (teamId: number) => void;
}

type SortKey =
  | "totalPts"
  | "pts"
  | "gp"
  | "w"
  | "l"
  | "t"
  | "sportsmanship"
  | "gf"
  | "ga"
  | "diff"
  | "ppPct"
  | "pkPct"
  | "pim";

const LEAGUE_ORDER: LeagueCode[] = ["CHL", "EHL", "LHTO"];

export function StandingsView({
  teams,
  favorites,
  activeLeague,
  onChangeLeague,
  onToggleFavorite,
  onSelectTeam,
}: StandingsViewProps) {
  const [query, setQuery] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [groupByLeague, setGroupByLeague] = useState(true);
  const [sortKey, setSortKey] = useState<SortKey>("totalPts");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const regionalRankById = useMemo(() => {
    const map = new Map<number, number>();
    teams.forEach((t, idx) => map.set(t.id, idx + 1));
    return map;
  }, [teams]);

  const leagueRankById = useMemo(() => {
    const map = new Map<number, number>();
    const counts = new Map<string, number>();
    for (const t of teams) {
      const next = (counts.get(t.league) ?? 0) + 1;
      counts.set(t.league, next);
      map.set(t.id, next);
    }
    return map;
  }, [teams]);

  const favoriteTeams = useMemo(
    () =>
      teams.filter(
        (t) => favorites.has(t.id) && (activeLeague === "ALL" || t.league === activeLeague),
      ),
    [teams, favorites, activeLeague],
  );

  const sortTeams = useMemo(() => {
    return (list: TeamStanding[]) =>
      [...list].sort((a, b) => {
        const av = a[sortKey];
        const bv = b[sortKey];
        if (av !== bv) {
          return sortDir === "desc" ? bv - av : av - bv;
        }
        if (b.pts !== a.pts) return b.pts - a.pts;
        if (b.w !== a.w) return b.w - a.w;
        return a.name.localeCompare(b.name);
      });
  }, [sortKey, sortDir]);

  const filteredTeams = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = teams.filter((t) => {
      if (activeLeague !== "ALL" && t.league !== activeLeague) return false;
      if (favoritesOnly && !favorites.has(t.id)) return false;
      if (q && !t.name.toLowerCase().includes(q)) return false;
      return true;
    });
    return sortTeams(list);
  }, [teams, activeLeague, favorites, favoritesOnly, query, sortTeams]);

  const tableGroups = useMemo(() => {
    if (activeLeague !== "ALL") {
      const meta = LEAGUES.find((l) => l.id === activeLeague);
      return [
        {
          id: activeLeague,
          title: `${activeLeague} — ${meta?.fullName ?? activeLeague}`,
          rows: filteredTeams,
        },
      ];
    }
    if (!groupByLeague) {
      return [
        {
          id: "REGIONAL",
          title: "Regional Standings (All Leagues)",
          rows: filteredTeams,
        },
      ];
    }
    return LEAGUE_ORDER.map((lg) => {
      const meta = LEAGUES.find((l) => l.id === lg);
      return {
        id: lg,
        title: `${lg} — ${meta?.fullName ?? lg}`,
        rows: filteredTeams.filter((t) => t.league === lg),
      };
    }).filter((g) => g.rows.length > 0);
  }, [activeLeague, groupByLeague, filteredTeams]);

  function handleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir(key === "ga" || key === "l" || key === "pim" ? "asc" : "desc");
    }
  }

  function renderSortIcon(key: SortKey) {
    if (sortKey !== key) return null;
    return sortDir === "desc" ? (
      <ArrowDown className="inline h-3 w-3 ml-0.5 text-sky-400" />
    ) : (
      <ArrowUp className="inline h-3 w-3 ml-0.5 text-sky-400" />
    );
  }

  return (
    <div className="space-y-6">
      {favoriteTeams.length > 0 && (
        <section>
          <div className="flex items-center gap-2 mb-3">
            <Star className="h-4 w-4 text-amber-400 fill-amber-400" />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
              Favorite Teams
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {favoriteTeams.map((team) => (
              <div
                key={team.id}
                onClick={() => onSelectTeam(team.id)}
                className="group cursor-pointer rounded-xl border border-amber-500/30 bg-gradient-to-br from-slate-900 to-slate-900/70 p-4 hover:border-sky-400/60 hover:bg-slate-800/80 transition"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <TeamAvatar name={team.name} logoUrl={team.logoUrl} size="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="font-semibold text-slate-100 truncate group-hover:text-sky-300 transition">
                          {team.name}
                        </p>
                        <LeagueBadge league={team.league} />
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        #{leagueRankById.get(team.id)} {team.league} (#
                        {regionalRankById.get(team.id)} Reg.) • {team.w}-{team.l}-{team.t} (
                        {team.totalPts} pts)
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(team.id);
                    }}
                    title="Remove from favorites"
                    className="p-1.5 rounded-lg hover:bg-slate-700/60 text-amber-400"
                  >
                    <Star className="h-4 w-4 fill-amber-400" />
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-4 gap-2 text-center rounded-lg bg-slate-950/60 p-2 text-xs tabular-nums">
                  <div>
                    <div className="text-slate-400">GF / GA</div>
                    <div className="font-semibold text-slate-200">
                      {team.gf} / {team.ga}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">DIFF</div>
                    <div
                      className={`font-semibold ${
                        team.diff > 0
                          ? "text-emerald-400"
                          : team.diff < 0
                            ? "text-rose-400"
                            : "text-slate-300"
                      }`}
                    >
                      {team.diff > 0 ? `+${team.diff}` : team.diff}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">PP%</div>
                    <div className="font-semibold text-slate-200">{team.ppPct}%</div>
                  </div>
                  <div>
                    <div className="text-slate-400">STRK</div>
                    <div className="font-semibold text-sky-300">{team.streak}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-slate-950 p-1 border border-slate-800">
            {LEAGUES.map((lg) => (
              <button
                key={lg.id}
                type="button"
                onClick={() => onChangeLeague(lg.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-bold transition ${
                  activeLeague === lg.id
                    ? "bg-sky-500 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {lg.label}
              </button>
            ))}
          </div>

          {activeLeague === "ALL" && (
            <button
              type="button"
              onClick={() => setGroupByLeague((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                groupByLeague
                  ? "border-sky-500/40 bg-sky-500/15 text-sky-300"
                  : "border-slate-700 bg-slate-950/60 text-slate-300 hover:border-slate-600"
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              {groupByLeague ? "Per-League Tables" : "Combined Regional"}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter teams..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950/70 pl-9 pr-3 py-1.5 text-sm text-slate-100 placeholder-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setFavoritesOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              favoritesOnly
                ? "border-amber-500/50 bg-amber-500/15 text-amber-300"
                : "border-slate-700 bg-slate-950/60 text-slate-300 hover:border-slate-600"
            }`}
          >
            <Star
              className={`h-3.5 w-3.5 ${
                favoritesOnly ? "fill-amber-400 text-amber-400" : "text-slate-400"
              }`}
            />
            Favorites ({favorites.size})
          </button>
        </div>
      </div>

      {/* Standings Tables */}
      {tableGroups.map((group) => (
        <section
          key={group.id}
          className="rounded-xl border border-slate-800 bg-slate-900/70 shadow-xl overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
            <div className="flex items-center gap-2.5">
              {group.id !== "REGIONAL" && <LeagueBadge league={group.id as LeagueCode} />}
              <h2 className="text-base font-semibold text-slate-100">{group.title}</h2>
            </div>
            <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-300">
              {group.rows.length} teams
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-slate-950/70 text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2.5 pl-4 pr-2 w-10">#</th>
                  <th className="py-2.5 px-2 w-8"></th>
                  <th className="py-2.5 px-3">Team</th>
                  <th
                    onClick={() => handleSort("gp")}
                    className="py-2.5 px-2.5 text-right cursor-pointer hover:text-slate-200"
                  >
                    GP{renderSortIcon("gp")}
                  </th>
                  <th
                    onClick={() => handleSort("w")}
                    className="py-2.5 px-2.5 text-right cursor-pointer hover:text-slate-200"
                  >
                    W{renderSortIcon("w")}
                  </th>
                  <th
                    onClick={() => handleSort("l")}
                    className="py-2.5 px-2.5 text-right cursor-pointer hover:text-slate-200"
                  >
                    L{renderSortIcon("l")}
                  </th>
                  <th
                    onClick={() => handleSort("t")}
                    className="py-2.5 px-2.5 text-right cursor-pointer hover:text-slate-200"
                  >
                    T{renderSortIcon("t")}
                  </th>
                  <th
                    onClick={() => handleSort("pts")}
                    title="Game points (W=2, T=1, L=0)"
                    className="py-2.5 px-2.5 text-right cursor-pointer hover:text-slate-200"
                  >
                    PTS{renderSortIcon("pts")}
                  </th>
                  <th
                    onClick={() => handleSort("sportsmanship")}
                    title="Franc-Jeu / Sportsmanship points"
                    className="py-2.5 px-2.5 text-right cursor-pointer hover:text-slate-200"
                  >
                    FJ{renderSortIcon("sportsmanship")}
                  </th>
                  <th
                    onClick={() => handleSort("totalPts")}
                    title="Total standing points (PTS + FJ)"
                    className="py-2.5 px-2.5 text-right cursor-pointer text-sky-300 hover:text-sky-200"
                  >
                    TOT{renderSortIcon("totalPts")}
                  </th>
                  <th
                    onClick={() => handleSort("gf")}
                    className="py-2.5 px-2.5 text-right cursor-pointer hover:text-slate-200"
                  >
                    GF{renderSortIcon("gf")}
                  </th>
                  <th
                    onClick={() => handleSort("ga")}
                    className="py-2.5 px-2.5 text-right cursor-pointer hover:text-slate-200"
                  >
                    GA{renderSortIcon("ga")}
                  </th>
                  <th
                    onClick={() => handleSort("diff")}
                    className="py-2.5 px-2.5 text-right cursor-pointer hover:text-slate-200"
                  >
                    DIFF{renderSortIcon("diff")}
                  </th>
                  <th
                    onClick={() => handleSort("ppPct")}
                    className="py-2.5 px-2.5 text-right cursor-pointer hover:text-slate-200 hidden md:table-cell"
                  >
                    PP%{renderSortIcon("ppPct")}
                  </th>
                  <th
                    onClick={() => handleSort("pkPct")}
                    className="py-2.5 px-2.5 text-right cursor-pointer hover:text-slate-200 hidden md:table-cell"
                  >
                    PK%{renderSortIcon("pkPct")}
                  </th>
                  <th
                    onClick={() => handleSort("pim")}
                    className="py-2.5 px-2.5 text-right cursor-pointer hover:text-slate-200 hidden lg:table-cell"
                  >
                    PIM{renderSortIcon("pim")}
                  </th>
                  <th className="py-2.5 px-3 text-center hidden xl:table-cell">L5</th>
                  <th className="py-2.5 pl-2 pr-4 text-right hidden sm:table-cell">STRK</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 tabular-nums">
                {group.rows.map((team, idx) => {
                  const isFav = favorites.has(team.id);
                  const displayRank =
                    group.id === "REGIONAL"
                      ? (regionalRankById.get(team.id) ?? idx + 1)
                      : (leagueRankById.get(team.id) ?? idx + 1);
                  return (
                    <tr
                      key={team.id}
                      onClick={() => onSelectTeam(team.id)}
                      className={`cursor-pointer transition hover:bg-slate-800/60 ${
                        isFav ? "bg-amber-500/[0.04]" : ""
                      }`}
                    >
                      <td className="py-2.5 pl-4 pr-2 text-xs font-mono text-slate-400">
                        {displayRank}
                      </td>
                      <td className="py-2.5 px-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(team.id);
                          }}
                          title={isFav ? "Remove favorite" : "Pin favorite team"}
                          className="p-1 rounded hover:bg-slate-700/60"
                        >
                          <Star
                            className={`h-4 w-4 transition ${
                              isFav
                                ? "fill-amber-400 text-amber-400"
                                : "text-slate-600 hover:text-slate-300"
                            }`}
                          />
                        </button>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2.5">
                          <TeamAvatar name={team.name} logoUrl={team.logoUrl} size="sm" />
                          <span className="font-medium text-slate-100 hover:text-sky-300">
                            {team.name}
                          </span>
                          {group.id === "REGIONAL" && <LeagueBadge league={team.league} />}
                        </div>
                      </td>
                      <td className="py-2.5 px-2.5 text-right text-slate-300">{team.gp}</td>
                      <td className="py-2.5 px-2.5 text-right font-medium text-emerald-300">
                        {team.w}
                      </td>
                      <td className="py-2.5 px-2.5 text-right text-slate-300">{team.l}</td>
                      <td className="py-2.5 px-2.5 text-right text-slate-300">{team.t}</td>
                      <td className="py-2.5 px-2.5 text-right text-slate-200">{team.pts}</td>
                      <td className="py-2.5 px-2.5 text-right text-slate-400">
                        {team.sportsmanship}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-bold text-sky-300">
                        {team.totalPts}
                      </td>
                      <td className="py-2.5 px-2.5 text-right text-slate-300">{team.gf}</td>
                      <td className="py-2.5 px-2.5 text-right text-slate-300">{team.ga}</td>
                      <td
                        className={`py-2.5 px-2.5 text-right font-medium ${
                          team.diff > 0
                            ? "text-emerald-400"
                            : team.diff < 0
                              ? "text-rose-400"
                              : "text-slate-400"
                        }`}
                      >
                        {team.diff > 0 ? `+${team.diff}` : team.diff}
                      </td>
                      <td className="py-2.5 px-2.5 text-right text-slate-300 hidden md:table-cell">
                        {team.ppPct}%
                      </td>
                      <td className="py-2.5 px-2.5 text-right text-slate-300 hidden md:table-cell">
                        {team.pkPct}%
                      </td>
                      <td className="py-2.5 px-2.5 text-right text-slate-400 hidden lg:table-cell">
                        {team.pim}
                      </td>
                      <td className="py-2.5 px-3 hidden xl:table-cell">
                        <div className="flex items-center justify-center gap-1">
                          {team.last5.map((res, i) => (
                            <span
                              key={i}
                              className={`inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold ${
                                res === "W"
                                  ? "bg-emerald-500/20 text-emerald-300"
                                  : res === "L"
                                    ? "bg-rose-500/20 text-rose-300"
                                    : "bg-slate-600/30 text-slate-300"
                              }`}
                            >
                              {res}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-2.5 pl-2 pr-4 text-right font-mono text-xs text-slate-300 hidden sm:table-cell">
                        {team.streak}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      {tableGroups.length === 0 && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 py-10 text-center text-slate-400">
          No teams match your current filter.
        </div>
      )}

      <div className="rounded-xl border border-slate-800/70 bg-slate-900/40 px-4 py-2 text-[11px] text-slate-500 flex flex-wrap gap-x-4 gap-y-1">
        <span>PTS: Game Points (W=2, T=1, L=0)</span>
        <span>FJ: Franc-Jeu / Sportsmanship Points</span>
        <span>TOT: Total Standing Points (PTS + FJ)</span>
        <span>Click any team row to view roster, splits, and game log.</span>
      </div>
    </div>
  );
}
