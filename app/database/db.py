import os
import shutil
from datetime import datetime
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

from app.paths import get_legacy_db_paths, user_backup_dir, user_data_dir

DB_DIR = user_data_dir()
DB_PATH = Path(DB_DIR) / "app.db"


def create_db_backup(label: str = "auto") -> Path | None:
    """Create a timestamped backup of app.db in the user backups directory."""
    if not DB_PATH.exists() or DB_PATH.stat().st_size == 0:
        return None

    try:
        backup_dir = user_backup_dir()
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        clean_label = "".join(c for c in label if c.isalnum() or c in ("-", "_")) or "backup"
        backup_path = backup_dir / f"app_backup_{clean_label}_{timestamp}.db"
        shutil.copy2(DB_PATH, backup_path)
        print(f"[DB Backup] Database backup created: {backup_path}")

        # Keep at most the 30 most recent backups
        backups = sorted(backup_dir.glob("app_backup_*.db"), key=lambda p: p.stat().st_mtime)
        if len(backups) > 30:
            for old_backup in backups[:-30]:
                try:
                    old_backup.unlink()
                except Exception:
                    pass

        return backup_path
    except Exception as e:
        print(f"[DB Backup] Backup error: {e}")
        return None


def migrate_legacy_db_if_needed():
    """Migrate database from legacy install folders if user data app.db doesn't exist."""
    if DB_PATH.exists() and DB_PATH.stat().st_size > 0:
        return

    legacy_paths = get_legacy_db_paths()
    for legacy_path in legacy_paths:
        if legacy_path.exists() and legacy_path.stat().st_size > 0 and legacy_path != DB_PATH:
            try:
                print(f"[DB Migration] Found legacy database at: {legacy_path}")
                # Create backup first
                backup_dir = user_backup_dir()
                timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
                backup_path = backup_dir / f"app_migrated_legacy_{timestamp}.db"
                shutil.copy2(legacy_path, backup_path)

                # Copy to main destination
                shutil.copy2(legacy_path, DB_PATH)
                print(f"[DB Migration] Successfully migrated legacy database to: {DB_PATH}")
                return
            except Exception as e:
                print(f"[DB Migration] Migration error: {e}")


# Run legacy migration check on import before creating SQLite engine
migrate_legacy_db_if_needed()

SQLALCHEMY_DATABASE_URL = f"sqlite:///{DB_PATH.as_posix()}"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False}
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

