import os
import re
import shutil
import subprocess
import sys

if sys.stdout is not None:
    sys.stdout.reconfigure(encoding="utf-8")
if sys.stderr is not None:
    sys.stderr.reconfigure(encoding="utf-8")

APP_NAME = "AsiaMystika_Itinerary_Generator"
APP_VERSION = "3.0.0"
INSTALLER_FILENAME = "AsiaMystika_Setup_v3.exe"


def run_command(cmd, cwd=None):
    process = subprocess.run(cmd, cwd=cwd, shell=True)
    if process.returncode != 0:
        print(f"[LỖI] Lệnh thất bại: {cmd}")
        sys.exit(1)


def find_iscc() -> str | None:
    candidates = [
        shutil.which("ISCC"),
        shutil.which("iscc"),
        r"C:\Program Files (x86)\Inno Setup 6\ISCC.exe",
        r"C:\Program Files\Inno Setup 6\ISCC.exe",
    ]
    for path in candidates:
        if path and os.path.isfile(path):
            return path
    return None


def read_output_base_filename(iss_path: str) -> str:
    if not os.path.isfile(iss_path):
        return "AsiaMystika_Setup_v3"

    with open(iss_path, "r", encoding="utf-8") as file:
        content = file.read()

    match = re.search(r"OutputBaseFilename=([^\r\n]+)", content)
    return match.group(1).strip() if match else "AsiaMystika_Setup_v3"


def main():
    root_dir = os.path.abspath(os.path.dirname(__file__))
    frontend_dir = os.path.join(root_dir, "frontend")
    dist_dir = os.path.join(root_dir, "dist")
    dist_app_dir = os.path.join(root_dir, "dist_app")
    installer_iss = os.path.join(root_dir, "installer.iss")
    separator = ";" if sys.platform == "win32" else ":"

    os.makedirs(dist_dir, exist_ok=True)

    print("=== BƯỚC 1: Cài đặt thư viện build ===")
    run_command("pip install pyinstaller")

    print("\n=== BƯỚC 2: Chuẩn hóa font template (Monterrast) ===")
    run_command("python scripts/fix_template_fonts.py", cwd=root_dir)

    print("\n=== BƯỚC 3: Build Frontend (React/Vite) ===")
    run_command("npm install", cwd=frontend_dir)
    run_command("npm run build", cwd=frontend_dir)

    print("\n=== BƯỚC 4: Đóng gói thành thư mục ứng dụng (dist_app) ===")
    pyinstaller_cmd = [
        "pyinstaller",
        "--noconfirm",
        "--onedir",
        "--windowed",
        f"--name={APP_NAME}",
        f"--distpath={dist_app_dir}",
        f"--add-data=frontend/dist{separator}frontend/dist",
        f"--add-data=template{separator}template",
        f"--add-data=app/database/data{separator}app/database/data",
        "--hidden-import=uvicorn.logging",
        "--hidden-import=uvicorn.loops",
        "--hidden-import=uvicorn.loops.auto",
        "--hidden-import=uvicorn.protocols",
        "--hidden-import=uvicorn.protocols.http",
        "--hidden-import=uvicorn.protocols.http.auto",
        "--hidden-import=uvicorn.lifespan",
        "--hidden-import=uvicorn.lifespan.on",
        "main.py",
    ]
    run_command(" ".join(pyinstaller_cmd), cwd=root_dir)

    print("\n=== BƯỚC 5: Dọn dẹp thư mục tạm PyInstaller ===")
    build_dir = os.path.join(root_dir, "build")
    spec_file = os.path.join(root_dir, f"{APP_NAME}.spec")

    if os.path.exists(build_dir):
        shutil.rmtree(build_dir)
    if os.path.exists(spec_file):
        os.remove(spec_file)

    app_exe_path = os.path.join(dist_app_dir, APP_NAME, f"{APP_NAME}.exe")
    print(f"[OK] Ứng dụng đã được tạo tại: {app_exe_path}")

    print("\n=== BƯỚC 6: Tạo file installer (.exe) trong thư mục dist ===")
    if not os.path.isfile(installer_iss):
        print(f"[LỖI] Không tìm thấy {installer_iss}")
        sys.exit(1)

    iscc = find_iscc()
    if not iscc:
        print("[LỖI] Không tìm thấy Inno Setup (ISCC.exe).")
        print("Cài Inno Setup 6: https://jrsoftware.org/isinfo.php")
        print("Sau đó chạy lại: python build.py")
        sys.exit(1)

    run_command(f'"{iscc}" "{installer_iss}"', cwd=root_dir)

    output_base_name = read_output_base_filename(installer_iss)
    installer_path = os.path.join(dist_dir, f"{output_base_name}.exe")

    if not os.path.isfile(installer_path):
        print(f"[LỖI] Không tìm thấy installer sau khi build: {installer_path}")
        sys.exit(1)

    print(f"\n[THÀNH CÔNG] Installer đã được tạo tại: {installer_path}")
    print(f"File cài đặt: {installer_path}")
    print(f"Thư mục app (để test trực tiếp): {app_exe_path}")


if __name__ == "__main__":
    main()
