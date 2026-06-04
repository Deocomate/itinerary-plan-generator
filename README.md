# Asia Mystika – Itinerary Generator

Công cụ nội bộ của Asia Mystika dùng để tạo lịch trình và báo giá tour du lịch Việt Nam một cách tự động và trực quan.

## Công nghệ sử dụng

- **Backend:** Python, FastAPI, SQLAlchemy, SQLite, `python-docx` (để xuất file Word).
- **Frontend:** HTML, CSS, Vanilla JavaScript (ES Modules).

## Cài đặt và khởi chạy

### Yêu cầu hệ thống

- Python 3.8 trở lên.

### Các bước cài đặt

1. **Clone repository và di chuyển vào thư mục dự án:**

   ```bash
   cd asia-mystika-itinerary-generator
   ```

2. **Tạo và kích hoạt môi trường ảo (Virtual Environment):**

   ```bash
   python -m venv venv

   # Windows:
   venv\Scripts\activate
   # macOS/Linux:
   source venv/bin/activate
   ```

3. **Cài đặt các thư viện cần thiết:**

   ```bash
   pip install -r requirements.txt
   ```

4. **Khởi tạo dữ liệu mẫu (Seed Database):**
   Chạy script sau để tạo database SQLite (`app.db`) và nạp dữ liệu khách sạn, template mẫu (nếu chưa có):

   ```bash
   python -m app.database.seed
   ```

5. **Chạy ứng dụng:**

   ```bash
   python main.py
   ```

   _Hoặc chạy trực tiếp qua uvicorn:_

   ```bash
   uvicorn main:app --host 127.0.0.1 --port 8000 --reload
   ```

6. Mở trình duyệt và truy cập: **http://localhost:8000**

---

## Hướng dẫn sử dụng

Ứng dụng bao gồm 2 tab chính: **Generator** (Tạo lịch trình) và **Admin** (Quản lý dữ liệu). Trạng thái làm việc của bạn sẽ được lưu tự động xuống bộ nhớ trình duyệt, không sợ mất dữ liệu khi tải lại trang.

### Generator (Wizard 3 bước)

1. **Step 1 – Thông tin chung (General Info):**
   - Tên tour, ngày đi / ngày về (nhập theo định dạng DD/MM/YYYY).
   - Số lượng người lớn, trẻ em. Nếu có trẻ em, bạn cần nhập tuổi để hệ thống tự động loại trừ khi tính toán sức chứa xe (trẻ ≤ 5 tuổi).
   - Chọn gói ăn uống (Meal Plan) và tùy chọn nhóm khách Ấn Độ (Indian group) để thêm ghi chú đặc thù.

2. **Step 2 – Tóm tắt lịch trình (Itinerary Brief):**
   - Tự động sinh ra các dòng tương ứng với số ngày đi tour.
   - Khi gõ tiêu đề lịch trình, hệ thống sẽ tự động tìm kiếm (Auto-match) và áp dụng text chi tiết từ kho Template.
   - Mỗi ngày có thể nhập trực tiếp **Loại xe** và **Hướng dẫn viên** ngay trong lưới lịch trình.
   - Nếu tiêu đề mới, bạn có thể nhấn "Save as new template" để thêm trực tiếp vào kho lưu trữ.

3. **Step 3 – Khách sạn (Accommodation):**
   - Lựa chọn tính giá FIT / GIT.
   - Hệ thống tự động phân tách các chặng lưu trú (stays) theo thành phố dựa vào Step 2.
   - Cho phép chọn hạng sao ưu tiên (3★ / 4★ / 5★) và khách sạn tương ứng.
   - Hỗ trợ chi tiết cực sâu: Loại phòng, số phòng 2-pax/3-pax, Extrabed/Sharebed, FOC, Early check-in, nâng hạng phòng, override giá phòng theo Booking.
   - Hiển thị bảng bóc tách chi phí (Price Breakdown) trực tiếp.

**Generate Document:** Nhấn nút để xem trước file tài liệu ở cột bên phải. Bạn có thể sao chép nhanh (Copy All) hoặc tải về bản báo giá dưới định dạng file Word (`.docx`).

### Admin (Quản lý hệ thống)

- **Templates:** Quản lý kho văn bản chi tiết ngày tour. Lọc theo thành phố, thêm, sửa, xóa các template.
- **Hotels:** Quản lý dữ liệu khách sạn.
  - Cấu hình chung: Hạng sao, ngoại tệ (USD/VND), giá bao gồm VAT hay chưa, cấu hình mùa cao điểm (High season), FOC rules.
  - Cấu hình từng loại phòng: Giá FIT/GIT/High/Low, giá giường phụ, cho phép ghi đè giá linh hoạt (Flexible Price), cắm cờ cảnh báo rủi ro (Red Flag).
- **Import / Export Config:** Xuất toàn bộ dữ liệu cấu hình ra file JSON để sao lưu, và nạp lại khi cần chuyển máy.
- **Reset to Defaults:** Khôi phục hệ thống về trạng thái dữ liệu mẫu ban đầu.

---

## Cấu trúc thư mục chính

```text
.
├── app/
│   ├── api/routes/          # Các REST API (generator, hotels, templates)
│   ├── database/            # Khởi tạo db, script seed data, file seed JSON
│   ├── models/              # Khai báo cấu trúc bảng (SQLAlchemy) & validation (Pydantic)
│   └── services/            # Chứa module sinh file DOCX (`docx_builder.py`)
├── database/                # Thư mục chứa cơ sở dữ liệu (app.db)
├── template/
│   ├── assets/              # Mã nguồn CSS, Vanilla JS, thư mục hình ảnh
│   │   ├── css/
│   │   └── js/              # JS chia theo component, admin, xử lý logic lõi
│   └── index.html           # File giao diện gốc
├── main.py                  # File cấu hình khởi chạy FastAPI
├── requirements.txt         # Khai báo thư viện Python cần thiết
└── README.md
```
