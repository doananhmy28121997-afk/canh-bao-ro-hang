# Cảnh báo rổ hàng qua Telegram

GitHub tự quét rổ hàng batdongsanphanthiet.vn 15 phút/lần (7h–21h), có biến động (tin mới, đổi trạng thái, đổi giá/mô tả, gỡ tin) thì nhắn Telegram. Không dùng AI, không tốn token.

## Cài (1 lần)
1. Telegram: nhắn @BotFather → /newbot → đặt tên → nhận **token**.
2. Nhắn bot vừa tạo 1 tin bất kỳ, rồi mở `https://api.telegram.org/bot<TOKEN>/getUpdates`, lấy số `chat.id`.
3. Repo GitHub (để **riêng tư**) → Settings → Secrets and variables → Actions → New secret:
   `TELEGRAM_TOKEN`, `TELEGRAM_CHAT_ID`.
4. Tab Actions → "Canh bao ro hang" → Run workflow để chạy thử.
