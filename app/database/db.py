import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

# Xác định đường dẫn tuyệt đối đến thư mục gốc của dự án
# __file__ là app/database/db.py, đi ngược lên 3 cấp sẽ tới thư mục gốc
BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DB_DIR = os.path.join(BASE_DIR, "database")

# Tự động tạo thư mục database nếu chưa tồn tại
os.makedirs(DB_DIR, exist_ok=True)

# Định nghĩa đường dẫn đầy đủ tới tệp tin cơ sở dữ liệu mới
DB_PATH = os.path.join(DB_DIR, "app.db")
SQLALCHEMY_DATABASE_URL = f"sqlite:///{DB_PATH}"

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
