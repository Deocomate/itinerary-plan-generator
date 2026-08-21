import uvicorn
import os
import subprocess
import sys

if sys.stdout is not None:
    sys.stdout.reconfigure(encoding='utf-8')
if sys.stderr is not None:
    sys.stderr.reconfigure(encoding='utf-8')

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from dotenv import load_dotenv

from app.database.db import Base, engine
from app.database.seed import seed_db, seed_tour_conditions
from app.paths import resource_path
from app.api.routes import conditions, config, draft, generator, hotels, locations, tours

# 1. Load biến môi trường
load_dotenv()
DEV_MODE = os.getenv("DEV_MODE", "False").lower() in ("true", "1", "yes")

# 2. Khởi tạo DB & FastAPI
Base.metadata.create_all(bind=engine)
try:
    seed_db()
except Exception as e:
    print(f"[Cảnh báo] Lỗi khởi tạo dữ liệu mẫu (seed_db): {e}")

try:
    seed_tour_conditions()
except Exception as e:
    print(f"[Cảnh báo] Lỗi khởi tạo điều khoản mẫu (seed_tour_conditions): {e}")

app = FastAPI(title="Asia Mystika API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(hotels.router, prefix="/api/hotels", tags=["Hotels"])
app.include_router(locations.router, prefix="/api/locations", tags=["Locations"])
app.include_router(tours.router, prefix="/api/tours", tags=["Tours"])
app.include_router(generator.router, prefix="/api/generate", tags=["Generator"])
app.include_router(draft.router, prefix="/api/draft", tags=["Draft"])
app.include_router(conditions.router, prefix="/api/conditions", tags=["Conditions"])
app.include_router(config.router, prefix="/api/config", tags=["Config"])

# 3. Phục vụ Frontend
FRONTEND_DIST_DIR = str(resource_path("frontend", "dist"))

if os.path.isdir(FRONTEND_DIST_DIR):
    app.mount(
        "/assets",
        StaticFiles(directory=os.path.join(FRONTEND_DIST_DIR, "assets")),
        name="assets",
    )
    @app.get("/{full_path:path}")
    async def serve_react_app(full_path: str):
        if full_path.startswith("api/"):
            return {"error": "API endpoint not found"}
        return FileResponse(os.path.join(FRONTEND_DIST_DIR, "index.html"))
else:
    @app.get("/")
    async def root():
        return {
            "message": "API is running. Please run 'npm run build' in 'frontend' folder to serve UI."
        }

import importlib.util
import time
import webview

# 4. Logic khởi động Desktop App bằng pywebview
import threading

if __name__ == "__main__":
    DEV_MODE = os.getenv("DEV_MODE", "False").lower() in ("true", "1", "yes")
    use_shell = sys.platform == "win32"
    frontend_process = None

    def start_api_server():
        # Chạy trực tiếp app FastAPI trong thread, bỏ qua subprocess
        # Lưu ý: Không dùng reload=True khi chạy qua code/PyInstaller
        uvicorn.run(app, host="127.0.0.1", port=8999)

    def force_cleanup():
        print("\nDang tat ung dung va don dep...")
        # Chỉ cần dọn dẹp tiến trình frontend (nếu đang ở chế độ DEV)
        if frontend_process and frontend_process.poll() is None:
            try:
                if sys.platform == "win32":
                    subprocess.call(
                        ['taskkill', '/F', '/T', '/PID', str(frontend_process.pid)], 
                        stdout=subprocess.DEVNULL, 
                        stderr=subprocess.DEVNULL
                    )
                else:
                    frontend_process.kill()
            except Exception:
                pass
        os._exit(0)  # Ép thoát toàn bộ thread (bao gồm cả uvicorn)

    try:
        # Khởi động Backend API trên một luồng ngầm (Daemon Thread)
        api_thread = threading.Thread(target=start_api_server, daemon=True)
        api_thread.start()

        if DEV_MODE:
            print("\n" + "="*50)
            print("KHOI DONG CHE DO DEV_MODE (DESKTOP APP)")
            print("="*50 + "\n")
            
            frontend_dir = str(resource_path("frontend"))
            frontend_process = subprocess.Popen(
                ["npm", "run", "dev"],
                cwd=frontend_dir,
                shell=use_shell
            )
            time.sleep(2)  # Đợi Vite khởi động
            start_url = "http://localhost:5173"
        else:
            print("\n" + "="*50)
            print("KHOI DONG CHE DO PRODUCTION (DESKTOP APP)")
            print("="*50 + "\n")
            
            if not os.path.isdir(FRONTEND_DIST_DIR):
                print("CANH BAO: Khong tim thay thu muc frontend/dist!")
                print("Hay vao thu muc 'frontend' va chay 'npm run build' truoc.\n")
                
            time.sleep(1)  # Đợi Uvicorn thread khởi động
            start_url = "http://localhost:8999"

        window = webview.create_window(
            title="Asia Mystika - Itinerary Generator v3", 
            url=start_url, 
            width=1280, 
            height=800,
            min_size=(1024, 768)
        )
        
        window.events.closed += force_cleanup
        webview.start() 

    except Exception as e:
        print(f"Loi khoi dong: {e}")
        force_cleanup()
