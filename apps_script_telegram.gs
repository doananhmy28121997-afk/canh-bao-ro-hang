// ====== DÁN MÃ BOT TELEGRAM VÀO GIỮA 2 DẤU NHÁY Ở DÒNG DƯỚI ======
var TELEGRAM_TOKEN = 'DAN_MA_BOT_VAO_DAY';
// ==================================================================

/**
 * Cảnh báo rổ hàng qua Telegram. Mỗi 1 phút (7h–21h) đọc "version" bản đồ /cms/my;
 * đổi -> nhắn Telegram ngay. Telegram lỗi thì gửi Gmail (tối đa 1 email/10 phút).
 * Cách bật: dán mã bot ở trên, bấm Ctrl+S, chọn hàm caiDat -> bấm Chạy.
 */
function caiDat() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('kiemTra').timeBased().everyMinutes(1).create();
  var p = PropertiesService.getScriptProperties();
  p.deleteProperty('VERSION'); p.deleteProperty('CHAT');
  kiemTra();
  var ok = guiTelegram('✅ Đã bật cảnh báo rổ hàng qua Telegram (7h–21h, kiểm tra mỗi phút).');
  if (!ok) throw new Error('Chưa gửi được Telegram: kiểm tra mã bot, và nhớ bấm Start trong bot trước khi chạy.');
}

function kiemTra() {
  var gio = Number(Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'H'));
  if (gio < 7 || gio >= 21) return;
  var html = UrlFetchApp.fetch('https://batdongsanphanthiet.vn/cms/my', {
    headers: { 'User-Agent': 'Mozilla/5.0' }, muteHttpExceptions: true
  }).getContentText();
  var m = html.match(/"sources"\s*:\s*\[\s*\{[^}]*?"id"\s*:\s*"([^"]+)"[^}]*?"version"\s*:\s*(\d+)/);
  if (!m) return;
  var p = PropertiesService.getScriptProperties();
  var moi = m[1] + ':' + m[2], cu = p.getProperty('VERSION');
  if (moi === cu) return;
  p.setProperty('VERSION', moi);
  if (!cu) return;
  var luc = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'HH:mm dd/MM');
  var text = '⚡ Rổ hàng CMS vừa điều chỉnh lúc ' + luc + '\nhttps://batdongsanphanthiet.vn/cms/my';
  if (!guiTelegram(text)) guiMailDuPhong(text);
}

function guiTelegram(text) {
  try {
    var p = PropertiesService.getScriptProperties(), chat = p.getProperty('CHAT');
    var api = 'https://api.telegram.org/bot' + TELEGRAM_TOKEN.trim() + '/';
    if (!chat) { // tự tìm: người vừa bấm Start / nhắn bot gần nhất
      var u = JSON.parse(UrlFetchApp.fetch(api + 'getUpdates').getContentText()).result
        .filter(function (x) { return x.message; });
      if (!u.length) return false;
      chat = String(u[u.length - 1].message.chat.id);
      p.setProperty('CHAT', chat);
    }
    var r = UrlFetchApp.fetch(api + 'sendMessage', {
      method: 'post', muteHttpExceptions: true, payload: { chat_id: chat, text: text }
    });
    return r.getResponseCode() === 200;
  } catch (e) { return false; }
}

function guiMailDuPhong(text) {
  var p = PropertiesService.getScriptProperties(), last = Number(p.getProperty('MAIL_LUC') || 0);
  if (Date.now() - last < 10 * 60 * 1000) return;
  p.setProperty('MAIL_LUC', String(Date.now()));
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), text.split('\n')[0], text);
}
