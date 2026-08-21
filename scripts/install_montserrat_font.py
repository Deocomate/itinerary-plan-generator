"""Download and install the complete Montserrat font family on Windows."""

from __future__ import annotations

import ctypes
import os
import sys
import urllib.request
import winreg
from pathlib import Path

FONT_FILES = [
    "Montserrat-Black.ttf",
    "Montserrat-BlackItalic.ttf",
    "Montserrat-Bold.ttf",
    "Montserrat-BoldItalic.ttf",
    "Montserrat-ExtraBold.ttf",
    "Montserrat-ExtraBoldItalic.ttf",
    "Montserrat-ExtraLight.ttf",
    "Montserrat-ExtraLightItalic.ttf",
    "Montserrat-Italic.ttf",
    "Montserrat-Light.ttf",
    "Montserrat-LightItalic.ttf",
    "Montserrat-Medium.ttf",
    "Montserrat-MediumItalic.ttf",
    "Montserrat-Regular.ttf",
    "Montserrat-SemiBold.ttf",
    "Montserrat-SemiBoldItalic.ttf",
    "Montserrat-Thin.ttf",
    "Montserrat-ThinItalic.ttf",
]

BASE_URL = "https://raw.githubusercontent.com/JulietaUla/Montserrat/master/fonts/ttf/"

FONT_DISPLAY_NAMES = {
    "Montserrat-Black.ttf": "Montserrat Black (TrueType)",
    "Montserrat-BlackItalic.ttf": "Montserrat Black Italic (TrueType)",
    "Montserrat-Bold.ttf": "Montserrat Bold (TrueType)",
    "Montserrat-BoldItalic.ttf": "Montserrat Bold Italic (TrueType)",
    "Montserrat-ExtraBold.ttf": "Montserrat ExtraBold (TrueType)",
    "Montserrat-ExtraBoldItalic.ttf": "Montserrat ExtraBold Italic (TrueType)",
    "Montserrat-ExtraLight.ttf": "Montserrat ExtraLight (TrueType)",
    "Montserrat-ExtraLightItalic.ttf": "Montserrat ExtraLight Italic (TrueType)",
    "Montserrat-Italic.ttf": "Montserrat Italic (TrueType)",
    "Montserrat-Light.ttf": "Montserrat Light (TrueType)",
    "Montserrat-LightItalic.ttf": "Montserrat Light Italic (TrueType)",
    "Montserrat-Medium.ttf": "Montserrat Medium (TrueType)",
    "Montserrat-MediumItalic.ttf": "Montserrat Medium Italic (TrueType)",
    "Montserrat-Regular.ttf": "Montserrat (TrueType)",
    "Montserrat-SemiBold.ttf": "Montserrat SemiBold (TrueType)",
    "Montserrat-SemiBoldItalic.ttf": "Montserrat SemiBold Italic (TrueType)",
    "Montserrat-Thin.ttf": "Montserrat Thin (TrueType)",
    "Montserrat-ThinItalic.ttf": "Montserrat Thin Italic (TrueType)",
}


def install_montserrat():
    local_app_data = os.environ.get("LOCALAPPDATA")
    if not local_app_data:
        local_app_data = str(Path.home() / "AppData" / "Local")

    fonts_dir = Path(local_app_data) / "Microsoft" / "Windows" / "Fonts"
    fonts_dir.mkdir(parents=True, exist_ok=True)

    print(f"[*] Thu muc cai dat font: {fonts_dir}")
    print(f"[*] Dang tai va cai dat {len(FONT_FILES)} bien the phong Montserrat tu Google Fonts...")

    reg_path = r"Software\Microsoft\Windows NT\CurrentVersion\Fonts"
    reg_key = winreg.OpenKey(winreg.HKEY_CURRENT_USER, reg_path, 0, winreg.KEY_SET_VALUE)

    installed_count = 0
    for font_filename in FONT_FILES:
        target_path = fonts_dir / font_filename
        display_name = FONT_DISPLAY_NAMES.get(font_filename, f"{font_filename} (TrueType)")

        if not target_path.exists() or target_path.stat().st_size == 0:
            url = BASE_URL + font_filename
            print(f"  -> Dang tai: {font_filename}...")
            try:
                req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
                with urllib.request.urlopen(req, timeout=15) as resp:
                    content = resp.read()
                    target_path.write_bytes(content)
            except Exception as e:
                print(f"  [!] Loi khi tai {font_filename}: {e}")
                continue
        else:
            print(f"  -> Da co san: {font_filename}")

        # Register in Windows Registry for Current User
        try:
            winreg.SetValueEx(reg_key, display_name, 0, winreg.REG_SZ, str(target_path))
        except Exception as e:
            print(f"  [!] Loi ghi Registry cho {display_name}: {e}")

        # Register in GDI session
        try:
            ctypes.windll.gdi32.AddFontResourceW(str(target_path))
        except Exception:
            pass

        installed_count += 1

    winreg.CloseKey(reg_key)

    # Broadcast WM_FONTCHANGE to all top-level windows
    HWND_BROADCAST = 0xFFFF
    WM_FONTCHANGE = 0x001D
    SMTO_ABORTIFHUNG = 0x0002
    result = ctypes.c_long()
    ctypes.windll.user32.SendMessageTimeoutW(
        HWND_BROADCAST, WM_FONTCHANGE, 0, 0, SMTO_ABORTIFHUNG, 1000, ctypes.byref(result)
    )

    print(f"\n[V] Thanh cong! Da cai dat va dang ky {installed_count}/{len(FONT_FILES)} phong Montserrat vao Windows.")
    return installed_count


if __name__ == "__main__":
    count = install_montserrat()
    if count == 0:
        sys.exit(1)
