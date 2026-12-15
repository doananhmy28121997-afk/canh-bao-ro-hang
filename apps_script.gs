/**
 * Canh rổ hàng tức thì (Google Apps Script, miễn phí, chạy mỗi 1 phút).
 * Mỗi phút chỉ gọi 1 lần trang /cms/my để đọc "version" của bản đồ (đổi mỗi khi CMS sửa tin).
 * Version đổi -> nhắn Telegram ngay + gọi GitHub quét chi tiết (biết căn nào, đổi gì, ~1–2 phút sau).
 * Cài: Project Settings > Script properties: TELEGRAM_TOKEN, GITHUB_TOKEN, GITHUB_REPO (vd: ten/canh-bao-ro-hang).
 * Rồi chạy hàm caiDat() 1 lần (cấp quyền) để tạo lịch 1 phút/lần.
 */
function caiDat() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('kiemTra').timeBased().everyMinutes(1).create();
  guiTelegram(PropertiesService.getScriptProperties(), '✅ Đã bật cảnh báo rổ hàng (7h–21h, kiểm tra mỗi phút).');
  kiemTra();
}

function kiemTra() {
  var gio = Number(Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'H'));
  if (gio < 7 || gio >= 21) return; // nghỉ 21h–7h
  var p = PropertiesService.getScriptProperties();
  var html = UrlFetchApp.fetch('https://batdongsanphanthiet.vn/cms/my', {
    headers: { 'User-Agent': 'Mozilla/5.0' }, muteHttpExceptions: true
  }).getContentText();
  var m = html.match(/"sources"\s*:\s*\[\s*\{[^}]*?"id"\s*:\s*"([^"]+)"[^}]*?"version"\s*:\s*(\d+)/);
  if (!m) return;
  var moi = m[1] + ':' + m[2], cu = p.getProperty('VERSION');
  if (moi === cu) return;
  p.setProperty('VERSION', moi);
  if (!cu) return; // lần đầu chỉ ghi nhớ
  var luc = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'HH:mm dd/MM');
  guiTelegram(p, '⚡ Rổ hàng CMS vừa điều chỉnh lúc ' + luc + '. Chi tiết căn nào đổi gửi ngay sau…');
  var gh = p.getProperty('GITHUB_TOKEN'), repo = p.getProperty('GITHUB_REPO');
  if (gh && repo) {
    UrlFetchApp.fetch('https://api.github.com/repos/' + repo + '/dispatches', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + gh, Accept: 'application/vnd.github+json' },
      payload: JSON.stringify({ event_type: 'cms-doi' })
    });
  }
}

function guiTelegram(p, text) {
  var tk = p.getProperty('TELEGRAM_TOKEN'), chat = p.getProperty('TELEGRAM_CHAT_ID');
  if (!chat) { // tự tìm: người vừa nhắn bot gần nhất
    var u = JSON.parse(UrlFetchApp.fetch('https://api.telegram.org/bot' + tk + '/getUpdates').getContentText()).result
      .filter(function (x) { return x.message; });
    if (!u.length) return;
    chat = String(u[u.length - 1].message.chat.id);
    p.setProperty('TELEGRAM_CHAT_ID', chat);
  }
  UrlFetchApp.fetch('https://api.telegram.org/bot' + p.getProperty('TELEGRAM_TOKEN') + '/sendMessage', {
    method: 'post', muteHttpExceptions: true,
    payload: { chat_id: chat, text: text }
  });
}
