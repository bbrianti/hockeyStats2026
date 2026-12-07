import { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, Calendar, Shield, Swords, Trophy } from "lucide-react";
import type {
  GameRecord,
  GoalieStat,
  LeagueFilter,
  SkaterStat,
  TeamStanding,
} from "../types";
import { LEAGUES, LeagueBadge } from "./LeagueBadge";
import { TeamAvatar } from "./TeamAvatar";

interface HeadToHeadViewProps {
  teams: TeamStanding[];
  skaters: SkaterStat[];
  goalies: GoalieStat[];
  games: GameRecord[];
  favorites: Set<number>;
  activeLeague: LeagueFilter;
  onChangeLeague: (league: LeagueFilter) => void;
  onSelectGame: (game: GameRecord) => void;
  onSelectTeam: (teamId: number) => void;
}

interface MetricRow {
  label: string;
  aVal: number;
  bVal: number;
  aText: string;
  bText: string;
  lowerIsBetter?: boolean;
}

export function HeadToHeadView({
  teams,
  skaters,
  goalies,
  games,
  favorites,
  activeLeague,
  onChangeLeague,
  onSelectGame,
  onSelectTeam,
}: HeadToHeadViewProps) {
  const filteredTeams = useMemo(() => {
    const list =
      activeLeague === "ALL" ? teams : teams.filter((t) => t.league === activeLeague);
    return [...list].sort((a, b) => b.totalPts - a.totalPts || b.diff - a.diff);
  }, [teams, activeLeague]);

  const [teamAId, setTeamAId] = useState<number>(() => {
    const fav = filteredTeams.find((t) => favorites.has(t.id));
    return fav?.id ?? filteredTeams[0]?.id ?? 0;
  });
  const [teamBId, setTeamBId] = useState<number>(() => {
    const first = filteredTeams.find((t) => favorites.has(t.id)) ?? filteredTeams[0];
    const second = filteredTeams.find((t) => t.id !== first?.id);
    return second?.id ?? first?.id ?? 0;
  });

  // Keep selections valid when switching division or league filter
  useEffect(() => {
    if (filteredTeams.length === 0) return;
    const validA = filteredTeams.some((t) => t.id === teamAId);
    const validB = filteredTeams.some((t) => t.id === teamBId);
    if (!validA) {
      const fav = filteredTeams.find((t) => favorites.has(t.id));
      setTeamAId(fav?.id ?? filteredTeams[0].id);
    }
    if (!validB || teamBId === teamAId) {
      const alt = filteredTeams.find((t) => t.id !== (validA ? teamAId : filteredTeams[0].id));
      if (alt) setTeamBId(alt.id);
    }
  }, [filteredTeams, teamAId, teamBId, favorites]);

  const teamA = filteredTeams.find((t) => t.id === teamAId) ?? filteredTeams[0];
  const teamB =
    filteredTeams.find((t) => t.id === teamBId) ??
    filteredTeams.find((t) => t.id !== teamA?.id) ??
    filteredTeams[0];

  const matchups = useMemo(() => {
    if (!teamA || !teamB || teamA.id === teamB.id) return [];
    return games.filter(
      (g) =>
        (g.homeTeamId === teamA.id && g.awayTeamId === teamB.id) ||
        (g.homeTeamId === teamB.id && g.awayTeamId === teamA.id),
    );
  }, [games, teamA, teamB]);

  const series = useMemo(() => {
    let aWins = 0;
    let bWins = 0;
    let ties = 0;
    let aGoals = 0;
    let bGoals = 0;
    for (const g of matchups) {
      if (!g.hasOfficialStats) continue;
      const aIsHome = g.homeTeamId === teamA.id;
      const ag = aIsHome ? g.homeScore ?? 0 : g.awayScore ?? 0;
      const bg = aIsHome ? g.awayScore ?? 0 : g.homeScore ?? 0;
      aGoals += ag;
      bGoals += bg;
      if (ag > bg) aWins += 1;
      else if (bg > ag) bWins += 1;
      else ties += 1;
    }
    return { aWins, bWins, ties, aGoals, bGoals };
  }, [matchups, teamA]);

  const topSkatersA = useMemo(
    () =>
      teamA
        ? skaters
            .filter((s) => s.teamId === teamA.id)
            .sort((a, b) => b.pts - a.pts || b.g - a.g)
            .slice(0, 3)
        : [],
    [skaters, teamA],
  );
  const topSkatersB = useMemo(
    () =>
      teamB
        ? skaters
            .filter((s) => s.teamId === teamB.id)
            .sort((a, b) => b.pts - a.pts || b.g - a.g)
            .slice(0, 3)
        : [],
    [skaters, teamB],
  );
  const topGoalieA = useMemo(
    () =>
      teamA
        ? goalies
            .filter((g) => g.teamId === teamA.id)
            .sort((a, b) => b.gp - a.gp || a.gaa - b.gaa)[0]
        : undefined,
    [goalies, teamA],
  );
  const topGoalieB = useMemo(
    () =>
      teamB
        ? goalies
            .filter((g) => g.teamId === teamB.id)
            .sort((a, b) => b.gp - a.gp || a.gaa - b.gaa)[0]
        : undefined,
    [goalies, teamB],
  );

  if (!teamA || !teamB) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-8 text-center text-sm text-slate-400">
        Not enough teams in this filter to compare.
      </div>
    );
  }

  const metrics: MetricRow[] = [
    {
      label: "Total Points (incl. Franc-Jeu)",
      aVal: teamA.totalPts,
      bVal: teamB.totalPts,
      aText: `${teamA.totalPts} pts`,
      bText: `${teamB.totalPts} pts`,
    },
    {
      label: "Points Percentage",
      aVal: teamA.ptsPct,
      bVal: teamB.ptsPct,
      aText: `${(teamA.ptsPct * 100).toFixed(1)}%`,
      bText: `${(teamB.ptsPct * 100).toFixed(1)}%`,
    },
    {
      label: "Goals For / Game",
      aVal: teamA.gfPerGame,
      bVal: teamB.gfPerGame,
      aText: teamA.gfPerGame.toFixed(2),
      bText: teamB.gfPerGame.toFixed(2),
    },
    {
      label: "Goals Against / Game",
      aVal: teamA.gaPerGame,
      bVal: teamB.gaPerGame,
      aText: teamA.gaPerGame.toFixed(2),
      bText: teamB.gaPerGame.toFixed(2),
      lowerIsBetter: true,
    },
    {
      label: "Power Play %",
      aVal: teamA.ppPct,
      bVal: teamB.ppPct,
      aText: `${teamA.ppPct.toFixed(1)}%`,
      bText: `${teamB.ppPct.toFixed(1)}%`,
    },
    {
      label: "Penalty Kill %",
      aVal: teamA.pkPct,
      bVal: teamB.pkPct,
      aText: `${teamA.pkPct.toFixed(1)}%`,
      bText: `${teamB.pkPct.toFixed(1)}%`,
    },
    {
      label: "Penalty Minutes / Game",
      aVal: teamA.pimPerGame,
      bVal: teamB.pimPerGame,
      aText: teamA.pimPerGame.toFixed(1),
      bText: teamB.pimPerGame.toFixed(1),
      lowerIsBetter: true,
    },
    {
      label: "Franc-Jeu Points",
      aVal: teamA.sportsmanship,
      bVal: teamB.sportsmanship,
      aText: `${teamA.sportsmanship}`,
      bText: `${teamB.sportsmanship}`,
    },
  ];

  return (
    <div className="space-y-5">
      {/* League Filter & Team Selectors */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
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
          <span className="text-xs text-slate-400">
            Select any two teams to compare season stats &amp; direct matchups
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
            <TeamAvatar name={teamA.name} logoUrl={teamA.logoUrl} size="md" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400">
                  Team A
                </span>
                <LeagueBadge league={teamA.league} />
              </div>
              <select
                value={teamA.id}
                onChange={(e) => setTeamAId(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm font-semibold text-slate-100 focus:border-sky-500 focus:outline-none"
              >
                {filteredTeams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {favorites.has(t.id) ? "★ " : ""}
                    {t.name} ({t.w}-{t.l}-{t.t})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const prevA = teamA.id;
              setTeamAId(teamB.id);
              setTeamBId(prevA);
            }}
            title="Swap teams"
            className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-slate-300 hover:border-sky-500 hover:text-sky-300 transition"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
            <TeamAvatar name={teamB.name} logoUrl={teamB.logoUrl} size="md" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">
                  Team B
                </span>
                <LeagueBadge league={teamB.league} />
              </div>
              <select
                value={teamB.id}
                onChange={(e) => setTeamBId(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm font-semibold text-slate-100 focus:border-indigo-500 focus:outline-none"
              >
                {filteredTeams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {favorites.has(t.id) ? "★ " : ""}
                    {t.name} ({t.w}-{t.l}-{t.t})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Season Series Banner */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <Swords className="h-4 w-4 text-sky-400" />
            Head-to-Head Season Series ({matchups.length}{" "}
            {matchups.length === 1 ? "game" : "games"})
          </h3>
          {matchups.length > 0 && (
            <div className="text-xs font-semibold text-slate-300 tabular-nums">
              Series Goals: <span className="text-sky-300">{series.aGoals}</span> –{" "}
              <span className="text-indigo-300">{series.bGoals}</span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 items-center gap-2 rounded-xl border border-slate-800/80 bg-slate-950/60 p-3 text-center mb-3">
          <button
            type="button"
            onClick={() => onSelectTeam(teamA.id)}
            className="text-left hover:text-sky-300 transition"
          >
            <div className="text-xs text-slate-400 truncate">{teamA.shortName}</div>
            <div className="text-2xl font-extrabold text-sky-400 tabular-nums">
              {series.aWins} <span className="text-xs font-medium text-slate-500">W</span>
            </div>
          </button>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-500">Ties</div>
            <div className="text-xl font-bold text-slate-300 tabular-nums">{series.ties}</div>
          </div>
          <button
            type="button"
            onClick={() => onSelectTeam(teamB.id)}
            className="text-right hover:text-indigo-300 transition"
          >
            <div className="text-xs text-slate-400 truncate">{teamB.shortName}</div>
            <div className="text-2xl font-extrabold text-indigo-400 tabular-nums">
              {series.bWins} <span className="text-xs font-medium text-slate-500">W</span>
            </div>
          </button>
        </div>

        {matchups.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-2">
            These two teams have not played each other yet this season.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {matchups.map((g) => {
              const awayName = g.awayTeamId === teamA.id ? teamA.shortName : teamB.shortName;
              const homeName = g.homeTeamId === teamA.id ? teamA.shortName : teamB.shortName;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onSelectGame(g)}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-left hover:border-sky-500/50 transition"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <Calendar className="h-3 w-3" />
                      <span>{g.date}</span>
                      <span className="font-mono text-slate-500">#{g.number}</span>
                    </div>
                    <div className="text-xs font-semibold text-slate-200 truncate mt-0.5">
                      {awayName} @ {homeName}
                    </div>
                  </div>
                  <div className="text-base font-extrabold tabular-nums text-sky-300 pl-3">
                    {g.hasOfficialStats ? `${g.awayScore} - ${g.homeScore}` : "TBD"}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Side-by-Side Stat Bars */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-3.5">
        <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
          <span className="text-sky-300 truncate max-w-[35%]">{teamA.shortName}</span>
          <span className="flex items-center gap-1.5">
            <Trophy className="h-3.5 w-3.5 text-amber-400" />
            Tale of the Tape
          </span>
          <span className="text-indigo-300 truncate max-w-[35%] text-right">
            {teamB.shortName}
          </span>
        </div>

        <div className="space-y-3">
          {metrics.map((m) => {
            const sum = Math.abs(m.aVal) + Math.abs(m.bVal);
            const aPct = sum > 0 ? (Math.abs(m.aVal) / sum) * 100 : 50;
            const aBetter = m.lowerIsBetter ? m.aVal < m.bVal : m.aVal > m.bVal;
            const bBetter = m.lowerIsBetter ? m.bVal < m.aVal : m.bVal > m.aVal;
            return (
              <div key={m.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span
                    className={`font-bold ${
                      aBetter ? "text-emerald-400" : "text-slate-300"
                    }`}
                  >
                    {m.aText}
                  </span>
                  <span className="text-[11px] text-slate-400">{m.label}</span>
                  <span
                    className={`font-bold ${
                      bBetter ? "text-emerald-400" : "text-slate-300"
                    }`}
                  >
                    {m.bText}
                  </span>
                </div>
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="bg-sky-500 transition-all duration-300"
                    style={{ width: `${aPct}%` }}
                  />
                  <div
                    className="bg-indigo-500 transition-all duration-300"
                    style={{ width: `${100 - aPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800/80 text-xs">
          <div>
            <div className="text-slate-400 mb-1">
              Record: <span className="text-slate-200 font-semibold">{teamA.w}-{teamA.l}-{teamA.t}</span> •
              Home {teamA.homeRecord} • Away {teamA.awayRecord}
            </div>
            <div className="flex items-center gap-1">
              <span className="text-slate-500">Last 5:</span>
              {teamA.last5.map((r, i) => (
                <span
                  key={i}
                  className={`inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold ${
                    r === "W"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : r === "L"
                        ? "bg-rose-500/20 text-rose-300"
                        : "bg-amber-500/20 text-amber-300"
                  }`}
                >
                  {r}
                </span>
              ))}
            </div>
          </div>
          <div className="text-right">
            <div className="text-slate-400 mb-1">
              Record: <span className="text-slate-200 font-semibold">{teamB.w}-{teamB.l}-{teamB.t}</span> •
              Home {teamB.homeRecord} • Away {teamB.awayRecord}
            </div>
            <div className="flex items-center justify-end gap-1">
              <span className="text-slate-500">Last 5:</span>
              {teamB.last5.map((r, i) => (
                <span
                  key={i}
                  className={`inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold ${
                    r === "W"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : r === "L"
                        ? "bg-rose-500/20 text-rose-300"
                        : "bg-amber-500/20 text-amber-300"
                  }`}
                >
                  {r}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Top Performers Side-by-Side */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          { team: teamA, skaters: topSkatersA, goalie: topGoalieA, accent: "text-sky-300" },
          { team: teamB, skaters: topSkatersB, goalie: topGoalieB, accent: "text-indigo-300" },
        ].map(({ team, skaters: topSk, goalie, accent }) => (
          <div
            key={team.id}
            className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h4 className={`text-xs font-bold uppercase tracking-wider ${accent}`}>
                {team.shortName} Top Performers
              </h4>
              <button
                type="button"
                onClick={() => onSelectTeam(team.id)}
                className="text-[11px] text-slate-400 hover:text-sky-300"
              >
                View Full Roster →
              </button>
            </div>
            <div className="divide-y divide-slate-800/70 text-xs">
              {topSk.map((s) => (
                <div key={s.participantId} className="py-2 flex items-center justify-between">
                  <span className="font-medium text-slate-200">
                    {s.number !== null ? `#${s.number} ` : ""}
                    {s.fullName}
                  </span>
                  <span className="tabular-nums text-slate-400">
                    <strong className="text-slate-100">{s.pts} PTS</strong> ({s.g}G, {s.a}A)
                  </span>
                </div>
              ))}
              {goalie && (
                <div className="pt-2 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
                    <Shield className="h-3.5 w-3.5 text-emerald-400" />
                    {goalie.number !== null ? `#${goalie.number} ` : ""}
                    {goalie.fullName}
                  </span>
                  <span className="tabular-nums text-slate-400">
                    {goalie.w}-{goalie.l}-{goalie.t} •{" "}
                    <strong className="text-emerald-300">{goalie.gaa.toFixed(2)} GAA</strong>
                  </span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
