// ====== DÁN MÃ BOT TELEGRAM VÀO GIỮA 2 DẤU NHÁY Ở DÒNG DƯỚI ======
var TELEGRAM_TOKEN = 'DAN_MA_BOT_VAO_DAY';
// ==================================================================
/**
 * Cảnh báo rổ hàng CHI TIẾT qua Telegram (7h–21h, kiểm tra mỗi phút, không tốn token Claude).
 * Mỗi phút đọc "version" bản đồ /cms/my. Đổi -> tải các ô bản đồ, so với lần trước,
 * nhắn Telegram: lô nào mới / đổi trạng thái / đổi mô tả-giá / gỡ.
 * Cách bật: chọn hàm caiDat -> bấm Chạy.
 */
var B = 'https://batdongsanphanthiet.vn', UA = { 'User-Agent': 'Mozilla/5.0' };
var BBOX = [107.4, 10.4, 108.8, 11.5];

function caiDat() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('kiemTra').timeBased().everyMinutes(1).create();
  var p = PropertiesService.getScriptProperties();
  ['VERSION', 'O14', 'O14_NGAY'].forEach(function (k) { p.deleteProperty(k); });
  xoaTrangThai(p);
  var trang = docTrang(), o = layO14(p, trang, true), st = quetTrangThai(trang, o);
  luuTrangThai(p, st); p.setProperty('VERSION', trang.ver);
  var ok = guiTelegram('✅ Đã bật cảnh báo rổ hàng CHI TIẾT (7h–21h, mỗi phút). Đang theo dõi ' + Object.keys(st).length + ' tin.');
  if (!ok) throw new Error('Chưa gửi được Telegram: nhớ nhắn "hi" cho bot trước khi chạy.');
}

function kiemTra() {
  var gio = Number(Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'H'));
  if (gio < 7 || gio >= 21) return;
  var p = PropertiesService.getScriptProperties();
  var trang = docTrang(); if (!trang) return;
  var cu = p.getProperty('VERSION');
  if (trang.ver === cu) return;
  var lock = LockService.getScriptLock(); if (!lock.tryLock(1000)) return;
  try {
    var o = layO14(p, trang, false), moi = quetTrangThai(trang, o);
    if (Object.keys(moi).length < 100) return; // lỗi tải, thử lại phút sau
    var cuSt = docTrangThai(p);
    p.setProperty('VERSION', trang.ver); luuTrangThai(p, moi);
    if (!cu || !cuSt) return;
    var dong = soSanh(cuSt, moi, trang.styles);
    var luc = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'HH:mm dd/MM');
    var text = '⚡ Rổ hàng ' + luc + (dong.length ? ': ' + dong.length + ' thay đổi\n' + dong.slice(0, 40).join('\n') +
      (dong.length > 40 ? '\n… và ' + (dong.length - 40) + ' thay đổi khác' : '') : ': CMS vừa cập nhật (vị trí/hình ảnh/chi tiết khác)');
    guiTelegram(text);
  } finally { lock.releaseLock(); }
}

