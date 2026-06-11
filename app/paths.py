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
