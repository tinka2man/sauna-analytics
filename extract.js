/* ページからサ活を読み取る処理（アプリ・ブックマークレット・ショートカットで共通）
   ※ 下の2つの関数は、そのまま文字列化してブックマークレットに埋め込まれるため、
     関数の中に「//」コメントを書かないこと（1行にまとめると壊れる）。 */

function saunaExtract(doc, loc) {
  var m = (loc.pathname || '').match(/\/saunners\/(\d+)/);
  var userId = m ? m[1] : null;
  if (!userId) return { error: 'サウナイキタイの自分のサ活一覧ページ（/saunners/数字）を開いてから実行してください' };
  var postRe = new RegExp('/saunners/' + userId + '/posts/(\\d+)');
  var idOf = function (h) { var x = (h || '').match(postRe); return x ? x[1] : null; };
  var idsIn = function (el) {
    var s = {}; var n = 0;
    el.querySelectorAll('a[href]').forEach(function (a) { var i = idOf(a.getAttribute('href')); if (i && !s[i]) { s[i] = 1; n++; } });
    return { set: s, size: n };
  };
  var out = {}; var order = [];
  var anchors = Array.prototype.slice.call(doc.querySelectorAll('a[href]'));
  anchors.forEach(function (a) {
    var id = idOf(a.getAttribute('href'));
    if (!id || out[id]) return;
    var card = a;
    for (;;) {
      var p = card.parentElement;
      if (!p || p === doc.body || p === doc.documentElement) break;
      var s = idsIn(p);
      if (s.size > 1 || (s.size === 1 && !s.set[id])) break;
      card = p;
    }
    var txt = (card.textContent || '').replace(/\s+/g, ' ');
    var fid = null, fname = '';
    var links = card.querySelectorAll('a[href]');
    for (var k = 0; k < links.length; k++) {
      var mm = (links[k].getAttribute('href') || '').match(/\/saunas\/(\d+)\/?$/);
      var t = (links[k].textContent || '').replace(/\s+/g, ' ').trim();
      if (mm && t) { fid = mm[1]; fname = t; break; }
    }
    var dm = txt.match(/(\d{4})[\/.年-]\s?(\d{1,2})[\/.月-]\s?(\d{1,2})/);
    var date = dm ? dm[1] + '-' + ('0' + dm[2]).slice(-2) + '-' + ('0' + dm[3]).slice(-2) : null;
    var region = null;
    if (fname) {
      var i = txt.indexOf(fname);
      if (i >= 0) {
        var rm = txt.slice(i + fname.length, i + fname.length + 40).match(/^\s*\[\s*([^\]\[\d]{1,12}?)\s*\]/);
        if (rm) region = rm[1];
      }
    }
    var saunaT = [];
    var waterT = [];
    var items = card.querySelectorAll('.p-saunaItemSpec_item');
    for (var u = 0; u < items.length; u++) {
      var im = items[u].querySelector('img');
      var alt = im ? (im.getAttribute('alt') || '') : '';
      var ve = items[u].querySelector('.p-saunaItemSpec_value');
      var vm = ve ? (ve.textContent || '').match(/(\d+(?:\.\d+)?)\s*℃/) : null;
      if (!vm) continue;
      var num = parseFloat(vm[1]);
      if (alt.indexOf('水風呂') >= 0) waterT.push(num);
      else if (alt.indexOf('サウナ') >= 0) saunaT.push(num);
    }
    var rec = { id: id, date: date, facilityId: fid, facilityName: fname, prefecture: region };
    if (saunaT.length) rec.saunaTemps = saunaT;
    if (waterT.length) rec.waterTemps = waterT;
    out[id] = rec;
    order.push(id);
  });
  var profile = null;
  try {
    var og = doc.querySelector('meta[property="og:title"]');
    var name = og ? (og.getAttribute('content') || '') : '';
    name = name.replace(/\s+[|｜\-–—]\s+.*$/, '').replace(/さん(の|のプロフィール).*$/, '').trim();
    var html = doc.documentElement ? doc.documentElement.innerHTML : '';
    var icons = html.match(new RegExp('https://img\\.sauna-ikitai\\.com/profile/' + userId + '_[^"\'\\s)<>]+', 'g')) || [];
    var icon = null;
    for (var q = 0; q < icons.length; q++) { if (/_medium\./.test(icons[q])) { icon = icons[q]; break; } }
    if (!icon && icons.length) icon = icons[0];
    if (name || icon) profile = { name: name || null, iconUrl: icon };
  } catch (e) { profile = null; }
  return { userId: userId, profile: profile, cards: order.map(function (id) { return out[id]; }) };
}

