import os
import shutil
import subprocess
import sys


def run_command(cmd, cwd=None):
    process = subprocess.run(cmd, cwd=cwd, shell=True)
    if process.returncode != 0:
        print(f"[LỖI] Lệnh thất bại: {cmd}")
        sys.exit(1)


def main():
    root_dir = os.path.abspath(os.path.dirname(__file__))
    frontend_dir = os.path.join(root_dir, "frontend")
    dist_app_dir = os.path.join(root_dir, "dist_app")
    separator = ";" if sys.platform == "win32" else ":"
    app_name = "AsiaMystika_Itinerary_Generator"

    print("=== BƯỚC 1: Cài đặt thư viện build ===")
    run_command("pip install pyinstaller")

    print("\n=== BƯỚC 2: Build Frontend (React/Vite) ===")
    run_command("npm install", cwd=frontend_dir)
    run_command("npm run build", cwd=frontend_dir)

    print("\n=== BƯỚC 3: Đóng gói thành thư mục ứng dụng (dist_app) ===")
    pyinstaller_cmd = [
        "pyinstaller",
        "--noconfirm",
        "--onedir",
        "--windowed",
        f"--name={app_name}",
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

    print("\n=== BƯỚC 4: Dọn dẹp thư mục tạm ===")
    build_dir = os.path.join(root_dir, "build")
    spec_file = os.path.join(root_dir, f"{app_name}.spec")

    if os.path.exists(build_dir):
        shutil.rmtree(build_dir)
    if os.path.exists(spec_file):
        os.remove(spec_file)

    exe_path = os.path.join(dist_app_dir, app_name, f"{app_name}.exe")
    print(f"\n[THÀNH CÔNG] Ứng dụng đã được tạo tại: {exe_path}")
    print("Chạy Inno Setup với installer.iss để tạo file Setup.exe")


if __name__ == "__main__":
    main()
