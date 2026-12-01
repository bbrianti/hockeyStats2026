import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Search, Shield, Star, Users } from "lucide-react";
import type { GoalieStat, LeagueFilter, SkaterStat, TeamStanding } from "../types";
import { LEAGUES, LeagueBadge } from "./LeagueBadge";

interface LeadersViewProps {
  skaters: SkaterStat[];
  goalies: GoalieStat[];
  teams: TeamStanding[];
  favorites: Set<number>;
  activeLeague: LeagueFilter;
  onChangeLeague: (league: LeagueFilter) => void;
  onSelectTeam: (teamId: number) => void;
}

type SkaterSortKey = "pts" | "g" | "a" | "gp" | "ptsPerGame" | "ppg" | "shg" | "gwg" | "pim";
type GoalieSortKey = "w" | "gp" | "gs" | "ga" | "gaPerGame" | "gaa" | "so" | "min";

export function LeadersView({
  skaters,
  goalies,
  teams,
  favorites,
  activeLeague,
  onChangeLeague,
  onSelectTeam,
}: LeadersViewProps) {
  const [role, setRole] = useState<"skaters" | "goalies">("skaters");
  const [query, setQuery] = useState("");
  const [teamFilter, setTeamFilter] = useState<string>("all");
  const [skaterSort, setSkaterSort] = useState<SkaterSortKey>("pts");
  const [skaterDir, setSkaterDir] = useState<"asc" | "desc">("desc");
  const [goalieSort, setGoalieSort] = useState<GoalieSortKey>("w");
  const [goalieDir, setGoalieDir] = useState<"asc" | "desc">("desc");
  const [limit, setLimit] = useState(50);

  const sortedTeams = useMemo(
    () =>
      [...teams]
        .filter((t) => activeLeague === "ALL" || t.league === activeLeague)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [teams, activeLeague],
  );

  const filteredSkaters = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = skaters.filter((s) => {
      if (activeLeague !== "ALL" && s.league !== activeLeague) return false;
      if (teamFilter === "favorites" && !favorites.has(s.teamId)) return false;
      if (teamFilter !== "all" && teamFilter !== "favorites" && s.teamId !== Number(teamFilter)) {
        return false;
      }
      if (
        q &&
        !s.fullName.toLowerCase().includes(q) &&
        !s.teamName.toLowerCase().includes(q) &&
        String(s.number ?? "") !== q
      ) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const av = a[skaterSort];
      const bv = b[skaterSort];
      if (av !== bv) return skaterDir === "desc" ? bv - av : av - bv;
      if (b.pts !== a.pts) return b.pts - a.pts;
      if (b.g !== a.g) return b.g - a.g;
      return a.fullName.localeCompare(b.fullName);
    });
  }, [skaters, activeLeague, query, teamFilter, favorites, skaterSort, skaterDir]);

  const filteredGoalies = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = goalies.filter((g) => {
      if (activeLeague !== "ALL" && g.league !== activeLeague) return false;
      if (teamFilter === "favorites" && !favorites.has(g.teamId)) return false;
      if (teamFilter !== "all" && teamFilter !== "favorites" && g.teamId !== Number(teamFilter)) {
        return false;
      }
      if (
        q &&
        !g.fullName.toLowerCase().includes(q) &&
        !g.teamName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const av = a[goalieSort];
      const bv = b[goalieSort];
      if (av !== bv) return goalieDir === "desc" ? bv - av : av - bv;
      if (b.w !== a.w) return b.w - a.w;
      return a.gaPerGame - b.gaPerGame;
    });
  }, [goalies, activeLeague, query, teamFilter, favorites, goalieSort, goalieDir]);

  function toggleSkaterSort(key: SkaterSortKey) {
    if (skaterSort === key) setSkaterDir((d) => (d === "desc" ? "asc" : "desc"));
    else {
      setSkaterSort(key);
      setSkaterDir("desc");
    }
  }

  function toggleGoalieSort(key: GoalieSortKey) {
    if (goalieSort === key) setGoalieDir((d) => (d === "desc" ? "asc" : "desc"));
    else {
      setGoalieSort(key);
      setGoalieDir(key === "gaa" || key === "gaPerGame" || key === "ga" ? "asc" : "desc");
    }
  }

  const visibleSkaters = filteredSkaters.slice(0, limit);
  const visibleGoalies = filteredGoalies.slice(0, limit);

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 shadow-xl overflow-hidden">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-slate-950 p-1 border border-slate-800">
            <button
              type="button"
              onClick={() => setRole("skaters")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                role === "skaters"
                  ? "bg-sky-500 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Skaters ({filteredSkaters.length})
            </button>
            <button
              type="button"
              onClick={() => setRole("goalies")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                role === "goalies"
                  ? "bg-sky-500 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Shield className="h-3.5 w-3.5" />
              Goalies ({filteredGoalies.length})
            </button>
          </div>

          <div className="inline-flex rounded-lg bg-slate-950 p-1 border border-slate-800">
            {LEAGUES.map((lg) => (
              <button
                key={lg.id}
                type="button"
                onClick={() => {
                  onChangeLeague(lg.id);
                  setTeamFilter("all");
                  setLimit(50);
                }}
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
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-52">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(50);
              }}
              placeholder="Player, #, or team..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950/70 pl-9 pr-3 py-1.5 text-sm text-slate-100 placeholder-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <select
            value={teamFilter}
            onChange={(e) => {
              setTeamFilter(e.target.value);
              setLimit(50);
            }}
            className="rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-1.5 text-sm text-slate-200 focus:border-sky-500 focus:outline-none"
          >
            <option value="all">
              {activeLeague === "ALL" ? "All Teams" : `All ${activeLeague} Teams`}
            </option>
            {favorites.size > 0 && (
              <option value="favorites">★ Favorite Teams</option>
            )}
            {sortedTeams.map((t) => (
              <option key={t.id} value={t.id}>
                {favorites.has(t.id) ? `★ ${t.name}` : t.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {role === "skaters" ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-slate-950/70 text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2.5 pl-4 pr-2 w-10">#</th>
                <th className="py-2.5 px-3">Player</th>
                <th className="py-2.5 px-3">Team</th>
                <th className="py-2.5 px-2 text-center">Pos</th>
                {(
                  [
                    ["gp", "GP"],
                    ["g", "G"],
                    ["a", "A"],
                    ["pts", "PTS"],
                    ["ptsPerGame", "P/GP"],
                    ["ppg", "PPG"],
                    ["shg", "SHG"],
                    ["gwg", "GWG"],
                    ["pim", "PIM"],
                  ] as [SkaterSortKey, string][]
                ).map(([k, label]) => (
                  <th
                    key={k}
                    onClick={() => toggleSkaterSort(k)}
                    className={`py-2.5 px-2.5 text-right cursor-pointer hover:text-slate-200 ${
                      k === "pts" ? "text-sky-300" : ""
                    }`}
                  >
                    {label}
                    {skaterSort === k &&
                      (skaterDir === "desc" ? (
                        <ArrowDown className="inline h-3 w-3 ml-0.5 text-sky-400" />
                      ) : (
                        <ArrowUp className="inline h-3 w-3 ml-0.5 text-sky-400" />
                      ))}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 tabular-nums">
              {visibleSkaters.map((s, idx) => (
                <tr
                  key={`${s.teamId}-${s.participantId}`}
                  className="hover:bg-slate-800/50 transition"
                >
                  <td className="py-2.5 pl-4 pr-2 text-xs font-mono text-slate-500">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex min-w-7 justify-center rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-slate-300">
                        {s.number !== null ? `#${s.number}` : "--"}
                      </span>
                      <span className="font-medium text-slate-100">{s.fullName}</span>
                      {s.isCaptain && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          C
                        </span>
                      )}
                      {s.isAlternate && !s.isCaptain && (
                        <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                          A
                        </span>
                      )}
                      {s.isAffiliate && (
                        <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-300">
                          AP
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectTeam(s.teamId)}
                        className="inline-flex items-center gap-1 text-xs text-slate-300 hover:text-sky-300 transition"
                      >
                        {favorites.has(s.teamId) && (
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400 shrink-0" />
                        )}
                        <span>{s.teamName}</span>
                      </button>
                      <LeagueBadge league={s.league} />
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-center text-xs text-slate-400">
                    {s.positions.join("/") || "-"}
                  </td>
                  <td className="py-2.5 px-2.5 text-right text-slate-300">{s.gp}</td>
                  <td className="py-2.5 px-2.5 text-right text-slate-200">{s.g}</td>
                  <td className="py-2.5 px-2.5 text-right text-slate-200">{s.a}</td>
                  <td className="py-2.5 px-2.5 text-right font-bold text-sky-300">{s.pts}</td>
                  <td className="py-2.5 px-2.5 text-right text-slate-300">
                    {s.ptsPerGame.toFixed(2)}
                  </td>
                  <td className="py-2.5 px-2.5 text-right text-slate-300">{s.ppg}</td>
                  <td className="py-2.5 px-2.5 text-right text-slate-300">{s.shg}</td>
                  <td className="py-2.5 px-2.5 text-right text-slate-300">{s.gwg}</td>
                  <td className="py-2.5 pl-2.5 pr-4 text-right text-slate-400">{s.pim}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredSkaters.length > limit && (
            <div className="p-3 text-center border-t border-slate-800">
              <button
                type="button"
                onClick={() => setLimit((n) => n + 50)}
                className="rounded-lg border border-slate-700 bg-slate-800/80 px-4 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                Show more ({filteredSkaters.length - limit} remaining)
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-slate-950/70 text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2.5 pl-4 pr-2 w-10">#</th>
                <th className="py-2.5 px-3">Goalie</th>
                <th className="py-2.5 px-3">Team</th>
                {(
                  [
                    ["gp", "GP"],
                    ["gs", "GS"],
                    ["w", "W"],
                    ["ga", "GA"],
                    ["gaPerGame", "GA/G"],
                    ["gaa", "GAA (60m)"],
                    ["so", "SO"],
                    ["min", "MIN"],
                  ] as [GoalieSortKey, string][]
                ).map(([k, label]) => (
                  <th
                    key={k}
                    onClick={() => toggleGoalieSort(k)}
                    className={`py-2.5 px-2.5 text-right cursor-pointer hover:text-slate-200 ${
                      k === "w" ? "text-sky-300" : ""
                    }`}
                  >
                    {label}
                    {goalieSort === k &&
                      (goalieDir === "desc" ? (
                        <ArrowDown className="inline h-3 w-3 ml-0.5 text-sky-400" />
                      ) : (
                        <ArrowUp className="inline h-3 w-3 ml-0.5 text-sky-400" />
                      ))}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 tabular-nums">
              {visibleGoalies.map((g, idx) => (
                <tr
                  key={`${g.teamId}-${g.participantId}`}
                  className="hover:bg-slate-800/50 transition"
                >
                  <td className="py-2.5 pl-4 pr-2 text-xs font-mono text-slate-500">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex min-w-7 justify-center rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-slate-300">
                        {g.number !== null ? `#${g.number}` : "--"}
                      </span>
                      <span className="font-medium text-slate-100">{g.fullName}</span>
                    </div>
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectTeam(g.teamId)}
                        className="inline-flex items-center gap-1 text-xs text-slate-300 hover:text-sky-300 transition"
                      >
                        {favorites.has(g.teamId) && (
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400 shrink-0" />
                        )}
                        <span>{g.teamName}</span>
                      </button>
                      <LeagueBadge league={g.league} />
                    </div>
                  </td>
                  <td className="py-2.5 px-2.5 text-right text-slate-300">{g.gp}</td>
                  <td className="py-2.5 px-2.5 text-right text-slate-400">{g.gs}</td>
                  <td className="py-2.5 px-2.5 text-right font-bold text-emerald-300">{g.w}</td>
                  <td className="py-2.5 px-2.5 text-right text-slate-300">{g.ga}</td>
                  <td className="py-2.5 px-2.5 text-right font-semibold text-sky-300">
                    {g.gaPerGame.toFixed(2)}
                  </td>
                  <td className="py-2.5 px-2.5 text-right text-slate-300">
                    {g.gaa.toFixed(2)}
                  </td>
                  <td className="py-2.5 px-2.5 text-right text-amber-300 font-medium">
                    {g.so}
                  </td>
                  <td className="py-2.5 pl-2.5 pr-4 text-right text-slate-400">
                    {g.min.toFixed(1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
