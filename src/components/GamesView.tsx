import { useMemo, useState } from "react";
import { Calendar, MapPin, Search, Star } from "lucide-react";
import type { GameRecord, LeagueFilter, TeamStanding } from "../types";
import { LEAGUES, LeagueBadge } from "./LeagueBadge";
import { TeamAvatar } from "./TeamAvatar";

interface GamesViewProps {
  games: GameRecord[];
  teams: TeamStanding[];
  teamsById: Map<number, TeamStanding>;
  favorites: Set<number>;
  activeLeague: LeagueFilter;
  onChangeLeague: (league: LeagueFilter) => void;
  onSelectGame: (game: GameRecord) => void;
  onSelectTeam: (teamId: number) => void;
}

export function GamesView({
  games,
  teams,
  teamsById,
  favorites,
  activeLeague,
  onChangeLeague,
  onSelectGame,
  onSelectTeam,
}: GamesViewProps) {
  const [query, setQuery] = useState("");
  const [teamFilter, setTeamFilter] = useState<string>("all");
  const [intraLeagueOnly, setIntraLeagueOnly] = useState(false);
  const [limit, setLimit] = useState(40);

  const sortedTeams = useMemo(
    () =>
      [...teams]
        .filter((t) => activeLeague === "ALL" || t.league === activeLeague)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [teams, activeLeague],
  );

  const filteredGames = useMemo(() => {
    const q = query.trim().toLowerCase();
    return games.filter((g) => {
      if (activeLeague !== "ALL") {
        if (intraLeagueOnly) {
          if (g.homeLeague !== activeLeague || g.awayLeague !== activeLeague) return false;
        } else if (g.homeLeague !== activeLeague && g.awayLeague !== activeLeague) {
          return false;
        }
      }

      const awayName = teamsById.get(g.awayTeamId)?.name ?? "";
      const homeName = teamsById.get(g.homeTeamId)?.name ?? "";

      if (teamFilter === "favorites") {
        if (!favorites.has(g.homeTeamId) && !favorites.has(g.awayTeamId)) return false;
      } else if (teamFilter !== "all") {
        const tid = Number(teamFilter);
        if (g.homeTeamId !== tid && g.awayTeamId !== tid) return false;
      }

      if (q) {
        const hay = `${g.date} ${g.number} ${awayName} ${homeName} ${g.venue}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [games, teamsById, activeLeague, intraLeagueOnly, favorites, teamFilter, query]);

  const visibleGames = filteredGames.slice(0, limit);

  return (
    <div className="space-y-4">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-slate-950 p-1 border border-slate-800">
            {LEAGUES.map((lg) => (
              <button
                key={lg.id}
                type="button"
                onClick={() => {
                  onChangeLeague(lg.id);
                  setTeamFilter("all");
                  setLimit(40);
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

          {activeLeague !== "ALL" && (
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/60 px-2.5 py-1.5 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={intraLeagueOnly}
                onChange={(e) => {
                  setIntraLeagueOnly(e.target.checked);
                  setLimit(40);
                }}
                className="accent-sky-500"
              />
              {activeLeague} vs {activeLeague} only
            </label>
          )}

          <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs text-slate-300">
            {filteredGames.length} games
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-52">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(40);
              }}
              placeholder="Team, date, arena, or #..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950/70 pl-9 pr-3 py-1.5 text-sm text-slate-100 placeholder-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <select
            value={teamFilter}
            onChange={(e) => {
              setTeamFilter(e.target.value);
              setLimit(40);
            }}
            className="rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-1.5 text-sm text-slate-200 focus:border-sky-500 focus:outline-none"
          >
            <option value="all">
              {activeLeague === "ALL" ? "All Teams" : `All ${activeLeague} Teams`}
            </option>
            {favorites.size > 0 && <option value="favorites">★ Favorite Teams</option>}
            {sortedTeams.map((t) => (
              <option key={t.id} value={t.id}>
                {favorites.has(t.id) ? `★ ${t.name}` : t.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {visibleGames.map((g) => {
          const away = teamsById.get(g.awayTeamId);
          const home = teamsById.get(g.homeTeamId);
          const hasFav = favorites.has(g.awayTeamId) || favorites.has(g.homeTeamId);

          return (
            <div
              key={g.id}
              onClick={() => onSelectGame(g)}
              className={`cursor-pointer rounded-xl border p-4 transition hover:border-sky-500/60 hover:bg-slate-800/70 ${
                hasFav
                  ? "border-amber-500/30 bg-slate-900/90"
                  : "border-slate-800 bg-slate-900/60"
              }`}
            >
              <div className="flex items-center justify-between text-[11px] text-slate-400 mb-3">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 font-medium text-slate-300">
                    <Calendar className="h-3 w-3" />
                    {g.date}
                  </span>
                  <span className="font-mono text-slate-500">#{g.number}</span>
                </div>
                {g.venue && (
                  <span className="inline-flex items-center gap-1 truncate max-w-[180px]">
                    <MapPin className="h-3 w-3 shrink-0" />
                    <span className="truncate">{g.venue}</span>
                  </span>
                )}
              </div>

              <div className="space-y-2">
                {[
                  {
                    team: away,
                    id: g.awayTeamId,
                    league: g.awayLeague,
                    score: g.awayScore,
                    res: g.awayResult,
                    tag: "AWAY",
                  },
                  {
                    team: home,
                    id: g.homeTeamId,
                    league: g.homeLeague,
                    score: g.homeScore,
                    res: g.homeResult,
                    tag: "HOME",
                  },
                ].map((side) => {
                  const isWin = side.res === "win";
                  const isFav = favorites.has(side.id);
                  return (
                    <div key={side.tag} className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <TeamAvatar
                          name={side.team?.name ?? `Team ${side.id}`}
                          logoUrl={side.team?.logoUrl}
                          size="sm"
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectTeam(side.id);
                          }}
                          className={`truncate text-sm text-left hover:text-sky-300 transition ${
                            isWin ? "font-bold text-white" : "font-medium text-slate-300"
                          }`}
                        >
                          {side.team?.name ?? `Team #${side.id}`}
                        </button>
                        <LeagueBadge league={side.league} />
                        {isFav && (
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400 shrink-0" />
                        )}
                      </div>
                      <span
                        className={`font-mono text-base tabular-nums ${
                          !g.hasOfficialStats
                            ? "text-xs text-amber-300"
                            : isWin
                              ? "font-extrabold text-emerald-400"
                              : "font-semibold text-slate-300"
                        }`}
                      >
                        {g.hasOfficialStats ? side.score : "TBD"}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 pt-2 border-t border-slate-800/70 flex items-center justify-between text-[11px] text-slate-500">
                <span>
                  {g.hasOfficialStats
                    ? `${g.goals.length} goals • ${g.penalties.length} penalties`
                    : "Awaiting official scoresheet"}
                </span>
                <span className="text-sky-400 font-medium">View box score →</span>
              </div>
            </div>
          );
        })}
      </div>

      {filteredGames.length > limit && (
        <div className="text-center pt-2">
          <button
            type="button"
            onClick={() => setLimit((n) => n + 40)}
            className="rounded-lg border border-slate-700 bg-slate-800/80 px-5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            Load more games ({filteredGames.length - limit} remaining)
          </button>
        </div>
      )}
    </div>
  );
}
