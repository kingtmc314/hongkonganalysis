#!/usr/bin/env python3
"""
Fetch official MTR Light Rail Direction-1 & Direction-2 ordered station sequences from:
  https://opendata.mtr.com.hk/data/light_rail_routes_and_stops.csv
and store them as `routeSequences` in public/data/hk-light-rail.json while keeping
routes, stations, and curved OSM tracks intact.
"""
import csv
import json
import subprocess
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LRT_FILE = ROOT / "public" / "data" / "hk-light-rail.json"
CSV_URL = "https://opendata.mtr.com.hk/data/light_rail_routes_and_stops.csv"


def main():
    raw_csv = subprocess.check_output(
        ["curl", "-sS", "-L", "--fail", "--http1.1", "--retry", "3", "-m", "20", CSV_URL],
        timeout=30,
    ).decode("utf-8-sig", errors="replace")

    grouped = defaultdict(lambda: defaultdict(list))
    for row in csv.DictReader(raw_csv.splitlines()):
        line = (row.get("Line Code") or "").strip()
        direction = (row.get("Direction") or "").strip()
        try:
            stop_id = int(row["Stop ID"])
            seq = int(row["Sequence"])
        except (KeyError, TypeError, ValueError):
            continue
        if not line or not direction:
            continue
        grouped[line][direction].append((seq, stop_id))

    route_sequences = {}
    for line in sorted(grouped.keys()):
        route_sequences[line] = {}
        for d in sorted(grouped[line].keys()):
            items = sorted(grouped[line][d], key=lambda x: x[0])
            route_sequences[line][d] = [sid for _, sid in items]

    data = json.loads(LRT_FILE.read_text(encoding="utf-8"))
    data["routeSequences"] = route_sequences
    LRT_FILE.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    print(f"Updated {LRT_FILE.name} with routeSequences for {len(route_sequences)} Light Rail routes:")
    for line, dirs in route_sequences.items():
        summary = ", ".join(f"dir{d}={len(sids)}" for d, sids in dirs.items())
        print(f"  {line}: {summary}")


if __name__ == "__main__":
    main()
