import os
import subprocess
import sys
import shutil

def run_command(cmd, cwd=None):
    process = subprocess.run(cmd, cwd=cwd, shell=True)
    if process.returncode != 0:
        print(f"[LỖI] Lệnh thất bại: {cmd}")
        sys.exit(1)

def main():
    root_dir = os.path.abspath(os.path.dirname(__file__))
    frontend_dir = os.path.join(root_dir, "frontend")

    print("=== BƯỚC 1: Cài đặt thư viện build ===")
    run_command("pip install pyinstaller")

    print("\n=== BƯỚC 2: Build Frontend (React/Vite) ===")
    run_command("npm install", cwd=frontend_dir)
    run_command("npm run build", cwd=frontend_dir)

    print("\n=== BƯỚC 3: Đóng gói thành file thực thi (.exe) ===")
    # Phân tách đường dẫn add-data phụ thuộc vào OS (; cho Windows, : cho Unix/Linux)
    separator = ";" if sys.platform == "win32" else ":"
    
    app_name = "AsiaMystika_Itinerary_Generator"
    
    pyinstaller_cmd = [
        "pyinstaller",
        "--noconfirm",
        "--onefile",
        "--windowed",
        f"--name={app_name}",
        f"--add-data=frontend/dist{separator}frontend/dist",
        f"--add-data=app/database/data{separator}app/database/data",
        "main.py"
    ]
    
    # Kết nối mảng lệnh thành chuỗi để chạy qua shell
    run_command(" ".join(pyinstaller_cmd), cwd=root_dir)

    print("\n=== BƯỚC 4: Dọn dẹp thư mục tạm ===")
    build_dir = os.path.join(root_dir, "build")
    spec_file = os.path.join(root_dir, f"{app_name}.spec")
    
    if os.path.exists(build_dir):
        shutil.rmtree(build_dir)
    if os.path.exists(spec_file):
        os.remove(spec_file)

    print(f"\n[THÀNH CÔNG] File thực thi đã được tạo tại thư mục: {os.path.join(root_dir, 'dist')}")

if __name__ == "__main__":
    main()