function saunaTool(extract) {
  var KEY = 'sauna-ana-stash';
  var old = document.getElementById('sauna-ana-box');
  if (old) old.remove();
  var box = document.createElement('div');
  box.id = 'sauna-ana-box';
  box.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483647;background:#fff;color:#1f2a44;border:1px solid #cfe0fb;border-radius:16px;padding:14px;font:14px/1.6 -apple-system,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.3);max-width:520px;margin:0 auto';
  var btn = function (label, primary) {
    var b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = 'font:inherit;font-weight:700;border-radius:999px;padding:9px 18px;margin:8px 8px 0 0;cursor:pointer;border:1px solid #0051e0;' + (primary ? 'background:#0051e0;color:#fff' : 'background:#fff;color:#0051e0');
    return b;
  };
  var close = btn('閉じる', false);
  close.onclick = function () { box.remove(); };
  var r = extract(document, location);
  if (r.error || !r.cards.length) {
    box.textContent = r.error || 'このページからサ活を読み取れませんでした（自分のサ活一覧ページを開いているか確認してください）';
    box.appendChild(document.createElement('br'));
    box.appendChild(close);
    document.body.appendChild(box);
    return;
  }
  var stash = {};
  try { stash = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { stash = {}; }
  if (stash.userId && stash.userId !== r.userId) stash = {};
  stash.userId = r.userId;
  stash.cards = stash.cards || {};
  r.cards.forEach(function (c) { stash.cards[c.id] = c; });
  try { localStorage.setItem(KEY, JSON.stringify(stash)); } catch (e) {}
  var all = Object.keys(stash.cards).map(function (k) { return stash.cards[k]; });
  var msg = document.createElement('div');
  msg.innerHTML = '<b>サ活を読み取りました</b><br>このページ ' + r.cards.length + ' 件 / 累計 ' + all.length + ' 件';
  box.appendChild(msg);
  var note = document.createElement('div');
  note.style.cssText = 'font-size:12px;color:#8a94ab';
  note.textContent = '2ページ目以降も読み取るなら、ページを開いてもう一度このブックマークを押してください。終わったら「コピー」を押します。';
  box.appendChild(note);
  var copy = btn('コピー', true);
  copy.onclick = function () {
    var payload = JSON.stringify({ format: 'sauna-ikitai-analytics-update', version: 1, userId: r.userId, profile: r.profile, cards: all, extractedAt: new Date().toISOString() });
    var done = function () {
      try { localStorage.removeItem(KEY); } catch (e) {}
      msg.innerHTML = '<b>コピーしました（' + all.length + ' 件）</b><br>アプリに戻って「貼り付けて更新」を押してください。';
      note.remove(); copy.remove(); clear.remove();
    };
    var fallback = function () {
      var ta = document.createElement('textarea');
      ta.value = payload; ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(ta); ta.focus(); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      if (ok) done(); else { msg.textContent = 'コピーできませんでした。もう一度「コピー」を押してください。'; }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(payload).then(done, fallback); else fallback();
  };
  var clear = btn('累計をクリア', false);
  clear.onclick = function () { try { localStorage.removeItem(KEY); } catch (e) {} box.remove(); };
  box.appendChild(copy); box.appendChild(clear); box.appendChild(close);
  document.body.appendChild(box);
}

function saunaBookmarkletCode() {
  var src = 'var saunaExtract=' + saunaExtract.toString() + ';(' + saunaTool.toString() + ')(saunaExtract);';
  return 'javascript:(function(){' + src.replace(/\s*\n\s*/g, ' ') + '})();';
}
