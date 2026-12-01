"""Fetch Spordle Play hockey game JSONs for one, several, or all divisions.

Usage:
    # List all available divisions/schedules in Spordle
    python scripts/fetch_games.py --list

    # Fetch specific division(s)
    python scripts/fetch_games.py --divisions "U11 A" "U13 A"
    python scripts/fetch_games.py --divisions "U15"          # all U15 divisions (A, B, C)

    # Fetch by exact schedule ID(s)
    python scripts/fetch_games.py --schedule-ids 198574 198575

    # Fetch ALL divisions in the office
    python scripts/fetch_games.py --all

    # Default (no flags): update all divisions already present in schedule_*_json/
    # (or U11 B & U13 B if no folders exist yet)
    python scripts/fetch_games.py
"""

import argparse
import glob
import json
import os
import re
import time
import urllib.parse
import urllib.request
from datetime import date

OFFICE_ID = 5956
SEASON_ID = "2026-27"
SEASON_START = "2026-10-17"
FALLBACK_DIVISIONS = ["U11 B", "U13 B"]

BASE_API_URL = "https://pub-api.play.spordle.com/api/sp"
GAMES_API_URL = f"{BASE_API_URL}/games"
SCHEDULES_API_URL = f"{BASE_API_URL}/schedules"

def _load_dotenv(path: str = ".env") -> None:
    """Load simple KEY=VALUE pairs from .env if present (without overriding env)."""
    if not os.path.exists(path):
        return
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            key = key.strip()
            val = val.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = val


_load_dotenv()
SPORDLE_API_KEY = os.environ.get("SPORDLE_API_KEY", "").strip()
if not SPORDLE_API_KEY:
    raise RuntimeError(
        "Missing SPORDLE_API_KEY. Set it as an environment variable or in .env."
    )

HEADERS = {
    "Authorization": f"API-Key {SPORDLE_API_KEY}",
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    "Accept": "application/json",
    "Origin": "https://page.spordle.com",
    "Referer": "https://page.spordle.com/",
}


def sanitize_filename(name: str) -> str:
    return re.sub(r'[\\/*?:"<>|]', "-", name).strip()


def discover_local_schedule_ids(root: str = ".") -> list[int]:
    """Find schedule IDs from existing `schedule_<id>_*_json` folders."""
    ids: list[int] = []
    for path in sorted(glob.glob(os.path.join(root, "schedule_*_json"))):
        if not os.path.isdir(path):
            continue
        m = re.match(r"^schedule_(\d+)_", os.path.basename(path))
        if m:
            ids.append(int(m.group(1)))
    return ids


def is_game_played(game: dict) -> bool:
    if game.get("isFinal") or game.get("isOfficial") or game.get("hasScore"):
        return True

    team_stats = game.get("teamStats")
    if isinstance(team_stats, list) and len(team_stats) >= 2:
        return True

    game_date = str(game.get("date") or game.get("startTime") or "")[:10]
    if game_date and game_date <= date.today().isoformat():
        return True

    return False


def should_refresh_file(filepath: str, refresh_all: bool) -> bool:
    """Return True if the game JSON is missing or still awaiting final approval/stats."""
    if refresh_all or not os.path.exists(filepath):
        return True
    try:
        with open(filepath, encoding="utf-8") as f:
            payload = json.load(f)
        game = payload.get("game") or {}
        team_stats = game.get("teamStats") or []
        if not game.get("isApproved") or len(team_stats) < 2:
            return True
    except (OSError, json.JSONDecodeError):
        return True
    return False


def fetch_json(url: str) -> dict | list | None:
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=20) as resp:
        return json.loads(resp.read().decode("utf-8"))


def safe_fetch(url: str, label: str, game_id: int) -> dict | list | None:
    try:
        return fetch_json(url)
    except Exception as exc:
        print(f"  [WARN] Could not fetch {label} for {game_id}: {exc}")
        return None


def matches_any_division(schedule: dict, division_filters: list[str]) -> bool:
    if not division_filters:
        return True
    cat_name = ((schedule.get("category") or {}).get("name") or "").strip().upper()
    sched_name = (schedule.get("name") or "").strip().upper()
    full_label = f"{sched_name} {cat_name}"

    for div in division_filters:
        norm = div.strip().upper()
        if not norm:
            continue
        if norm == cat_name or norm == sched_name:
            return True
        keywords = [kw for kw in re.split(r"\s+", norm) if kw]
        if keywords and all(
            re.search(rf"(?<![A-Z0-9]){re.escape(kw)}(?![A-Z0-9])", full_label)
            for kw in keywords
        ):
            return True
    return False


def sort_schedule_key(schedule: dict) -> tuple[int, str, str]:
    cat = ((schedule.get("category") or {}).get("name") or schedule.get("name") or "").upper()
    m = re.search(r"[UM](\d+)", cat)
    age = int(m.group(1)) if m else 999
    return (age, cat, str(schedule.get("id") or ""))


