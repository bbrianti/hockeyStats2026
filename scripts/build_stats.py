"""Aggregate raw Spordle game JSON folders into static frontend datasets.

Reads all `schedule_*_json/*.json` directories in the project root, strips
sensitive participant/team identifiers (HCRId, externalId, payReferenceId),
and writes compact JSON files to `public/data/`.
"""

import argparse
from collections import defaultdict
from datetime import datetime, timezone
import glob
import json
import os
import re


# Hockey Lac St-Louis sub-regional league mapping by Minor Hockey Association officeId
OFFICE_TO_LEAGUE: dict[int, str] = {
    # CHL (Central Hockey League)
    5914: "CHL",  # AHM Île-Perrot
    5916: "CHL",  # AHM Vaudreuil-Dorion
    5921: "CHL",  # AHM Lakeshore (LMHF)
    5922: "CHL",  # AHM Pierrefonds
    5924: "CHL",  # Dollard Hockey Association (D.D.O.)
    5925: "CHL",  # AHM West-Island
    5938: "CHL",  # AHM Westlake
    # EHL (Eastern Hockey League)
    5926: "EHL",  # AHM Saint-Laurent
    5927: "EHL",  # AHM Mont-Royal / Outremont (M.R.O.)
    5928: "EHL",  # MHA Westmount
    5929: "EHL",  # MHA Lachine
    5930: "EHL",  # AHM Montréal-Ouest / Hampstead (M.W.H.)
    5931: "EHL",  # Côte Saint-Luc MHA
    5932: "EHL",  # AHM Couguars de LaSalle
    5933: "EHL",  # AHM Verdun
    5935: "EHL",  # Kahnawake MHA
    # LHTO (Ligue de Hockey Trente-Ouest)
    5915: "LHTO",  # AHM Hudson Rigaud St-Lazare (HRS)
    5917: "LHTO",  # MHA Beauharnois
    5918: "LHTO",  # AHM Huntingdon
    5919: "LHTO",  # AHM Valleyfield
    5920: "LHTO",  # AHM Soulanges
    5934: "LHTO",  # AHM Châteauguay
    5936: "LHTO",  # Mercier MHA
    5937: "LHTO",  # AHM Ste-Martine
    5948: "LHTO",  # Regroupement Express du Suroît
    5960: "LHTO",  # Regroupement Beauharnois / Ste-Martine
}

NAME_LEAGUE_HINTS: list[tuple[str, str]] = [
    ("ILE-PERROT", "CHL"),
    ("VAUDREUIL", "CHL"),
    ("LMHF", "CHL"),
    ("LAKESHORE", "CHL"),
    ("PIERREFONDS", "CHL"),
    ("D.D.O", "CHL"),
    ("DOLLARD", "CHL"),
    ("WEST-ISLAND", "CHL"),
    ("WESTLAKE", "CHL"),
    ("ST-LAURENT", "EHL"),
    ("M.R.O", "EHL"),
    ("WESTMOUNT", "EHL"),
    ("LACHINE", "EHL"),
    ("M.W.H", "EHL"),
    ("COTE-ST-LUC", "EHL"),
    ("LASALLE", "EHL"),
    ("VERDUN", "EHL"),
    ("KAHNAWAKE", "EHL"),
    ("HRS", "LHTO"),
    ("HUNTINGDON", "LHTO"),
    ("VALLEYFIELD", "LHTO"),
    ("SOULANGES", "LHTO"),
    ("CHATEAUGUAY", "LHTO"),
    ("MERCIER", "LHTO"),
    ("BEAUHARNOIS", "LHTO"),
    ("STE-MARTINE", "LHTO"),
]


def infer_league(team: dict | None) -> str:
    t = team or {}
    office_id = t.get("officeId")
    if isinstance(office_id, int) and office_id in OFFICE_TO_LEAGUE:
        return OFFICE_TO_LEAGUE[office_id]
    upper_name = (t.get("name") or "").upper()
    for token, league in NAME_LEAGUE_HINTS:
        if token in upper_name:
            return league
    return "OTHER"


def format_clock(game_time: dict | None) -> str:
    if not game_time:
        return ""
    mins = game_time.get("minutes")
    secs = game_time.get("seconds")
    if mins is None or secs is None:
        return ""
    return f"{int(mins)}:{int(secs):02d}"