// ---------- đọc trang & ô bản đồ ----------
function docTrang() {
  var h = UrlFetchApp.fetch(B + '/cms/my', { headers: UA, muteHttpExceptions: true }).getContentText();
  var m = h.match(/data-page="app"\s+type="application\/json">([\s\S]*?)<\/script>/);
  if (!m) return null;
  var P = JSON.parse(m[1]).props, s = P.sources[0], styles = {};
  P.styles.forEach(function (x, i) { styles[x.id] = x.name; });
  return { src: s.id, ver: s.id + ':' + s.version, version: s.version, styles: styles };
}
function tileUrl(tr, z, x, y) { return B + '/api/v1/public/map/tiles/' + tr.src + '/' + tr.version + '/' + z + '/' + x + '/' + y + '.mvt'; }
function lon2x(lon, z) { return Math.floor((lon + 180) / 360 * Math.pow(2, z)); }
function lat2y(lat, z) { var r = lat * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * Math.pow(2, z)); }
function taiNhieu(urls) {
  var out = [];
  for (var i = 0; i < urls.length; i += 60) {
    var rs = UrlFetchApp.fetchAll(urls.slice(i, i + 60).map(function (u) { return { url: u, headers: UA, muteHttpExceptions: true }; }));
    rs.forEach(function (r) { out.push(r.getResponseCode() === 200 ? r.getContent() : null); });
  }
  return out;
}
// danh sách ô z14 có dữ liệu: dò lại mỗi ngày 1 lần (để bắt tin ở vùng mới)
function layO14(p, tr, batBuoc) {
  var hom = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  if (!batBuoc && p.getProperty('O14_NGAY') === hom && p.getProperty('O14')) return JSON.parse(p.getProperty('O14'));
  var z12 = [];
  for (var x = lon2x(BBOX[0], 12); x <= lon2x(BBOX[2], 12); x++)
    for (var y = lat2y(BBOX[3], 12); y <= lat2y(BBOX[1], 12); y++) z12.push([x, y]);
  var d12 = taiNhieu(z12.map(function (t) { return tileUrl(tr, 12, t[0], t[1]); })), kids = [];
  z12.forEach(function (t, i) {
    if (d12[i] && d12[i].length > 0) for (var a = 0; a < 4; a++) for (var b = 0; b < 4; b++) kids.push([t[0] * 4 + a, t[1] * 4 + b]);
  });
  var d14 = taiNhieu(kids.map(function (t) { return tileUrl(tr, 14, t[0], t[1]); }));
  var o = kids.filter(function (t, i) { return d14[i] && d14[i].length > 0; });
  p.setProperty('O14', JSON.stringify(o)); p.setProperty('O14_NGAY', hom);
  return o;
}
// trạng thái: mã tin -> [style, mô tả]
function quetTrangThai(tr, o) {
  var st = {}, ds = taiNhieu(o.map(function (t) { return tileUrl(tr, 14, t[0], t[1]); }));
  ds.forEach(function (d) {
    if (!d) return;
    docMVT(d).forEach(function (f) {
      var ma = f.property_code || f.feature_id; if (!ma) return;
      st[ma] = [String(f.style_id || '').slice(0, 8), String(f.description || '').trim().slice(0, 90), String(f.feature_id || '')];
    });
  });
  return st;
}
function tenTT(styles, s8) {
  for (var k in styles) if (k.slice(0, 8) === s8) return styles[k].replace(/^.*\(\s*|\s*\)\s*$/g, '');
  return '?';
}
function soSanh(cu, moi, styles) {
  var d = [];
  for (var ma in moi) {
    var a = cu[ma], b = moi[ma];
    if (!a) d.push({ loai: 'moi', b: b });
    else if (a[0] !== b[0]) d.push({ loai: 'tt', a: a, b: b });
    else if (a[1] !== b[1]) d.push({ loai: 'mota', a: a, b: b });
  }
  for (var m2 in cu) if (!moi[m2]) d.push({ loai: 'go', a: cu[m2] });
  if (!d.length) return [];
  // tải chi tiết các lô thay đổi (tối đa 40)
  var can = d.slice(0, 40), ct = taiChiTiet(can.map(function (x) { return (x.b || x.a)[2]; }));
  var dong = can.map(function (x, i) {
    var c = ct[i], thay;
    if (x.loai === 'moi') thay = '🆕 Tin mới (' + tenTT(styles, x.b[0]) + ')';
    else if (x.loai === 'go') thay = '🗑 Gỡ khỏi rổ hàng';
    else if (x.loai === 'tt') {
      var t = tenTT(styles, x.b[0]);
      thay = /đã/i.test(t) ? '✅ Đã bán' : /tạm/i.test(t) ? '⏸ Tạm ngưng' : '▶️ Mở bán lại';
    } else {
      var g1 = giaTuMoTa(x.a[1]), g2 = c && c.gia != null ? c.gia : giaTuMoTa(x.b[1]);
      thay = (g1 != null && g2 != null && Math.abs(g1 - g2) > 1e-6)
        ? (g2 < g1 ? '🔻 Giảm giá ' : '🔺 Tăng giá ') + fmtGia(g1) + ' → ' + fmtGia(g2)
        : '✏️ Cập nhật tin';
    }
    if (!c) return thay + ' · ' + (x.b || x.a)[1].replace(/\s+/g, ' ');
    return [thay, c.viTri, c.ketCau, c.dienTich, (c.gia != null && !/giá /.test(thay)) ? fmtGia(c.gia) : ''].filter(String).join(' · ');
  });
  if (d.length > 40) dong.push('… và ' + (d.length - 40) + ' thay đổi khác');
  return dong;
}
function taiChiTiet(ids) {
  var ds = taiNhieu(ids.map(function (id) { return B + '/cms/my?feature=' + encodeURIComponent(id || 'x'); }));
  return ds.map(function (d) {
    try {
      var h = Utilities.newBlob(d).getDataAsString('UTF-8');
      var m = h.match(/data-page="app"\s+type="application\/json">([\s\S]*?)<\/script>/);
      var sf = JSON.parse(m[1]).props.selectedFeature; if (!sf || !sf.property) return null;
      var p = sf.property, dt = '';
      if (p.areaValue) {
        dt = (p.areaUnit === 'HECTARE' ? so(p.areaValue) + ' ha' : so(p.areaValue) + ' m²');
        if (p.widthMeters && p.lengthMeters) dt += ' (' + so(p.widthMeters) + '×' + so(p.lengthMeters) + ')';
      }
      var gia = p.priceTotal ? p.priceTotal * ({ BILLION: 1, MILLION: 0.001, THOUSAND: 0.000001 }[p.priceTotalScale] || 1) : null;
      return { viTri: gon(p.location, 70), ketCau: gon(p.currentState, 60), dienTich: dt, gia: gia };
    } catch (e) { return null; }
  });
}
function gon(s, n) { s = String(s || '').replace(/\s+/g, ' ').replace(/[.\s]+$/, '').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
function so(x) { return String(Math.round(x * 100) / 100).replace('.', ','); }
function fmtGia(t) { return t >= 1 ? so(Math.round(t * 1000) / 1000) + ' tỷ' : so(Math.round(t * 1000)) + ' triệu'; }
function giaTuMoTa(s) {
  s = String(s || '');
  var m = s.match(/(\d+(?:[.,]\d+)?)\s*(tỷ|tỉ|ty)(?![\p{L}])/iu);
  if (m) return parseFloat(m[1].replace(',', '.'));
  m = s.match(/(\d+(?:[.,]\d+)?)\s*(triệu|tr)(?![\p{L}\/])(?!\s*\/)/iu);
  return m ? parseFloat(m[1].replace(',', '.')) / 1000 : null;
}

// ---------- lưu trạng thái (chia nhỏ vì mỗi ô nhớ tối đa 9KB) ----------
function luuTrangThai(p, st) {
  xoaTrangThai(p);
  var s = JSON.stringify(st), n = 0, obj = {};
  for (var i = 0; i < s.length; i += 2500) obj['ST_' + (n++)] = s.slice(i, i + 2500);
  obj.ST_N = String(n); p.setProperties(obj);
}
function docTrangThai(p) {
  var n = Number(p.getProperty('ST_N') || 0); if (!n) return null;
  var all = p.getProperties(), s = '';
  for (var i = 0; i < n; i++) s += all['ST_' + i] || '';
  try { return JSON.parse(s); } catch (e) { return null; }
}
function xoaTrangThai(p) {
  var all = p.getProperties();
  Object.keys(all).forEach(function (k) { if (k.indexOf('ST_') === 0) p.deleteProperty(k); });
}

// ---------- giải mã Mapbox Vector Tile (protobuf) ----------
function docMVT(bytes) {
  var b = bytes.map ? bytes : Array.prototype.slice.call(bytes), out = [];
  for (var i = 0; i < b.length; i++) b[i] = b[i] & 255;
  function Reader(buf, s, e) { this.b = buf; this.p = s; this.e = e; }
  Reader.prototype.varint = function () { var r = 0, m = 1, c; do { c = this.b[this.p++]; r += (c & 127) * m; m *= 128; } while (c >= 128); return r; };
  Reader.prototype.skip = function (w) { if (w === 0) this.varint(); else if (w === 1) this.p += 8; else if (w === 2) this.p += this.varint(); else if (w === 5) this.p += 4; };
  function str(buf, s, e) { return Utilities.newBlob(buf.slice(s, e).map(function (x) { return x > 127 ? x - 256 : x; })).getDataAsString('UTF-8'); }
  var r = new Reader(b, 0, b.length);
  while (r.p < r.e) {
    var tag = r.varint(), f = Math.floor(tag / 8), w = tag & 7;
    if (f === 3 && w === 2) {
      var len = r.varint(), L = new Reader(b, r.p, r.p + len); r.p += len;
      var keys = [], vals = [], feats = [];
      while (L.p < L.e) {
        var t2 = L.varint(), f2 = Math.floor(t2 / 8), w2 = t2 & 7;
        if (f2 === 3 && w2 === 2) { var l3 = L.varint(); keys.push(str(b, L.p, L.p + l3)); L.p += l3; }
        else if (f2 === 4 && w2 === 2) {
          var l4 = L.varint(), V = new Reader(b, L.p, L.p + l4), v = null; L.p += l4;
          while (V.p < V.e) {
            var t3 = V.varint(), f3 = Math.floor(t3 / 8), w3 = t3 & 7;
            if (f3 === 1 && w3 === 2) { var l5 = V.varint(); v = str(b, V.p, V.p + l5); V.p += l5; }
            else if ((f3 === 4 || f3 === 5) && w3 === 0) v = V.varint();
            else if (f3 === 7 && w3 === 0) v = !!V.varint();
            else V.skip(w3);
          }
          vals.push(v);
        } else if (f2 === 2 && w2 === 2) { var l6 = L.varint(); feats.push([L.p, L.p + l6]); L.p += l6; }
        else L.skip(w2);
      }
      feats.forEach(function (fr) {
        var F = new Reader(b, fr[0], fr[1]), props = {};
        while (F.p < F.e) {
          var t4 = F.varint(), f4 = Math.floor(t4 / 8), w4 = t4 & 7;
          if (f4 === 2 && w4 === 2) { var l7 = F.varint(), end = F.p + l7; while (F.p < end) { var k = F.varint(), vv = F.varint(); props[keys[k]] = vals[vv]; } }
          else F.skip(w4);
        }
        out.push(props);
      });
    } else r.skip(w);
  }
  return out;
}

// ---------- Telegram ----------
function guiTelegram(text) {
  try {
    var p = PropertiesService.getScriptProperties(), chat = p.getProperty('CHAT');
    var api = 'https://api.telegram.org/bot' + TELEGRAM_TOKEN.trim() + '/';
    if (!chat) {
      var u = JSON.parse(UrlFetchApp.fetch(api + 'getUpdates').getContentText()).result.filter(function (x) { return x.message; });
      if (!u.length) return false;
      chat = String(u[u.length - 1].message.chat.id); p.setProperty('CHAT', chat);
    }
    var r = UrlFetchApp.fetch(api + 'sendMessage', { method: 'post', muteHttpExceptions: true, payload: { chat_id: chat, text: text.slice(0, 4000) } });
    return r.getResponseCode() === 200;
  } catch (e) { return false; }
}
