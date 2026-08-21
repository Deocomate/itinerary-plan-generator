"""Resolve bundled resources (PyInstaller) and per-user data directories."""

from __future__ import annotations

import sys
from pathlib import Path

APP_DIR_NAME = ".asia_mystika_itinerary"


def is_frozen() -> bool:
    return getattr(sys, "frozen", False)


def project_root() -> Path:
    if is_frozen():
        return Path(sys.executable).resolve().parent
    return Path(__file__).resolve().parents[1]


def resource_path(*parts: str) -> Path:
    """Read-only bundled assets (frontend dist, template, seed JSON)."""
    if is_frozen():
        base = Path(getattr(sys, "_MEIPASS", project_root()))
    else:
        base = project_root()
    return base.joinpath(*parts)


def user_data_dir() -> Path:
    path = Path.home() / APP_DIR_NAME
    path.mkdir(parents=True, exist_ok=True)
    return path


def user_backup_dir() -> Path:
    path = user_data_dir() / "backups"
    path.mkdir(parents=True, exist_ok=True)
    return path


def get_legacy_db_paths() -> list[Path]:
    """Search for database files from legacy versions or alternate install locations."""
    candidates: list[Path] = []

    # 1. Project root / database / app.db
    root = project_root()
    candidates.append(root / "database" / "app.db")
    candidates.append(root / "app.db")

    # 2. Local AppData program installs
    local_app_data = Path.home() / "AppData" / "Local" / "Programs"
    candidates.append(local_app_data / "Asia Mystika Itinerary Generator.v3" / "database" / "app.db")
    candidates.append(local_app_data / "Asia Mystika Itinerary Generator.v3" / "app.db")
    candidates.append(local_app_data / "AsiaMystika_Itinerary_Generator" / "database" / "app.db")

    # Deduplicate while preserving order
    seen = set()
    unique_candidates = []
    for p in candidates:
        resolved = p.resolve()
        if resolved not in seen:
            seen.add(resolved)
            unique_candidates.append(resolved)

    return unique_candidates