def game_time_sort_key(game_time: dict | None) -> tuple[int, int, int]:
    """Sort key for linear chronological order (period asc, elapsed time asc)."""
    if not game_time:
        return (99, 2, 0)
    p_raw = str(game_time.get("period") or "").strip().upper()
    if p_raw.isdigit():
        period_num = int(p_raw)
    elif p_raw in ("OT", "P"):
        period_num = 4
    elif p_raw in ("SO", "TB"):
        period_num = 5
    else:
        period_num = 99

    el_m = game_time.get("elapsedMinutes")
    el_s = game_time.get("elapsedSeconds")
    if el_m is not None and el_s is not None:
        return (period_num, 0, int(el_m) * 60 + int(el_s))

    rem_m = game_time.get("minutes")
    rem_s = game_time.get("seconds")
    if rem_m is not None and rem_s is not None:
        return (period_num, 1, -(int(rem_m) * 60 + int(rem_s)))

    return (period_num, 2, 0)


def build_team_stub(team: dict | None) -> dict:
    t = team or {}
    return {
        "id": t.get("id"),
        "name": t.get("name") or "Unknown Team",
        "shortName": t.get("shortName") or t.get("name") or "Unknown",
        "league": infer_league(t),
        "logoUrl": t.get("logoUrl"),
        "homeColor": t.get("homeColor"),
        "awayColor": t.get("awayColor"),
    }


def parse_schedule_folder_meta(folder_name: str) -> tuple[str, str]:
    """Extract fallback (schedule_id, label) from `schedule_<id>_<cat>_<name>_json`."""
    match = re.match(r"^schedule_(\d+)_(.+)_json$", folder_name)
    if not match:
        return folder_name, folder_name
    return match.group(1), match.group(2).replace("_", " ")


def compute_streak(results: list[str]) -> str:
    """Compute streak string like 'W3', 'L1', 'T2' from chronological results."""
    if not results:
        return "-"
    last = results[-1]
    count = 0
    for r in reversed(results):
        if r == last:
            count += 1
        else:
            break
    code = {"win": "W", "loss": "L", "tie": "T"}.get(last, "?")
    return f"{code}{count}"


