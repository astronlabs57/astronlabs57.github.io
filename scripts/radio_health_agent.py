#!/usr/bin/env python3
"""Radio Health & Self-Healing Agent for Astron Labs radio catalogs.

Probes all stream URLs across catalog/*/stations.json, writes catalog/health.json,
and optionally asks Gemini Flash for replacement stream suggestions when
GEMINI_API_KEY is set.
"""

from __future__ import annotations

import argparse
import concurrent.futures
import datetime as dt
import json
import os
import pathlib
import ssl
import urllib.error
import urllib.request
from typing import Any

ROOT = pathlib.Path(__file__).resolve().parent.parent
CATALOG_DIR = ROOT / "catalog"
HEALTH_PATH = CATALOG_DIR / "health.json"
REPORT_PATH = CATALOG_DIR / "health_report.md"

USER_AGENT = "AstronLabs-RadioHealthAgent/1.0 (+https://astronlabs.dev/ai.html)"
SSL_CTX = ssl.create_default_context()


def probe_stream(url: str, timeout: float = 6.0) -> tuple[bool, int | str]:
    """Probe a single radio stream URL without downloading the full stream."""
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "*/*",
            "Range": "bytes=0-0",
            "Connection": "close",
        },
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=SSL_CTX) as resp:
            code = getattr(resp, "status", 200)
            return (200 <= code < 400), code
    except urllib.error.HTTPError as err:
        # Some Icecast/Shoutcast servers reject Range or HEAD with 405/416 while live.
        if err.code in (405, 416):
            return True, err.code
        return False, err.code
    except Exception as exc:  # noqa: BLE001
        return False, type(exc).__name__


def probe_catalog(catalog_path: pathlib.Path, workers: int, timeout: float) -> dict[str, Any]:
    """Probe every station in a single catalog/<app>/stations.json file."""
    data = json.loads(catalog_path.read_text(encoding="utf-8"))
    stations = data if isinstance(data, list) else data.get("stations", [])
    results: list[tuple[dict[str, Any], bool, int | str]] = []

    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
        future_map = {
            pool.submit(probe_stream, s.get("streamUrl", ""), timeout): s
            for s in stations
            if s.get("streamUrl")
        }
        for fut in concurrent.futures.as_completed(future_map):
            station = future_map[fut]
            ok, status = fut.result()
            results.append((station, ok, status))

    total = len(stations)
    online = sum(1 for _, ok, _ in results if ok)
    dead = [
        {
            "catalog": catalog_path.parent.name,
            "id": s.get("id"),
            "name": s.get("name"),
            "streamUrl": s.get("streamUrl"),
            "status": str(status),
        }
        for s, ok, status in results
        if not ok
    ]
    pct = round((online / total) * 100, 1) if total else 100.0
    return {
        "summary": {"total": total, "online": online, "uptime_percent": pct},
        "dead": dead,
    }


def suggest_replacements_with_gemini(dead_streams: list[dict[str, Any]], api_key: str) -> str | None:
    """Ask Gemini Flash to suggest verified replacement stream candidates for dead stations."""
    if not dead_streams or not api_key:
        return None
    sample = dead_streams[:15]
    prompt = (
        "You are a radio stream maintenance agent for Astron Labs Android radio apps. "
        "For each dead internet radio stream below, suggest up to 2 official broadcaster stream URL "
        "candidates or Icecast/Shoutcast lookup hints, or mark as 'manual review'. "
        "Keep the response concise in Markdown.\n\n"
        + json.dumps(sample, ensure_ascii=False, indent=2)
    )
    payload = json.dumps({"contents": [{"parts": [{"text": prompt}]}]}).encode("utf-8")
    endpoint = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"gemini-2.5-flash-lite:generateContent?key={api_key}"
    )
    req = urllib.request.Request(
        endpoint,
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=20, context=SSL_CTX) as resp:
            body = json.loads(resp.read().decode("utf-8"))
            return body["candidates"][0]["content"]["parts"][0]["text"]
    except Exception as exc:  # noqa: BLE001
        return f"_Gemini suggestion lookup skipped: {exc}_"


def main() -> None:
    parser = argparse.ArgumentParser(description="Astron Labs Radio Health Agent")
    parser.add_argument("--workers", type=int, default=32)
    parser.add_argument("--timeout", type=float, default=6.0)
    parser.add_argument("--suggest-replacements", action="store_true")
    args = parser.parse_args()

    catalogs_summary: dict[str, Any] = {}
    all_dead: list[dict[str, Any]] = []
    total_all = 0
    online_all = 0

    for st_file in sorted(CATALOG_DIR.glob("*/stations.json")):
        name = st_file.parent.name
        res = probe_catalog(st_file, workers=args.workers, timeout=args.timeout)
        catalogs_summary[name] = res["summary"]
        total_all += res["summary"]["total"]
        online_all += res["summary"]["online"]
        all_dead.extend(res["dead"])
        print(f"{name:15} {res['summary']['online']}/{res['summary']['total']} ({res['summary']['uptime_percent']}%)")

    uptime_all = round((online_all / total_all) * 100, 1) if total_all else 100.0
    health = {
        "last_run": dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
        "total_stations": total_all,
        "online_stations": online_all,
        "uptime_percent": uptime_all,
        "dead_count": len(all_dead),
        "catalogs": catalogs_summary,
        "dead_streams": all_dead[:50],
    }
    HEALTH_PATH.write_text(json.dumps(health, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {HEALTH_PATH}: {online_all}/{total_all} ({uptime_all}%)")

    if args.suggest_replacements:
        lines = [
            f"# Radio Health Agent Report ({health['last_run']})",
            "",
            f"- **Online:** {online_all} / {total_all} ({uptime_all}%)",
            f"- **Dead / Unreachable:** {len(all_dead)}",
            "",
        ]
        suggestions = suggest_replacements_with_gemini(all_dead, os.environ.get("GEMINI_API_KEY", ""))
        if suggestions:
            lines.extend(["## LLM Replacement Suggestions", "", suggestions])
        REPORT_PATH.write_text("\n".join(lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
