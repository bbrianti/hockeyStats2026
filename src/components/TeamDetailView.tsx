import { useMemo, useState } from "react";
import { ArrowLeft, Calendar, Shield, Star, Users } from "lucide-react";
import type { GameRecord, GoalieStat, SkaterStat, TeamStanding } from "../types";
import { TeamAvatar } from "./TeamAvatar";
import { LeagueBadge } from "./LeagueBadge";

interface TeamDetailViewProps {
  team: TeamStanding;
  leagueRank: number;
  leagueTotal: number;
  rank: number;
  totalTeams: number;
  skaters: SkaterStat[];
  goalies: GoalieStat[];
  games: GameRecord[];
  teamsById: Map<number, TeamStanding>;
  isFavorite: boolean;
  onToggleFavorite: (teamId: number) => void;
  onBack: () => void;
  onSelectGame: (game: GameRecord) => void;
  onSelectTeam: (teamId: number) => void;
}

export function TeamDetailView({
  team,
  leagueRank,
  leagueTotal,
  rank,
  totalTeams,
  skaters,
  goalies,
  games,
  teamsById,
  isFavorite,
  onToggleFavorite,
  onBack,
  onSelectGame,
  onSelectTeam,
}: TeamDetailViewProps) {
  const [tab, setTab] = useState<"roster" | "games">("roster");

  const teamSkaters = useMemo(
    () =>
      skaters
        .filter((s) => s.teamId === team.id)
        .sort((a, b) => b.pts - a.pts || b.g - a.g || a.fullName.localeCompare(b.fullName)),
    [skaters, team.id],
  );

  const teamGoalies = useMemo(
    () =>
      goalies
        .filter((g) => g.teamId === team.id)
        .sort((a, b) => b.gp - a.gp || a.gaPerGame - b.gaPerGame),
    [goalies, team.id],
  );

  const teamGames = useMemo(
    () => games.filter((g) => g.homeTeamId === team.id || g.awayTeamId === team.id),
    [games, team.id],
  );

  const chronologicalPlayed = useMemo(
    () => [...teamGames].filter((g) => g.hasOfficialStats).reverse(),
    [teamGames],
  );

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 hover:text-sky-300 transition"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Division Standings
      </button>

      {/* Hero Header */}
      <div className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 p-5 sm:p-6 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <TeamAvatar name={team.name} logoUrl={team.logoUrl} size="lg" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                  {team.name}
                </h1>
                <LeagueBadge league={team.league} />
                <span className="rounded-full bg-sky-500/15 border border-sky-500/30 px-2.5 py-0.5 text-xs font-semibold text-sky-300">
                  #{leagueRank} of {leagueTotal} in {team.league}
                </span>
                <span className="rounded-full bg-slate-800 border border-slate-700 px-2.5 py-0.5 text-xs font-medium text-slate-300">
                  #{rank} of {totalTeams} Regional
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-400">
                Record:{" "}
                <span className="font-semibold text-slate-200">
                  {team.w}-{team.l}-{team.t}
                </span>{" "}
                • {team.pts} Game Pts + {team.sportsmanship} FJ ={" "}
                <span className="font-bold text-sky-300">{team.totalPts} Total Pts</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onToggleFavorite(team.id)}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition self-start sm:self-auto ${
              isFavorite
                ? "border-amber-500/50 bg-amber-500/15 text-amber-300"
                : "border-slate-700 bg-slate-800/80 text-slate-200 hover:border-slate-600"
            }`}
          >
            <Star
              className={`h-4 w-4 ${
                isFavorite ? "fill-amber-400 text-amber-400" : "text-slate-400"
              }`}
            />
            {isFavorite ? "Favorited" : "Add to Favorites"}
          </button>
        </div>

        {/* Stat Cards */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 tabular-nums">
          {[
            { label: "Goals For / Game", value: `${team.gf} (${team.gfPerGame})` },
            { label: "Goals Against / G", value: `${team.ga} (${team.gaPerGame})` },
            {
              label: "Goal Diff",
              value: team.diff > 0 ? `+${team.diff}` : String(team.diff),
              accent:
                team.diff > 0
                  ? "text-emerald-400"
                  : team.diff < 0
                    ? "text-rose-400"
                    : "text-slate-200",
            },
            { label: "Power Play", value: `${team.ppPct}% (${team.ppg}/${team.ppo})` },
            { label: "Penalty Kill", value: `${team.pkPct}% (${team.pk}/${team.pko})` },
            {
              label: "Home / Away",
              value: `${team.homeRecord} / ${team.awayRecord}`,
            },
          ].map((card) => (
            <div
              key={card.label}
              className="rounded-xl border border-slate-800/80 bg-slate-950/60 px-3.5 py-2.5"
            >
              <div className="text-[11px] text-slate-400">{card.label}</div>
              <div className={`mt-0.5 text-sm font-bold ${card.accent ?? "text-slate-100"}`}>
                {card.value}
              </div>
            </div>
          ))}
        </div>

        {/* Goal Margin Timeline Strip */}
        {chronologicalPlayed.length > 0 && (
          <div className="mt-5 pt-4 border-t border-slate-800/80">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span>Season Game-by-Game Margin (oldest → newest)</span>
              <span>Streak: {team.streak}</span>
            </div>
            <div className="flex items-end gap-1.5 h-12 overflow-x-auto pb-1">
              {chronologicalPlayed.map((g) => {
                const isHome = g.homeTeamId === team.id;
                const myScore = isHome ? (g.homeScore ?? 0) : (g.awayScore ?? 0);
                const oppScore = isHome ? (g.awayScore ?? 0) : (g.homeScore ?? 0);
                const diff = myScore - oppScore;
                const oppName =
                  teamsById.get(isHome ? g.awayTeamId : g.homeTeamId)?.name ?? "Opponent";
                const heightPx = Math.min(40, Math.max(10, Math.abs(diff) * 5 + 10));
                const color =
                  diff > 0
                    ? "bg-emerald-500/80 hover:bg-emerald-400"
                    : diff < 0
                      ? "bg-rose-500/80 hover:bg-rose-400"
                      : "bg-slate-500/80 hover:bg-slate-400";
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onSelectGame(g)}
                    title={`${g.date}: ${myScore}-${oppScore} vs ${oppName}`}
                    style={{ height: `${heightPx}px` }}
                    className={`w-4 sm:w-5 shrink-0 rounded-t transition ${color}`}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Sub-navigation */}
      <div className="inline-flex rounded-xl bg-slate-900 p-1 border border-slate-800">
        <button
          type="button"
          onClick={() => setTab("roster")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            tab === "roster" ? "bg-sky-500 text-slate-950" : "text-slate-300 hover:text-white"
          }`}
        >
          <Users className="h-4 w-4" />
          Roster &amp; Player Stats ({teamSkaters.length + teamGoalies.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("games")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            tab === "games" ? "bg-sky-500 text-slate-950" : "text-slate-300 hover:text-white"
          }`}
        >
          <Calendar className="h-4 w-4" />
          Game Log ({teamGames.length})
        </button>
      </div>

      {tab === "roster" ? (
        <div className="space-y-6">
          {/* Skaters */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 overflow-hidden">
            <div className="border-b border-slate-800 px-4 py-3 flex items-center gap-2">
              <Users className="h-4 w-4 text-sky-400" />
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
                Skaters ({teamSkaters.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-slate-950/70 text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 pl-4 pr-2">#</th>
                    <th className="py-2.5 px-3">Player</th>
                    <th className="py-2.5 px-2 text-center">Pos</th>
                    <th className="py-2.5 px-2.5 text-right">GP</th>
                    <th className="py-2.5 px-2.5 text-right">G</th>
                    <th className="py-2.5 px-2.5 text-right">A</th>
                    <th className="py-2.5 px-2.5 text-right text-sky-300">PTS</th>
                    <th className="py-2.5 px-2.5 text-right">P/GP</th>
                    <th className="py-2.5 px-2.5 text-right">PPG</th>
                    <th className="py-2.5 px-2.5 text-right">SHG</th>
                    <th className="py-2.5 px-2.5 text-right">GWG</th>
                    <th className="py-2.5 pl-2.5 pr-4 text-right">PIM</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 tabular-nums">
                  {teamSkaters.map((s) => (
                    <tr key={s.participantId} className="hover:bg-slate-800/40">
                      <td className="py-2.5 pl-4 pr-2 font-mono text-xs text-slate-400">
                        {s.number !== null ? `#${s.number}` : "--"}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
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
            </div>
          </div>

          {/* Goalies */}
          {teamGoalies.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 overflow-hidden">
              <div className="border-b border-slate-800 px-4 py-3 flex items-center gap-2">
                <Shield className="h-4 w-4 text-emerald-400" />
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
                  Goalies ({teamGoalies.length})
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm whitespace-nowrap">
                  <thead className="bg-slate-950/70 text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-2.5 pl-4 pr-2">#</th>
                      <th className="py-2.5 px-3">Goalie</th>
                      <th className="py-2.5 px-2.5 text-right">GP</th>
                      <th className="py-2.5 px-2.5 text-right">GS</th>
                      <th className="py-2.5 px-2.5 text-right">W</th>
                      <th className="py-2.5 px-2.5 text-right">L</th>
                      <th className="py-2.5 px-2.5 text-right">T</th>
                      <th className="py-2.5 px-2.5 text-right">GA</th>
                      <th className="py-2.5 px-2.5 text-right text-sky-300">GA/G</th>
                      <th className="py-2.5 px-2.5 text-right">GAA (60m)</th>
                      <th className="py-2.5 px-2.5 text-right">SO</th>
                      <th className="py-2.5 pl-2.5 pr-4 text-right">MIN</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 tabular-nums">
                    {teamGoalies.map((g) => (
                      <tr key={g.participantId} className="hover:bg-slate-800/40">
                        <td className="py-2.5 pl-4 pr-2 font-mono text-xs text-slate-400">
                          {g.number !== null ? `#${g.number}` : "--"}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-100">{g.fullName}</td>
                        <td className="py-2.5 px-2.5 text-right text-slate-300">{g.gp}</td>
                        <td className="py-2.5 px-2.5 text-right text-slate-400">{g.gs}</td>
                        <td className="py-2.5 px-2.5 text-right font-semibold text-emerald-300">
                          {g.w}
                        </td>
                        <td className="py-2.5 px-2.5 text-right text-slate-300">{g.l}</td>
                        <td className="py-2.5 px-2.5 text-right text-slate-300">{g.t}</td>
                        <td className="py-2.5 px-2.5 text-right text-slate-300">{g.ga}</td>
                        <td className="py-2.5 px-2.5 text-right font-bold text-sky-300">
                          {g.gaPerGame.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-2.5 text-right text-slate-300">
                          {g.gaa.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-2.5 text-right text-amber-300">{g.so}</td>
                        <td className="py-2.5 pl-2.5 pr-4 text-right text-slate-400">
                          {g.min.toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-slate-950/70 text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2.5 pl-4 pr-3">Date</th>
                  <th className="py-2.5 px-2">H/A</th>
                  <th className="py-2.5 px-3">Opponent</th>
                  <th className="py-2.5 px-3 text-center">Result</th>
                  <th className="py-2.5 px-3 text-right">PIM</th>
                  <th className="py-2.5 px-3 text-right">PP</th>
                  <th className="py-2.5 pl-3 pr-4 text-right hidden md:table-cell">Arena</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 tabular-nums">
                {teamGames.map((g) => {
                  const isHome = g.homeTeamId === team.id;
                  const oppId = isHome ? g.awayTeamId : g.homeTeamId;
                  const opp = teamsById.get(oppId);
                  const myScore = isHome ? g.homeScore : g.awayScore;
                  const oppScore = isHome ? g.awayScore : g.homeScore;
                  const res = isHome ? g.homeResult : g.awayResult;
                  const pim = isHome ? g.homePim : g.awayPim;
                  const ppg = isHome ? g.homePpg : g.awayPpg;
                  const ppo = isHome ? g.homePpo : g.awayPpo;

                  return (
                    <tr
                      key={g.id}
                      onClick={() => onSelectGame(g)}
                      className="cursor-pointer hover:bg-slate-800/60 transition"
                    >
                      <td className="py-2.5 pl-4 pr-3 text-slate-300 font-mono text-xs">
                        {g.date}
                      </td>
                      <td className="py-2.5 px-2 text-xs text-slate-400">
                        {isHome ? "vs" : "@"}
                      </td>
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectTeam(oppId);
                          }}
                          className="inline-flex items-center gap-2 font-medium text-slate-100 hover:text-sky-300"
                        >
                          <TeamAvatar
                            name={opp?.name ?? `Team ${oppId}`}
                            logoUrl={opp?.logoUrl}
                            size="sm"
                          />
                          <span>{opp?.name ?? `Team #${oppId}`}</span>
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {g.hasOfficialStats ? (
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-bold ${
                              res === "win"
                                ? "bg-emerald-500/20 text-emerald-300"
                                : res === "loss"
                                  ? "bg-rose-500/20 text-rose-300"
                                  : "bg-slate-700/60 text-slate-200"
                            }`}
                          >
                            {res === "win" ? "W" : res === "loss" ? "L" : "T"} {myScore}-{oppScore}
                          </span>
                        ) : (
                          <span className="text-xs text-amber-300">Pending</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-400">{pim}</td>
                      <td className="py-2.5 px-3 text-right text-slate-300">
                        {ppg}/{ppo}
                      </td>
                      <td className="py-2.5 pl-3 pr-4 text-right text-xs text-slate-400 hidden md:table-cell">
                        {g.venue || "-"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