def process_schedule_dir(schedule_dir: str) -> tuple[dict, dict]:
    folder_name = os.path.basename(schedule_dir)
    fallback_id, fallback_label = parse_schedule_folder_meta(folder_name)
    json_files = sorted(glob.glob(os.path.join(schedule_dir, "*.json")))

    division_meta = {
        "id": fallback_id,
        "name": fallback_label,
        "categoryName": fallback_label,
        "seasonId": "",
        "folder": folder_name,
    }

    teams_info: dict[int, dict] = {}
    team_acc: dict[int, dict] = defaultdict(
        lambda: {
            "gp": 0,
            "w": 0,
            "l": 0,
            "t": 0,
            "pts": 0,
            "sportsmanship": 0,
            "gf": 0,
            "ga": 0,
            "ppg": 0,
            "ppo": 0,
            "pk": 0,
            "pko": 0,
            "pim": 0,
            "penaltyOccurrences": 0,
            "homeW": 0,
            "homeL": 0,
            "homeT": 0,
            "awayW": 0,
            "awayL": 0,
            "awayT": 0,
            "results": [],
        }
    )

    # Keyed by (team_id, participant_id) so players keep team-specific stats cleanly
    skater_acc: dict[tuple[int, int], dict] = {}
    goalie_acc: dict[tuple[int, int], dict] = {}
    games_out: list[dict] = []

    for path in json_files:
        with open(path, encoding="utf-8") as f:
            payload = json.load(f)

        game = payload.get("game") or {}
        box_score = payload.get("boxScore") or {}
        lineups = payload.get("lineups") or {}
        game_stats = payload.get("gameStats") or []

        if game.get("scheduleId"):
            division_meta["id"] = str(game["scheduleId"])
        if game.get("seasonId"):
            division_meta["seasonId"] = game["seasonId"]
        cat = game.get("category") or {}
        sched = game.get("schedule") or {}
        if cat.get("name"):
            division_meta["categoryName"] = cat["name"]
        if sched.get("name"):
            division_meta["name"] = sched["name"]

        home_team = build_team_stub(game.get("homeTeam"))
        away_team = build_team_stub(game.get("awayTeam"))
        home_id = game.get("homeTeamId") or home_team["id"]
        away_id = game.get("awayTeamId") or away_team["id"]

        if home_id:
            teams_info[home_id] = home_team
        if away_id:
            teams_info[away_id] = away_team

        # Map teamStats by teamId
        ts_by_team = {ts.get("teamId"): ts for ts in (game.get("teamStats") or []) if ts.get("teamId")}
        has_official_stats = home_id in ts_by_team and away_id in ts_by_team
        home_ts = ts_by_team.get(home_id, {})
        away_ts = ts_by_team.get(away_id, {})

        # Accumulate team totals for scored games
        if has_official_stats:
            for tid, ts, is_home in ((home_id, home_ts, True), (away_id, away_ts, False)):
                acc = team_acc[tid]
                res = ts.get("gameResult")
                acc["gp"] += 1
                if res == "win":
                    acc["w"] += 1
                    acc["homeW" if is_home else "awayW"] += 1
                elif res == "loss":
                    acc["l"] += 1
                    acc["homeL" if is_home else "awayL"] += 1
                elif res == "tie":
                    acc["t"] += 1
                    acc["homeT" if is_home else "awayT"] += 1
                if res:
                    acc["results"].append(res)

                acc["pts"] += int(ts.get("points") or 0)
                acc["sportsmanship"] += int(ts.get("sportsmanship") or 0)
                acc["gf"] += int(ts.get("goalFor") or 0)
                acc["ga"] += int(ts.get("goalAgainst") or 0)
                acc["ppg"] += int(ts.get("ppg") or 0)
                acc["ppo"] += int(ts.get("ppo") or 0)
                acc["pk"] += int(ts.get("pk") or 0)
                acc["pko"] += int(ts.get("pko") or 0)
                acc["pim"] += int(ts.get("pim") or 0)
                acc["penaltyOccurrences"] += int(ts.get("penaltyOccurrences") or 0)

        # Build lineup lookup per team -> participantId -> jersey/role
        lineup_lookup: dict[tuple[int, int], dict] = {}
        game_lineups: dict[str, list[dict]] = {"home": [], "away": []}
        for tid_str, entries in lineups.items():
            try:
                tid = int(tid_str)
            except ValueError:
                continue
            side = "home" if tid == home_id else ("away" if tid == away_id else None)
            for entry in entries or []:
                pid = entry.get("participantId") or (entry.get("participant") or {}).get("id")
                p = entry.get("participant") or {}
                info = {
                    "participantId": pid,
                    "fullName": p.get("fullName") or f"{p.get('firstName', '')} {p.get('lastName', '')}".strip(),
                    "number": entry.get("number"),
                    "positions": entry.get("positions") or [],
                    "isCaptain": bool(entry.get("isCaptain")),
                    "isAlternate": bool(entry.get("isAlternate")),
                    "isAffiliate": bool(entry.get("isAffiliate")),
                }
                if pid:
                    lineup_lookup[(tid, pid)] = info
                if side:
                    game_lineups[side].append(info)

        for side in ("home", "away"):
            game_lineups[side].sort(key=lambda x: (x["number"] is None, x["number"] or 999, x["fullName"]))

        # Aggregate skater and goalie stats
        game_goalies = []
        for stat in game_stats:
            tid = stat.get("teamId")
            pid = stat.get("participantId")
            if not tid or not pid:
                continue
            participant = stat.get("participant") or {}
            lineup_info = lineup_lookup.get((tid, pid), {})
            full_name = (
                participant.get("fullName")
                or lineup_info.get("fullName")
                or f"{participant.get('firstName', '')} {participant.get('lastName', '')}".strip()
            )
            stat_type = stat.get("type")

            if stat_type == "Skater":
                key = (tid, pid)
                if key not in skater_acc:
                    skater_acc[key] = {
                        "participantId": pid,
                        "teamId": tid,
                        "fullName": full_name,
                        "number": lineup_info.get("number"),
                        "positions": lineup_info.get("positions") or [],
                        "isCaptain": lineup_info.get("isCaptain", False),
                        "isAlternate": lineup_info.get("isAlternate", False),
                        "isAffiliate": lineup_info.get("isAffiliate", False),
                        "gp": 0,
                        "g": 0,
                        "a": 0,
                        "pts": 0,
                        "ppg": 0,
                        "ppa": 0,
                        "ppp": 0,
                        "shg": 0,
                        "sha": 0,
                        "shp": 0,
                        "gwg": 0,
                        "pim": 0,
                        "penalties": 0,
                    }
                rec = skater_acc[key]
                # Keep jersey/captain info updated if missing
                if rec["number"] is None and lineup_info.get("number") is not None:
                    rec["number"] = lineup_info["number"]
                if not rec["positions"] and lineup_info.get("positions"):
                    rec["positions"] = lineup_info["positions"]
                rec["isCaptain"] = rec["isCaptain"] or lineup_info.get("isCaptain", False)
                rec["isAlternate"] = rec["isAlternate"] or lineup_info.get("isAlternate", False)

                rec["gp"] += 1
                rec["g"] += int(stat.get("goals") or 0)
                rec["a"] += int(stat.get("assists") or 0)
                rec["pts"] += int(stat.get("points") or 0)
                rec["ppg"] += int(stat.get("powerplayGoals") or 0)
                rec["ppa"] += int(stat.get("powerplayAssists") or 0)
                rec["ppp"] += int(stat.get("powerplayPoints") or 0)
                rec["shg"] += int(stat.get("shorthandedGoals") or 0)
                rec["sha"] += int(stat.get("shorthandedAssists") or 0)
                rec["shp"] += int(stat.get("shorthandedPoints") or 0)
                rec["gwg"] += 1 if stat.get("gameWinningGoal") else 0
                rec["pim"] += int(stat.get("pim") or 0)
                rec["penalties"] += int(stat.get("penaltyOccurrences") or 0)

            elif stat_type == "Goalie":
                key = (tid, pid)
                if key not in goalie_acc:
                    goalie_acc[key] = {
                        "participantId": pid,
                        "teamId": tid,
                        "fullName": full_name,
                        "number": lineup_info.get("number"),
                        "gp": 0,
                        "gs": 0,
                        "w": 0,
                        "l": 0,
                        "t": 0,
                        "min": 0.0,
                        "ga": 0,
                        "so": 0,
                    }
                grec = goalie_acc[key]
                if grec["number"] is None and lineup_info.get("number") is not None:
                    grec["number"] = lineup_info["number"]
                grec["gp"] += 1
                if stat.get("starter"):
                    grec["gs"] += 1
                res = stat.get("result")
                if res == "win":
                    grec["w"] += 1
                elif res == "loss":
                    grec["l"] += 1
                elif res == "tie":
                    grec["t"] += 1
                grec["min"] += float(stat.get("minutesPlayed") or 0.0)
                grec["ga"] += int(stat.get("goalAgainst") or 0)
                if stat.get("shutout"):
                    grec["so"] += 1

                game_goalies.append(
                    {
                        "teamId": tid,
                        "participantId": pid,
                        "fullName": full_name,
                        "number": lineup_info.get("number"),
                        "starter": bool(stat.get("starter")),
                        "result": res,
                        "minutesPlayed": round(float(stat.get("minutesPlayed") or 0.0), 1),
                        "goalAgainst": int(stat.get("goalAgainst") or 0),
                        "shutout": bool(stat.get("shutout")),
                    }
                )

        # Box score goals & period breakdown
        goals_out = []
        period_scores = {"1": {"home": 0, "away": 0}, "2": {"home": 0, "away": 0}, "3": {"home": 0, "away": 0}}
        for gl in sorted(box_score.get("goals") or [], key=lambda x: game_time_sort_key(x.get("gameTime"))):
            gt = gl.get("gameTime") or {}
            period = str(gt.get("period") or "")
            tid = gl.get("teamId")
            if period in period_scores:
                if tid == home_id:
                    period_scores[period]["home"] += 1
                elif tid == away_id:
                    period_scores[period]["away"] += 1
            scorer = gl.get("participant") or {}
            assists = [
                {
                    "participantId": a.get("participantId"),
                    "fullName": a.get("fullName"),
                    "number": a.get("number"),
                }
                for a in (gl.get("assists") or [])
            ]
            goals_out.append(
                {
                    "period": period,
                    "clock": format_clock(gt),
                    "teamId": tid,
                    "scorerName": scorer.get("fullName") or "Unknown",
                    "scorerNumber": scorer.get("number"),
                    "scorerId": scorer.get("participantId"),
                    "assists": assists,
                    "isPowerplay": bool(gl.get("isPowerplay")),
                    "isShorthanded": bool(gl.get("isShorthanded")),
                    "isEmptyNet": bool(gl.get("isEmptyNet")),
                    "isPenaltyShot": bool(gl.get("isPenaltyShot")),
                }
            )

        penalties_out = []
        for pen in sorted(box_score.get("penalties") or [], key=lambda x: game_time_sort_key(x.get("gameTime"))):
            gt = pen.get("gameTime") or {}
            p_info = pen.get("participant") or {}
            dur = (pen.get("duration") or {}).get("name") or ""
            penalties_out.append(
                {
                    "period": str(gt.get("period") or ""),
                    "clock": format_clock(gt),
                    "teamId": pen.get("teamId"),
                    "playerName": p_info.get("fullName") or ("Bench" if pen.get("isBenchPenalty") else "Unknown"),
                    "playerNumber": p_info.get("number"),
                    "infraction": pen.get("infraction") or "Penalty",
                    "duration": dur,
                    "isBench": bool(pen.get("isBenchPenalty")),
                }
            )

        surface = game.get("surface") or {}
        venue = surface.get("venue") or {}
        games_out.append(
            {
                "id": game.get("id"),
                "number": str(game.get("number") or game.get("id") or ""),
                "date": str(game.get("date") or game.get("startTime") or "")[:10],
                "startTime": game.get("startTime"),
                "venue": venue.get("name") or "",
                "surface": surface.get("name") or "",
                "city": venue.get("city") or "",
                "isApproved": bool(game.get("isApproved")),
                "isCertified": bool(game.get("isCertified")),
                "hasOfficialStats": has_official_stats,
                "homeTeamId": home_id,
                "awayTeamId": away_id,
                "homeLeague": home_team["league"],
                "awayLeague": away_team["league"],
                "homeScore": home_ts.get("goalFor") if has_official_stats else None,
                "awayScore": away_ts.get("goalFor") if has_official_stats else None,
                "homeResult": home_ts.get("gameResult"),
                "awayResult": away_ts.get("gameResult"),
                "homePim": home_ts.get("pim", 0),
                "awayPim": away_ts.get("pim", 0),
                "homePpg": home_ts.get("ppg", 0),
                "homePpo": home_ts.get("ppo", 0),
                "awayPpg": away_ts.get("ppg", 0),
                "awayPpo": away_ts.get("ppo", 0),
                "homeSportsmanship": home_ts.get("sportsmanship"),
                "awaySportsmanship": away_ts.get("sportsmanship"),
                "periodScores": period_scores,
                "goals": goals_out,
                "penalties": penalties_out,
                "goalies": game_goalies,
                "lineups": game_lineups,
            }
        )

    # Finalize team standings list
    teams_out = []
    for tid, info in teams_info.items():
        acc = team_acc[tid]
        gp = acc["gp"]
        pts = acc["pts"]
        sp = acc["sportsmanship"]
        ppo = acc["ppo"]
        pko = acc["pko"]
        teams_out.append(
            {
                **info,
                "gp": gp,
                "w": acc["w"],
                "l": acc["l"],
                "t": acc["t"],
                "pts": pts,
                "sportsmanship": sp,
                "totalPts": pts + sp,
                "ptsPct": round(pts / (gp * 2), 3) if gp > 0 else 0.0,
                "gf": acc["gf"],
                "ga": acc["ga"],
                "diff": acc["gf"] - acc["ga"],
                "gfPerGame": round(acc["gf"] / gp, 2) if gp > 0 else 0.0,
                "gaPerGame": round(acc["ga"] / gp, 2) if gp > 0 else 0.0,
                "ppg": acc["ppg"],
                "ppo": ppo,
                "ppPct": round((acc["ppg"] / ppo) * 100, 1) if ppo > 0 else 0.0,
                "pk": acc["pk"],
                "pko": pko,
                "pkPct": round((acc["pk"] / pko) * 100, 1) if pko > 0 else 0.0,
                "pim": acc["pim"],
                "pimPerGame": round(acc["pim"] / gp, 1) if gp > 0 else 0.0,
                "homeRecord": f"{acc['homeW']}-{acc['homeL']}-{acc['homeT']}",
                "awayRecord": f"{acc['awayW']}-{acc['awayL']}-{acc['awayT']}",
                "streak": compute_streak(acc["results"]),
                "last5": [
                    {"win": "W", "loss": "L", "tie": "T"}.get(r, "?")
                    for r in acc["results"][-5:]
                ],
            }
        )

    # Sort standings: totalPts desc, pts desc, wins desc, diff desc, gf desc, name asc
    teams_out.sort(
        key=lambda t: (-t["totalPts"], -t["pts"], -t["w"], -t["diff"], -t["gf"], t["name"])
    )

    team_name_map = {t["id"]: t["name"] for t in teams_out}
    team_league_map = {t["id"]: t["league"] for t in teams_out}
    skaters_out = []
    for s in skater_acc.values():
        gp = s["gp"]
        skaters_out.append(
            {
                **s,
                "teamName": team_name_map.get(s["teamId"], "Unknown"),
                "league": team_league_map.get(s["teamId"], "OTHER"),
                "ptsPerGame": round(s["pts"] / gp, 2) if gp > 0 else 0.0,
            }
        )
    skaters_out.sort(key=lambda s: (-s["pts"], -s["g"], s["gp"], s["fullName"]))

    goalies_out = []
    for g in goalie_acc.values():
        mins = g["min"]
        # Minor hockey standard game length in these datasets is ~33.4-45 min,
        # compute GAA per 45-min and standard 60-min? Let's compute standard per-game (GA/GP) and per-45/60?
        # Standard hockey GAA uses 60 min (or per game). We provide both gaa (per 60m) and gaPerGame!
        goalies_out.append(
            {
                **g,
                "teamName": team_name_map.get(g["teamId"], "Unknown"),
                "league": team_league_map.get(g["teamId"], "OTHER"),
                "min": round(mins, 1),
                "gaa": round((g["ga"] * 60.0) / mins, 2) if mins > 0 else 0.0,
                "gaPerGame": round(g["ga"] / g["gp"], 2) if g["gp"] > 0 else 0.0,
            }
        )
    goalies_out.sort(key=lambda g: (-g["w"], g["gaPerGame"], -g["gp"], g["fullName"]))

    games_out.sort(key=lambda g: (g["date"], g["startTime"] or "", g["number"]), reverse=True)

    played_count = sum(1 for g in games_out if g["hasOfficialStats"])
    last_date = max((g["date"] for g in games_out if g["date"]), default="")

    summary = {
        **division_meta,
        "gameCount": len(games_out),
        "playedCount": played_count,
        "teamCount": len(teams_out),
        "skaterCount": len(skaters_out),
        "goalieCount": len(goalies_out),
        "lastGameDate": last_date,
    }
    dataset = {
        "division": summary,
        "teams": teams_out,
        "skaters": skaters_out,
        "goalies": goalies_out,
        "games": games_out,
    }
    return summary, dataset


