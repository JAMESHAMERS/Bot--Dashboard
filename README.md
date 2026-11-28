# Prediction Market Bot · Dashboard (demo)

Giao diện dashboard dạng "terminal" cho bot giao dịch thị trường dự đoán (crypto 5M UP/DOWN).
Web tĩnh thuần HTML/CSS/JS — không cần cài đặt, không cần build. **Toàn bộ số liệu là mô phỏng.**

## Cấu trúc
```
index.html   – bố cục các panel
style.css    – giao diện dark terminal, responsive (desktop / tablet / mobile)
app.js       – bộ mô phỏng dữ liệu + vẽ biểu đồ bằng Canvas
```

## Đưa lên GitHub Pages
1. Vào https://github.com/new → đặt tên repo (vd: `bot-dashboard`) → **Public** → Create.
2. Bấm **uploading an existing file** → kéo thả 3 file `index.html`, `style.css`, `app.js` (và README) → **Commit changes**.
3. Vào **Settings → Pages** → *Source*: **Deploy from a branch** → Branch: **main**, thư mục **/ (root)** → **Save**.
4. Đợi 1–2 phút, trang chạy tại: `https://<username>.github.io/Bot--Dashboard/`

Hoặc bằng dòng lệnh:
```bash
git init && git add . && git commit -m "dashboard"
git branch -M main
git remote add origin https://github.com/<username>/Bot--Dashboard.git
git push -u origin main
```

## Chạy thử trên máy
Mở trực tiếp `index.html` bằng trình duyệt, hoặc `python3 -m http.server 8000` rồi vào http://localhost:8000

## Nối dữ liệu thật
Trong `app.js`, các hàm `tickData()`, `newTrade()`, `tickCandle()`, `kStep()` đang sinh số ngẫu nhiên.
Thay bằng dữ liệu từ WebSocket/API của bạn (ví dụ cập nhật object `S` và các mảng `candles`, `osE`, `K.obs`…), phần vẽ giữ nguyên.
