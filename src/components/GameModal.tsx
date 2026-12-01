import { useEffect } from "react";
import { Calendar, MapPin, X } from "lucide-react";
import type { GameRecord, TeamStanding } from "../types";
import { TeamAvatar } from "./TeamAvatar";

interface GameModalProps {
  game: GameRecord | null;
  teamsById: Map<number, TeamStanding>;
  onClose: () => void;
  onSelectTeam: (teamId: number) => void;
}

export function GameModal({ game, teamsById, onClose, onSelectTeam }: GameModalProps) {
  useEffect(() => {
    if (!game) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [game, onClose]);

  if (!game) return null;

  const away = teamsById.get(game.awayTeamId);
  const home = teamsById.get(game.homeTeamId);
  const awayName = away?.name ?? `Team #${game.awayTeamId}`;
  const homeName = home?.name ?? `Team #${game.homeTeamId}`;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-700/80 bg-slate-900 shadow-2xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-800 bg-slate-900/95 backdrop-blur px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
            <span className="font-mono font-semibold text-sky-300">Game #{game.number}</span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              {game.date}
            </span>
            {game.venue && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {game.venue} {game.surface ? `(${game.surface})` : ""}
              </span>
            )}
            {!game.hasOfficialStats && (
              <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                Awaiting Official Box Score
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-6">
          {/* Scoreboard */}
          <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <button
              type="button"
              onClick={() => {
                onClose();
                onSelectTeam(game.awayTeamId);
              }}
              className="flex items-center gap-3 text-left hover:text-sky-300 transition"
            >
              <TeamAvatar name={awayName} logoUrl={away?.logoUrl} size="lg" />
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400">Away</div>
                <div className="font-bold text-slate-100">{awayName}</div>
                {away && (
                  <div className="text-xs text-slate-400">
                    {away.w}-{away.l}-{away.t}
                  </div>
                )}
              </div>
            </button>

            <div className="text-center tabular-nums">
              {game.hasOfficialStats ? (
                <div className="flex items-center justify-center gap-4">
                  <span
                    className={`text-4xl font-extrabold ${
                      game.awayResult === "win" ? "text-emerald-400" : "text-slate-100"
                    }`}
                  >
                    {game.awayScore}
                  </span>
                  <span className="text-slate-600 text-2xl font-light">-</span>
                  <span
                    className={`text-4xl font-extrabold ${
                      game.homeResult === "win" ? "text-emerald-400" : "text-slate-100"
                    }`}
                  >
                    {game.homeScore}
                  </span>
                </div>
              ) : (
                <div className="text-sm font-semibold text-amber-300">Pending Final</div>
              )}
              <div className="mt-2 text-[11px] text-slate-400">
                {game.isApproved ? "Official / Approved" : "Unofficial"}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onSelectTeam(game.homeTeamId);
              }}
              className="flex items-center sm:flex-row-reverse gap-3 text-left sm:text-right hover:text-sky-300 transition"
            >
              <TeamAvatar name={homeName} logoUrl={home?.logoUrl} size="lg" />
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400">Home</div>
                <div className="font-bold text-slate-100">{homeName}</div>
                {home && (
                  <div className="text-xs text-slate-400">
                    {home.w}-{home.l}-{home.t}
                  </div>
                )}
              </div>
            </button>
          </div>

          {game.hasOfficialStats && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Period Breakdown */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                  Scoring by Period
                </h3>
                <table className="w-full text-sm tabular-nums">
                  <thead className="text-xs text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-1.5 text-left">Team</th>
                      <th className="py-1.5 text-center">1st</th>
                      <th className="py-1.5 text-center">2nd</th>
                      <th className="py-1.5 text-center">3rd</th>
                      <th className="py-1.5 text-right">Final</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    <tr>
                      <td className="py-2 font-medium text-slate-200">{awayName}</td>
                      <td className="py-2 text-center text-slate-300">
                        {game.periodScores["1"]?.away ?? 0}
                      </td>
                      <td className="py-2 text-center text-slate-300">
                        {game.periodScores["2"]?.away ?? 0}
                      </td>
                      <td className="py-2 text-center text-slate-300">
                        {game.periodScores["3"]?.away ?? 0}
                      </td>
                      <td className="py-2 text-right font-bold text-sky-300">
                        {game.awayScore}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 font-medium text-slate-200">{homeName}</td>
                      <td className="py-2 text-center text-slate-300">
                        {game.periodScores["1"]?.home ?? 0}
                      </td>
                      <td className="py-2 text-center text-slate-300">
                        {game.periodScores["2"]?.home ?? 0}
                      </td>
                      <td className="py-2 text-center text-slate-300">
                        {game.periodScores["3"]?.home ?? 0}
                      </td>
                      <td className="py-2 text-right font-bold text-sky-300">
                        {game.homeScore}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Team Stats Comparison */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                  Team Summary
                </h3>
                <div className="space-y-2.5 text-sm tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-slate-200 font-medium">
                      {game.awayPpg}/{game.awayPpo}
                    </span>
                    <span className="text-xs text-slate-400 uppercase">Power Play</span>
                    <span className="text-slate-200 font-medium">
                      {game.homePpg}/{game.homePpo}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-200 font-medium">{game.awayPim} min</span>
                    <span className="text-xs text-slate-400 uppercase">Penalty Minutes</span>
                    <span className="text-slate-200 font-medium">{game.homePim} min</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-200 font-medium">
                      {game.awaySportsmanship ?? "-"}
                    </span>
                    <span className="text-xs text-slate-400 uppercase">Franc-Jeu</span>
                    <span className="text-slate-200 font-medium">
                      {game.homeSportsmanship ?? "-"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Scoring Summary */}
          {game.goals.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                Scoring Summary
              </h3>
              <div className="divide-y divide-slate-800/70 text-sm">
                {game.goals.map((gl, idx) => {
                  const tName = teamsById.get(gl.teamId)?.name ?? "Team";
                  return (
                    <div
                      key={idx}
                      className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                    >
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-xs text-sky-300">
                          P{gl.period} {gl.clock}
                        </span>
                        <span className="text-xs font-semibold text-slate-400">{tName}</span>
                        <span className="font-semibold text-slate-100">
                          {gl.scorerNumber !== null ? `#${gl.scorerNumber} ` : ""}
                          {gl.scorerName}
                        </span>
                        {gl.isPowerplay && (
                          <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                            PP
                          </span>
                        )}
                        {gl.isShorthanded && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                            SH
                          </span>
                        )}
                        {gl.isEmptyNet && (
                          <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                            EN
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400">
                        {gl.assists.length > 0
                          ? `Assists: ${gl.assists
                              .map((a) => `${a.number !== null ? `#${a.number} ` : ""}${a.fullName}`)
                              .join(", ")}`
                          : "Unassisted"}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Penalties */}
          {game.penalties.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                Penalties
              </h3>
              <div className="divide-y divide-slate-800/70 text-sm">
                {game.penalties.map((p, idx) => {
                  const tName = teamsById.get(p.teamId)?.name ?? "Team";
                  return (
                    <div
                      key={idx}
                      className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                    >
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-xs text-rose-300">
                          P{p.period} {p.clock}
                        </span>
                        <span className="text-xs font-semibold text-slate-400">{tName}</span>
                        <span className="font-medium text-slate-200">
                          {p.playerNumber !== null ? `#${p.playerNumber} ` : ""}
                          {p.playerName}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400">
                        {p.infraction} ({p.duration})
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Goalies & Lineups */}
          {(game.lineups.away.length > 0 || game.lineups.home.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { label: `Away Roster — ${awayName}`, list: game.lineups.away },
                { label: `Home Roster — ${homeName}`, list: game.lineups.home },
              ].map((side) => (
                <div
                  key={side.label}
                  className="rounded-xl border border-slate-800 bg-slate-950/40 p-4"
                >
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
                    {side.label}
                  </h3>
                  <div className="grid grid-cols-1 gap-1 text-xs">
                    {side.list.map((pl, idx) => (
                      <div
                        key={`${pl.participantId}-${idx}`}
                        className="flex items-center justify-between py-1 border-b border-slate-800/40 last:border-0"
                      >
                        <div className="flex items-center gap-2">
                          <span className="w-7 font-mono text-slate-400">
                            {pl.number !== null ? `#${pl.number}` : "--"}
                          </span>
                          <span className="text-slate-200">{pl.fullName}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-400">
                          {pl.isCaptain && <span className="text-amber-300 font-bold">C</span>}
                          {pl.isAlternate && !pl.isCaptain && (
                            <span className="text-slate-300 font-bold">A</span>
                          )}
                          <span>{pl.positions.join("/") || ""}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