def main() -> None:
    parser = argparse.ArgumentParser(description="Build aggregated static stats JSON for the web app.")
    parser.add_argument(
        "--root",
        default=".",
        help="Root directory containing schedule_*_json folders (default: current directory).",
    )
    parser.add_argument(
        "--out",
        default=os.path.join("public", "data"),
        help="Output directory for compiled JSON files (default: public/data).",
    )
    args = parser.parse_args()

    os.makedirs(args.out, exist_ok=True)
    schedule_dirs = sorted(
        d for d in glob.glob(os.path.join(args.root, "schedule_*_json")) if os.path.isdir(d)
    )
    if not schedule_dirs:
        raise SystemExit(f"No schedule_*_json folders found in {os.path.abspath(args.root)}")

    divisions_summary = []
    for sdir in schedule_dirs:
        summary, dataset = process_schedule_dir(sdir)
        divisions_summary.append(summary)
        out_file = os.path.join(args.out, f"division_{summary['id']}.json")
        with open(out_file, "w", encoding="utf-8") as f:
            json.dump(dataset, f, separators=(",", ":"), ensure_ascii=False)
        size_kb = os.path.getsize(out_file) / 1024
        print(
            f"[OK] {summary['categoryName']} ({summary['id']}): "
            f"{summary['teamCount']} teams, {summary['playedCount']}/{summary['gameCount']} games, "
            f"{summary['skaterCount']} skaters, {summary['goalieCount']} goalies -> {out_file} ({size_kb:.1f} KB)"
        )

    manifest = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "divisions": sorted(
            divisions_summary,
            key=lambda d: (
                int(re.search(r"[UM](\d+)", d["categoryName"].upper()).group(1))
                if re.search(r"[UM](\d+)", d["categoryName"].upper())
                else 999,
                d["categoryName"],
            ),
        ),
    }
    manifest_file = os.path.join(args.out, "manifest.json")
    with open(manifest_file, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)
    print(f"[OK] Wrote manifest -> {manifest_file}")


if __name__ == "__main__":
    main()
