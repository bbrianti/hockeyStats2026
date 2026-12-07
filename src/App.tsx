import { useEffect, useMemo, useState } from "react";
import { Calendar, Download, Flame, Star, Swords, Trophy, Users } from "lucide-react";
import { GameModal } from "./components/GameModal";
import { GamesView } from "./components/GamesView";
import { HeadToHeadView } from "./components/HeadToHeadView";
import { LeadersView } from "./components/LeadersView";
import { StandingsView } from "./components/StandingsView";
import { TeamDetailView } from "./components/TeamDetailView";
import type { DivisionDataset, GameRecord, LeagueFilter, Manifest } from "./types";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const FAVORITES_STORAGE_KEY = "rinkpulse:favorite-teams:v1";

type MainTab = "standings" | "leaders" | "games" | "compare";

function loadFavorites(): Set<number> {
  try {
    const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((x) => typeof x === "number"));
    }
  } catch {
    // Ignore storage read errors
  }
  return new Set();
}

export function App() {
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [activeDivisionId, setActiveDivisionId] = useState<string>("");
  const [datasetCache, setDatasetCache] = useState<Record<string, DivisionDataset>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<MainTab>("standings");
  const [activeLeague, setActiveLeague] = useState<LeagueFilter>("ALL");
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);
  const [selectedGame, setSelectedGame] = useState<GameRecord | null>(null);
  const [favorites, setFavorites] = useState<Set<number>>(() => loadFavorites());
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstallPrompt(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function handleInstallApp() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === "accepted") setInstallPrompt(null);
  }

  // Persist favorite teams in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify([...favorites]));
    } catch {
      // Ignore storage write errors
    }
  }, [favorites]);

  // Load manifest on startup
  useEffect(() => {
    let cancelled = false;
    fetch(`${import.meta.env.BASE_URL}data/manifest.json`, { cache: "no-cache" })
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load manifest (${res.status})`);
        return res.json() as Promise<Manifest>;
      })
      .then((data) => {
        if (cancelled) return;
        setManifest(data);
        if (data.divisions.length > 0) {
          setActiveDivisionId(data.divisions[0].id);
        } else {
          setLoading(false);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setError(err.message);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Load selected division dataset lazily and cache it in memory
  useEffect(() => {
    if (!activeDivisionId) return;
    if (datasetCache[activeDivisionId]) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    const cacheKey = manifest?.generatedAt ? `?v=${encodeURIComponent(manifest.generatedAt)}` : "";
    fetch(`${import.meta.env.BASE_URL}data/division_${activeDivisionId}.json${cacheKey}`)
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load division ${activeDivisionId}`);
        return res.json() as Promise<DivisionDataset>;
      })
      .then((data) => {
        if (cancelled) return;
        setDatasetCache((prev) => ({ ...prev, [activeDivisionId]: data }));
        setLoading(false);
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setError(err.message);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeDivisionId, datasetCache]);

  const activeData = activeDivisionId ? datasetCache[activeDivisionId] : undefined;

  const teamsById = useMemo(() => {
    const map = new Map<number, DivisionDataset["teams"][number]>();
    if (activeData) {
      for (const t of activeData.teams) map.set(t.id, t);
    }
    return map;
  }, [activeData]);

  const rankById = useMemo(() => {
    const map = new Map<number, number>();
    if (activeData) {
      activeData.teams.forEach((t, idx) => map.set(t.id, idx + 1));
    }
    return map;
  }, [activeData]);

  const leagueRankInfo = useMemo(() => {
    const map = new Map<number, { rank: number; total: number }>();
    if (!activeData) return map;
    const totals = new Map<string, number>();
    for (const t of activeData.teams) {
      totals.set(t.league, (totals.get(t.league) ?? 0) + 1);
    }
    const counts = new Map<string, number>();
    for (const t of activeData.teams) {
      const rank = (counts.get(t.league) ?? 0) + 1;
      counts.set(t.league, rank);
      map.set(t.id, { rank, total: totals.get(t.league) ?? rank });
    }
    return map;
  }, [activeData]);

  const activeFavoriteTeams = useMemo(() => {
    if (!activeData) return [];
    return activeData.teams.filter((t) => favorites.has(t.id));
  }, [activeData, favorites]);

  function toggleFavorite(teamId: number) {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(teamId)) next.delete(teamId);
      else next.add(teamId);
      return next;
    });
  }

  function handleSelectDivision(id: string) {
    setActiveDivisionId(id);
    setSelectedTeamId(null);
    setSelectedGame(null);
  }

  function handleSelectTeam(teamId: number) {
    setSelectedTeamId(teamId);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const selectedTeam = selectedTeamId !== null ? teamsById.get(selectedTeamId) ?? null : null;

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-indigo-600 text-slate-950 shadow-lg shadow-sky-500/20">
                <Flame className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-extrabold tracking-tight text-white">
                    RinkPulse
                  </span>
                  {activeData && (
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-sky-300">
                      {activeData.division.seasonId}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400">
                  Division &amp; Team Hockey Analytics
                  {activeData?.division.lastGameDate
                    ? ` • Updated through ${activeData.division.lastGameDate}`
                    : ""}
                </p>
              </div>
            </div>

            {/* Division Switcher + Install App */}
            <div className="flex flex-wrap items-center gap-2">
              {installPrompt && (
                <button
                  type="button"
                  onClick={handleInstallApp}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-300 hover:bg-sky-500/25 transition"
                >
                  <Download className="h-3.5 w-3.5" />
                  Install App
                </button>
              )}
              {manifest && manifest.divisions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-900 p-1 border border-slate-800">
                  {manifest.divisions.map((div) => {
                    const isActive = div.id === activeDivisionId;
                    return (
                      <button
                        key={div.id}
                        type="button"
                        onClick={() => handleSelectDivision(div.id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                          isActive
                            ? "bg-sky-500 text-slate-950 shadow-sm"
                            : "text-slate-300 hover:text-white hover:bg-slate-800"
                        }`}
                      >
                        {div.categoryName}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Navigation Tabs + Favorite Team Quick Chips */}
          {activeData && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <nav className="flex items-center gap-1">
                {(
                  [
                    ["standings", "Standings", Trophy],
                    ["leaders", "Player Leaders", Users],
                    ["games", "Games & Scores", Calendar],
                    ["compare", "Head-to-Head", Swords],
                  ] as const
                ).map(([key, label, Icon]) => {
                  const isCurrent = selectedTeam === null && activeTab === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setSelectedTeamId(null);
                        setActiveTab(key);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-semibold transition ${
                        isCurrent
                          ? "bg-slate-800 text-sky-300 ring-1 ring-slate-700"
                          : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {label}
                    </button>
                  );
                })}
              </nav>

              {/* Quick-jump pills for favorite teams in this division */}
              {activeFavoriteTeams.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
                  <span className="text-[11px] text-slate-500 hidden sm:inline">Quick Jump:</span>
                  {activeFavoriteTeams.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleSelectTeam(t.id)}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition ${
                        selectedTeam?.id === t.id
                          ? "border-sky-400 bg-sky-500/20 text-sky-200"
                          : "border-amber-500/30 bg-amber-500/10 text-amber-200 hover:border-amber-400/60"
                      }`}
                    >
                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                      {t.shortName}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 py-6">
        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
            Error loading hockey stats: {error}
          </div>
        )}

        {loading && !activeData && (
          <div className="py-20 text-center text-sm text-slate-400">
            Loading division statistics...
          </div>
        )}

        {activeData && selectedTeam && (
          <TeamDetailView
            team={selectedTeam}
            leagueRank={leagueRankInfo.get(selectedTeam.id)?.rank ?? 1}
            leagueTotal={leagueRankInfo.get(selectedTeam.id)?.total ?? 1}
            rank={rankById.get(selectedTeam.id) ?? 1}
            totalTeams={activeData.teams.length}
            skaters={activeData.skaters}
            goalies={activeData.goalies}
            games={activeData.games}
            teamsById={teamsById}
            isFavorite={favorites.has(selectedTeam.id)}
            onToggleFavorite={toggleFavorite}
            onBack={() => setSelectedTeamId(null)}
            onSelectGame={setSelectedGame}
            onSelectTeam={handleSelectTeam}
          />
        )}

        {activeData && !selectedTeam && activeTab === "standings" && (
          <StandingsView
            teams={activeData.teams}
            favorites={favorites}
            activeLeague={activeLeague}
            onChangeLeague={setActiveLeague}
            onToggleFavorite={toggleFavorite}
            onSelectTeam={handleSelectTeam}
          />
        )}

        {activeData && !selectedTeam && activeTab === "leaders" && (
          <LeadersView
            skaters={activeData.skaters}
            goalies={activeData.goalies}
            teams={activeData.teams}
            favorites={favorites}
            activeLeague={activeLeague}
            onChangeLeague={setActiveLeague}
            onSelectTeam={handleSelectTeam}
          />
        )}

        {activeData && !selectedTeam && activeTab === "games" && (
          <GamesView
            games={activeData.games}
            teams={activeData.teams}
            teamsById={teamsById}
            favorites={favorites}
            activeLeague={activeLeague}
            onChangeLeague={setActiveLeague}
            onSelectGame={setSelectedGame}
            onSelectTeam={handleSelectTeam}
          />
        )}

        {activeData && !selectedTeam && activeTab === "compare" && (
          <HeadToHeadView
            teams={activeData.teams}
            skaters={activeData.skaters}
            goalies={activeData.goalies}
            games={activeData.games}
            favorites={favorites}
            activeLeague={activeLeague}
            onChangeLeague={setActiveLeague}
            onSelectGame={setSelectedGame}
            onSelectTeam={handleSelectTeam}
          />
        )}
      </main>

      <footer className="border-t border-slate-900 py-4 text-center text-xs text-slate-500">
        {activeData
          ? `${activeData.division.categoryName} (${activeData.division.playedCount}/${activeData.division.gameCount} games scored • ${activeData.division.skaterCount} skaters • ${activeData.division.goalieCount} goalies)`
          : "RinkPulse Hockey Stats"}
      </footer>

      <GameModal
        game={selectedGame}
        teamsById={teamsById}
        onClose={() => setSelectedGame(null)}
        onSelectTeam={handleSelectTeam}
      />
    </div>
  );
}

export default App;