def main() -> None:
    parser = argparse.ArgumentParser(description="Download Spordle hockey game JSON files.")
    parser.add_argument(
        "--list",
        action="store_true",
        help="List all available schedules/divisions and exit.",
    )
    parser.add_argument(
        "--all",
        action="store_true",
        help="Fetch all divisions in the Spordle office.",
    )
    parser.add_argument(
        "--divisions",
        nargs="+",
        help="Division names/keywords to fetch (e.g. 'U11 A' 'U13 B' or 'U15').",
    )
    parser.add_argument(
        "--schedule-ids",
        nargs="+",
        type=int,
        help="Explicit Spordle schedule IDs to fetch (e.g. 198568 198574).",
    )
    parser.add_argument(
        "--office-id",
        type=int,
        default=OFFICE_ID,
        help=f"Spordle office ID (default: {OFFICE_ID}).",
    )
    parser.add_argument(
        "--season-id",
        default=SEASON_ID,
        help=f"Spordle season ID (default: {SEASON_ID}).",
    )
    parser.add_argument(
        "--season-start",
        default=SEASON_START,
        help=f"Season start date YYYY-MM-DD (default: {SEASON_START}).",
    )
    parser.add_argument(
        "--refresh-all",
        action="store_true",
        help="Re-download all games even if already approved and saved.",
    )
    args = parser.parse_args()

    season_end = date.today().isoformat()
    sched_filter = {"include": ["category"]}
    sched_query = urllib.parse.urlencode(
        {
            "officeId": args.office_id,
            "seasonId": args.season_id,
            "filter": json.dumps(sched_filter, separators=(",", ":")),
        },
        quote_via=urllib.parse.quote,
    )

    print(f"Fetching schedules for Office {args.office_id} ({args.season_id})...")
    all_schedules = sorted(
        fetch_json(f"{SCHEDULES_API_URL}?{sched_query}") or [],
        key=sort_schedule_key,
    )

    local_ids = set(discover_local_schedule_ids())

    if args.list:
        print("\nAvailable schedules:")
        for s in all_schedules:
            sid = s.get("id")
            cat = (s.get("category") or {}).get("name", "")
            tracked = " [tracked]" if sid in local_ids else ""
            print(f"  - {sid}: {cat or s.get('name')} ({s.get('name')}){tracked}")
        return

    if args.all:
        target_schedules = all_schedules
    elif args.schedule_ids or args.divisions:
        wanted_ids = set(args.schedule_ids or [])
        wanted_divs = args.divisions or []
        target_schedules = [
            s
            for s in all_schedules
            if (s.get("id") in wanted_ids)
            or (wanted_divs and matches_any_division(s, wanted_divs))
        ]
    elif local_ids:
        print(f"No division filter provided; syncing {len(local_ids)} tracked local schedule(s)...")
        target_schedules = [s for s in all_schedules if s.get("id") in local_ids]
    else:
        target_schedules = [s for s in all_schedules if matches_any_division(s, FALLBACK_DIVISIONS)]

    if not target_schedules:
        print("No schedules matched. Run with --list to see available divisions.")
        return

    detail_filter = {
        "include": [
            "teamStats",
            "surface",
            "schedule",
            {"awayTeam": ["category"]},
            {"homeTeam": ["category"]},
            "category",
            "externalProviders",
            {"relation": "documents", "scope": {"where": {"type": "Scoresheet"}}},
        ]
    }
    detail_query = urllib.parse.urlencode(
        {"filter": json.dumps(detail_filter, separators=(",", ":"))},
        quote_via=urllib.parse.quote,
    )

    for sched in target_schedules:
        sched_id = sched.get("id")
        sched_name = sched.get("name") or f"schedule_{sched_id}"
        cat_name = (sched.get("category") or {}).get("name", "")
        output_dir = sanitize_filename(f"schedule_{sched_id}_{cat_name}_{sched_name}_json")
        os.makedirs(output_dir, exist_ok=True)

        print(f"\n=== Schedule {sched_id}: {cat_name} - {sched_name} ===")
        games_filter = {
            "order": ["startTime ASC", "number ASC"],
            "where": {
                "and": [
                    {"date": {"between": [args.season_start, season_end]}},
                    {"scheduleId": sched_id},
                    {"officeId": args.office_id},
                ]
            },
            "include": [
                "teamStats",
                "surface",
                "office",
                "category",
                "awayTeam",
                "homeTeam",
                "externalProviders",
            ],
        }
        games_query = urllib.parse.urlencode(
            {"filter": json.dumps(games_filter, separators=(",", ":"))},
            quote_via=urllib.parse.quote,
        )

        games = fetch_json(f"{GAMES_API_URL}?{games_query}") or []
        played_games = [g for g in games if is_game_played(g)]
        print(f"Found {len(played_games)} played/scheduled-to-date games.")

        for index, game in enumerate(played_games, start=1):
            game_id = game.get("id")
            game_num = game.get("number") or game_id
            game_date = str(game.get("date") or game.get("startTime") or "unknown")[:10]
            away_name = (game.get("awayTeam") or {}).get("name", "Away")
            home_name = (game.get("homeTeam") or {}).get("name", "Home")

            filename = sanitize_filename(
                f"{game_date}_Game-{game_num}_{away_name}_at_{home_name}.json"
            )
            filepath = os.path.join(output_dir, filename)

            if not should_refresh_file(filepath, args.refresh_all):
                print(f"[{index}/{len(played_games)}] [SKIP] {filename}")
                continue

            print(f"[{index}/{len(played_games)}] [FETCH] Game #{game_num} (ID: {game_id}) -> {filename}")
            game_details = safe_fetch(
                f"{GAMES_API_URL}/{game_id}?{detail_query}", "game details", game_id
            ) or game
            box_score = safe_fetch(f"{GAMES_API_URL}/{game_id}/boxScore", "boxScore", game_id)
            lineups = safe_fetch(f"{GAMES_API_URL}/{game_id}/lineups", "lineups", game_id)
            game_stats = safe_fetch(f"{GAMES_API_URL}/{game_id}/gameStats", "gameStats", game_id)

            combined_payload = {
                "game": game_details,
                "boxScore": box_score,
                "lineups": lineups,
                "gameStats": game_stats,
            }
            with open(filepath, "w", encoding="utf-8") as f:
                json.dump(combined_payload, f, indent=2, ensure_ascii=False)

            print(f"  [OK] Saved ({os.path.getsize(filepath) // 1024} KB)")
            time.sleep(0.35)


if __name__ == "__main__":
    main()
