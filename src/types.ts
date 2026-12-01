export type LeagueCode = "CHL" | "EHL" | "LHTO" | "OTHER";
export type LeagueFilter = "ALL" | "CHL" | "EHL" | "LHTO";

export interface DivisionSummary {
  id: string;
  name: string;
  categoryName: string;
  seasonId: string;
  folder: string;
  gameCount: number;
  playedCount: number;
  teamCount: number;
  skaterCount: number;
  goalieCount: number;
  lastGameDate: string;
}

export interface Manifest {
  generatedAt: string;
  divisions: DivisionSummary[];
}

export interface TeamStanding {
  id: number;
  name: string;
  shortName: string;
  league: LeagueCode;
  logoUrl: string | null;
  homeColor: string | null;
  awayColor: string | null;
  gp: number;
  w: number;
  l: number;
  t: number;
  pts: number;
  sportsmanship: number;
  totalPts: number;
  ptsPct: number;
  gf: number;
  ga: number;
  diff: number;
  gfPerGame: number;
  gaPerGame: number;
  ppg: number;
  ppo: number;
  ppPct: number;
  pk: number;
  pko: number;
  pkPct: number;
  pim: number;
  pimPerGame: number;
  homeRecord: string;
  awayRecord: string;
  streak: string;
  last5: string[];
}

export interface SkaterStat {
  participantId: number;
  teamId: number;
  teamName: string;
  league: LeagueCode;
  fullName: string;
  number: number | null;
  positions: string[];
  isCaptain: boolean;
  isAlternate: boolean;
  isAffiliate: boolean;
  gp: number;
  g: number;
  a: number;
  pts: number;
  ptsPerGame: number;
  ppg: number;
  ppa: number;
  ppp: number;
  shg: number;
  sha: number;
  shp: number;
  gwg: number;
  pim: number;
  penalties: number;
}

export interface GoalieStat {
  participantId: number;
  teamId: number;
  teamName: string;
  league: LeagueCode;
  fullName: string;
  number: number | null;
  gp: number;
  gs: number;
  w: number;
  l: number;
  t: number;
  min: number;
  ga: number;
  so: number;
  gaa: number;
  gaPerGame: number;
}

export interface GoalEvent {
  period: string;
  clock: string;
  teamId: number;
  scorerName: string;
  scorerNumber: number | null;
  scorerId: number | null;
  assists: {
    participantId: number | null;
    fullName: string;
    number: number | null;
  }[];
  isPowerplay: boolean;
  isShorthanded: boolean;
  isEmptyNet: boolean;
  isPenaltyShot: boolean;
}

export interface PenaltyEvent {
  period: string;
  clock: string;
  teamId: number;
  playerName: string;
  playerNumber: number | null;
  infraction: string;
  duration: string;
  isBench: boolean;
}

export interface GameGoalieSummary {
  teamId: number;
  participantId: number;
  fullName: string;
  number: number | null;
  starter: boolean;
  result: string | null;
  minutesPlayed: number;
  goalAgainst: number;
  shutout: boolean;
}

export interface LineupPlayer {
  participantId: number | null;
  fullName: string;
  number: number | null;
  positions: string[];
  isCaptain: boolean;
  isAlternate: boolean;
  isAffiliate: boolean;
}

export interface GameRecord {
  id: number;
  number: string;
  date: string;
  startTime: string | null;
  venue: string;
  surface: string;
  city: string;
  isApproved: boolean;
  isCertified: boolean;
  hasOfficialStats: boolean;
  homeTeamId: number;
  awayTeamId: number;
  homeLeague: LeagueCode;
  awayLeague: LeagueCode;
  homeScore: number | null;
  awayScore: number | null;
  homeResult: string | null;
  awayResult: string | null;
  homePim: number;
  awayPim: number;
  homePpg: number;
  homePpo: number;
  awayPpg: number;
  awayPpo: number;
  homeSportsmanship: number | null;
  awaySportsmanship: number | null;
  periodScores: Record<string, { home: number; away: number }>;
  goals: GoalEvent[];
  penalties: PenaltyEvent[];
  goalies: GameGoalieSummary[];
  lineups: {
    home: LineupPlayer[];
    away: LineupPlayer[];
  };
}

export interface DivisionDataset {
  division: DivisionSummary;
  teams: TeamStanding[];
  skaters: SkaterStat[];
  goalies: GoalieStat[];
  games: GameRecord[];
}
