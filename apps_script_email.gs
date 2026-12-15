/**
 * Cảnh báo rổ hàng qua Gmail (bản đơn giản, không cần Telegram/GitHub).
 * Mỗi 1 phút (7h–21h) đọc "version" bản đồ /cms/my; đổi -> gửi email cho chính anh, Gmail báo lên điện thoại.
 * Cách bật: chọn hàm caiDat ở thanh trên -> bấm Chạy (Run) -> cho phép quyền.
 */
function caiDat() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('kiemTra').timeBased().everyMinutes(1).create();
  PropertiesService.getScriptProperties().deleteProperty('VERSION');
  kiemTra();
  guiMail('✅ Đã bật cảnh báo rổ hàng', 'Từ giờ, 7h–21h, cứ mỗi phút em kiểm tra rổ hàng CMS. Có điều chỉnh là email này báo ngay.');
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
  guiMail('⚡ Rổ hàng CMS vừa điều chỉnh ' + luc,
    'Rổ hàng trên batdongsanphanthiet.vn vừa có tin được sửa lúc ' + luc + '.\nXem: https://batdongsanphanthiet.vn/cms/my');
}

function guiMail(tieuDe, noiDung) {
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), tieuDe, noiDung);
}
