# Cảnh báo rổ hàng tức thì qua Telegram

- **Google Apps Script** (`apps_script.gs`): mỗi 1 phút đọc "version" bản đồ trên /cms/my (1 lần gọi nhẹ). CMS sửa tin → version đổi → nhắn Telegram ngay, rồi gọi GitHub.
- **GitHub Actions** (`canh_bao.py`): quét toàn bộ, so với lần trước, nhắn Telegram căn nào mới/đổi trạng thái/đổi giá/gỡ (~1–2 phút sau). Thêm 1 lần dự phòng mỗi giờ.
- Không dùng AI, không tốn token. Nghỉ 21h–7h.

## Cài (1 lần)
1. Telegram: nhắn @BotFather → /newbot → nhận **token**. Nhắn bot 1 tin, mở `https://api.telegram.org/bot<TOKEN>/getUpdates` lấy `chat.id`.
2. GitHub (repo riêng tư chứa thư mục này): Settings → Secrets and variables → Actions: `TELEGRAM_TOKEN`, `TELEGRAM_CHAT_ID`.
   Tạo token GitHub (Settings → Developer settings → Fine-grained token, chỉ repo này, quyền Contents: Read and write) cho Apps Script.
3. Mở script.google.com → Dự án mới → dán `apps_script.gs`. Project Settings → Script properties:
   `TELEGRAM_TOKEN`, `TELEGRAM_CHAT_ID`, `GITHUB_TOKEN`, `GITHUB_REPO` (vd `ten-anh/canh-bao-ro-hang`).
4. Chọn hàm `caiDat` → Run → cấp quyền. Xong.
