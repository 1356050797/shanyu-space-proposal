/* =========================================================
   山屿空间 · 方案汇报站 管理后台（纯静态，无后端）
   生成物只有两样：新页面 html + 更新后的 index.html
   线上/服务器上的文件仍由你手动替换，程序不会改动任何现有页面
   ========================================================= */

var CDN = 'https://cdn.jsdelivr.net/gh/1356050797/shanyu-space-proposal@main/';
var ADMIN_PASS = 'shanyu2026';

/* ---------------- 小工具 ---------------- */
function esc(s) {
  return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}
function htmlEsc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function pad2(n) { return String(n).padStart(2, '0'); }
function extOf(file) {
  var n = (file.name || '').toLowerCase();
  var m = /\.(jpe?g|png|webp)$/.exec(n);
  if (m) return m[1] === 'jpeg' ? 'jpg' : m[1];
  if (file.type === 'image/png') return 'png';
  if (file.type === 'image/webp') return 'webp';
  return 'jpg';
}
function schemeEn(i) { return String.fromCharCode(65 + i); }

/* ---------------- 1. 页面数据块 ---------------- */
function srcExpr(project, path) {
  return project.prefix === 'rel' ? "'" + path + "'" : "CDN+'" + path + "'";
}

function buildDataBlock(project) {
  var slug = project.slug;
  var lines = [];
  lines.push('const IMG = {');
  var imgParts = project.rooms.map(function (r) {
    var arr = r.files.map(function (f, i) {
      return srcExpr(project, slug + '/ref/' + r.key + '-' + i + '.' + extOf(f));
    });
    return '  ' + r.key + ':[' + arr.join(',') + ']';
  });
  lines.push(imgParts.join(',\n'));
  lines.push('};');
  lines.push('const ROOMS=[');
  var roomParts = project.rooms.map(function (r, i) {
    return "  {key:'" + r.key + "', no:'" + pad2(i + 1) + "', name:'" + esc(r.name) +
      "', en:'" + esc(r.en) + "'}";
  });
  lines.push(roomParts.join(',\n'));
  lines.push('];');
  return lines.join('\n');
}

function buildPlansBlock(project) {
  var slug = project.slug;
  var origLabel = (project.origLabel || '原始结构').trim() || '原始结构';
  var orig = 'src:' + srcExpr(project, slug + '/plan-original.' + extOf(project.planOriginal));
  var schemes = project.plans.map(function (f, i) {
    var lb = ((project.planLabels || [])[i] || '').trim() || ('方案' + '一二三四五六七八九十'[i]);
    return "    {label:'" + esc(lb) + "',en:'SCHEME " + schemeEn(i) +
      "',src:" + srcExpr(project, slug + '/plan-' + (i + 1) + '.' + extOf(f)) + '}';
  });
  return [
    'const PLAN_DATA={',
    "  original:{label:'" + esc(origLabel) + "',en:'ORIGINAL'," + orig + '},',
    '  schemes:[',
    schemes.join(',\n'),
    '  ]',
    '};'
  ].join('\n');
}

/* ---------------- 2. 生成页面 ---------------- */
function buildPage(tpl, project) {
  var slug = project.slug;
  var base = project.prefix === 'rel' ? '' : CDN;
  var planOrigUrl = base + slug + '/plan-original.' + extOf(project.planOriginal);
  var planFirstUrl = base + slug + '/plan-1.' + extOf(project.plans[0]);

  var out = tpl;
  out = out.replace(/\{\{TITLE\}\}/g, esc(project.name) + ' ' + esc(project.unit) + '｜方案简报');
  out = out.replace(/\{\{PROJECT\}\}/g, esc(project.name));
  out = out.replace(/\{\{UNIT\}\}/g, esc(project.unit));
  out = out.replace(/\{\{CLIENT\}\}/g, esc(project.client));
  out = out.replace(/\{\{DATE\}\}/g, esc(project.date));
  out = out.replace(/\{\{DATA\}\}/g, buildDataBlock(project));
  out = out.replace(/\{\{PLANS\}\}/g, buildPlansBlock(project));
  out = out.replace(/\{\{PLAN_ORIGINAL\}\}/g, planOrigUrl);
  out = out.replace(/\{\{PLAN_FIRST\}\}/g, planFirstUrl);

  /* 可自定义文案（留空则用默认值） */
  var T = project.texts || {};
  var diff = function (v, d) { return htmlEsc((v && String(v).trim()) ? v : d); };
  out = out.replace(/\{\{SUBTITLE\}\}/g, diff(T.subtitle, '室内设计 · 全案提案'));
  out = out.replace(/\{\{TAGLINE\}\}/g, diff(T.tagline, 'DESIGN PROPOSAL ／ 方案简报'));
  out = out.replace(/\{\{SUFFIX\}\}/g, diff(T.suffix, '空间提案'));
  out = out.replace(/\{\{NAV1\}\}/g, diff(T.nav1, '布局对照'));
  out = out.replace(/\{\{NAV2\}\}/g, diff(T.nav2, '空间图册'));
  out = out.replace(/\{\{NAV3\}\}/g, diff(T.nav3, '结语'));
  out = out.replace(/\{\{THANKS\}\}/g, diff(T.thanks, '感谢观看'));
  out = out.replace(/\{\{WORKS\}\}/g, diff(T.works, 'SHANYU SPACE DESIGN WORKS'));
  return out;
}

/* ---------------- 3. 解析 / 重建 index.html 的 PROPOSALS ---------------- */
function findArrayRange(text, varName) {
  var key = 'const ' + varName;
  var start = text.indexOf(key);
  if (start < 0) return null;
  var open = text.indexOf('[', start);
  if (open < 0) return null;
  var depth = 0, inStr = null, esc2 = false;
  for (var i = open; i < text.length; i++) {
    var ch = text[i];
    if (inStr) {
      if (esc2) { esc2 = false; continue; }
      if (ch === '\\') { esc2 = true; continue; }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === "'" || ch === '"') { inStr = ch; continue; }
    if (ch === '[') depth++;
    else if (ch === ']') { depth--; if (depth === 0) return { open: open, close: i }; }
  }
  return null;
}

function splitBlocks(inner) {
  var blocks = [], depth = 0, inStr = null, esc2 = false, start = -1;
  for (var i = 0; i < inner.length; i++) {
    var ch = inner[i];
    if (inStr) {
      if (esc2) { esc2 = false; continue; }
      if (ch === '\\') { esc2 = true; continue; }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === "'" || ch === '"') { inStr = ch; continue; }
    if (ch === '{') { if (depth === 0) start = i; depth++; }
    else if (ch === '}') { depth--; if (depth === 0 && start >= 0) { blocks.push(inner.slice(start, i + 1)); start = -1; } }
  }
  return blocks;
}

function parseEntries(indexText, varName) {
  var range = findArrayRange(indexText, varName || 'PROPOSALS');
  if (!range) return null;
  var inner = indexText.slice(range.open + 1, range.close);
  var blocks = splitBlocks(inner);
  return blocks.map(function (b) {
    var o = {};
    /* 同一客户多版提案：pages:[{label:'提案 1',href:'a.html'}, …] */
    var pm = /pages\s*:\s*\[([\s\S]*?)\]\s*(?=,|\}|$)/.exec(b);
    if (pm) {
      var list = [], re2 = /\{[^{}]*\}/g, m2;
      while ((m2 = re2.exec(pm[1]))) {
        var o2 = {}, r2 = /(\w+)\s*:\s*'((?:[^'\\]|\\.)*)'/g, m3;
        while ((m3 = r2.exec(m2[0]))) o2[m3[1]] = m3[2].replace(/\\'/g, "'");
        if (o2.href) list.push({ label: o2.label || '', href: o2.href });
      }
      if (list.length) o.pages = list;
      b = b.replace(pm[0], '');
    }
    var re = /(\w+)\s*:\s*'((?:[^'\\]|\\.)*)'|(\w+)\s*:\s*(-?\d+(?:\.\d+)?)/g, m;
    while ((m = re.exec(b))) {
      if (m[1] !== undefined) o[m[1]] = m[2].replace(/\\'/g, "'").replace(/\\\\/g, '\\');
      else o[m[3]] = Number(m[4]);
    }
    return o;
  });
}

function entryText(e, i) {
  var order = ['no', 'name', 'unit', 'client', 'date', 'spaces', 'shots', 'href', 'cover'];
  var lines = [];
  order.forEach(function (k) {
    if (k === 'href' && e.pages && e.pages.length) {
      lines.push("    href:'" + esc(e.pages[0].href) + "'");
      return;
    }
    if (e[k] === undefined || e[k] === null || e[k] === '') return;
    var v = (typeof e[k] === 'number') ? e[k] : "'" + esc(e[k]) + "'";
    lines.push('    ' + k + ':' + v);
  });
  if (e.pages && e.pages.length) {
    var items = e.pages.slice(0, 6).map(function (g, k) {
      return "{label:'" + esc(g.label || ('提案 ' + (k + 1))) + "',href:'" + esc(g.href) + "'}";
    }).join(',');
    lines.push('    pages:[' + items + ']');
  }
  return '  {\n' + lines.join(',\n') + '\n  }';
}

/* 同一客户（项目名 + 房号相同）再出一版时，并到原来那一栏里 */
function mergeEntry(entries, entry) {
  for (var i = 0; i < entries.length; i++) {
    var e = entries[i];
    if (e.name === entry.name && e.unit === entry.unit) {
      var pages = (e.pages && e.pages.length)
        ? e.pages.slice()
        : (e.href ? [{ label: '提案 1', href: e.href }] : []);
      var exists = pages.some(function (g) { return g.href === entry.href; });
      if (!exists) {
        if (pages.length >= 6) throw new Error('这个客户已经有 6 版提案，先删掉一版再发');
        pages.push({ label: '提案 ' + (pages.length + 1), href: entry.href });
      }
      e.pages = pages;
      e.href = pages[0].href;
      e.cover = e.cover || entry.cover;
      e.spaces = entry.spaces;
      e.shots = entry.shots;
      e.date = entry.date || e.date;
      return entries;
    }
  }
  entries.push(entry);
  return entries;
}

function buildIndex(indexText, entries) {
  var range = findArrayRange(indexText, 'PROPOSALS');
  if (!range) return null;
  var body = entries.map(function (e, i) {
    var copy = Object.assign({}, e);
    copy.no = pad2(i + 1);
    return entryText(copy, i);
  }).join(',\n');
  var arr = 'const PROPOSALS = [\n' + body + (body ? '\n' : '');
  return indexText.slice(0, indexText.indexOf('const PROPOSALS')) + arr + indexText.slice(range.close);
}

/* ---------------- 4. 极简 ZIP（store，无压缩） ---------------- */
var CRC_TABLE = (function () {
  var t = new Uint32Array(256);
  for (var n = 0; n < 256; n++) {
    var c = n;
    for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(u8) {
  var c = 0xFFFFFFFF;
  for (var i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function makeZip(files) {
  var enc = new TextEncoder();
  var parts = [], central = [], offset = 0;
  files.forEach(function (f) {
    var name = enc.encode(f.name);
    var data = f.data;
    var crc = crc32(data);
    var lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true);
    lh.setUint16(4, 20, true);
    lh.setUint16(6, 0x0800, true);
    lh.setUint16(8, 0, true);
    lh.setUint16(10, 0, true);
    lh.setUint16(12, 0x21, true);
    lh.setUint32(14, crc, true);
    lh.setUint32(18, data.length, true);
    lh.setUint32(22, data.length, true);
    lh.setUint16(26, name.length, true);
    lh.setUint16(28, 0, true);
    parts.push(new Uint8Array(lh.buffer), name, data);
    central.push({ name: name, crc: crc, size: data.length, offset: offset });
    offset += 30 + name.length + data.length;
  });
  var cdStart = offset, cdParts = [];
  central.forEach(function (c) {
    var d = new DataView(new ArrayBuffer(46));
    d.setUint32(0, 0x02014b50, true);
    d.setUint16(4, 20, true);
    d.setUint16(6, 20, true);
    d.setUint16(8, 0x0800, true);
    d.setUint16(10, 0, true);
    d.setUint16(12, 0, true);
    d.setUint16(14, 0x21, true);
    d.setUint32(16, c.crc, true);
    d.setUint32(20, c.size, true);
    d.setUint32(24, c.size, true);
    d.setUint16(28, c.name.length, true);
    d.setUint16(30, 0, true);
    d.setUint16(32, 0, true);
    d.setUint16(34, 0, true);
    d.setUint16(36, 0, true);
    d.setUint32(38, 0, true);
    d.setUint32(42, c.offset, true);
    cdParts.push(new Uint8Array(d.buffer), c.name);
    offset += 46 + c.name.length;
  });
  var eocd = new DataView(new ArrayBuffer(22));
  eocd.setUint32(0, 0x06054b50, true);
  eocd.setUint16(8, central.length, true);
  eocd.setUint16(10, central.length, true);
  eocd.setUint32(12, offset - cdStart, true);
  eocd.setUint32(16, cdStart, true);
  return new Blob(parts.concat(cdParts, [new Uint8Array(eocd.buffer)]), { type: 'application/zip' });
}

/* ---------------- 5. 组装整包 ---------------- */
function makePackage(project, tpl, indexText, entries) {
  var files = [];
  var slug = project.slug;
  var pageHtml = buildPage(tpl, project);
  var newIndex = buildIndex(indexText, entries);
  files.push({ name: project.page + '.html', data: new TextEncoder().encode(pageHtml) });
  files.push({ name: 'index.html', data: new TextEncoder().encode(newIndex) });
  files.push({
    name: slug + '/plan-original.' + extOf(project.planOriginal),
    data: project.planOriginal.data
  });
  project.plans.forEach(function (f, i) {
    files.push({ name: slug + '/plan-' + (i + 1) + '.' + extOf(f), data: f.data });
  });
  project.rooms.forEach(function (r) {
    r.files.forEach(function (f, i) {
      files.push({ name: slug + '/ref/' + r.key + '-' + i + '.' + extOf(f), data: f.data });
    });
  });
  files.push({ name: '上传说明.txt', data: new TextEncoder().encode(readme(project)) });
  return { blob: makeZip(files), files: files, pageHtml: pageHtml, indexHtml: newIndex, names: files.map(f => f.name) };
}

function readme(p) {
  return [
    '山屿空间 · 方案汇报站 新增项目包',
    '',
    '1) 把 ' + p.page + '.html 放到站点根目录（与 index.html 同级）',
    '2) 把 ' + p.slug + '/ 整个文件夹放到站点根目录',
    '3) 用包里的 index.html 覆盖站点的 index.html（原有项目条目保持不变）',
    '4) 推到 GitHub 或上传到自己服务器的同一目录，刷新即可看到',
    '',
    '页面地址：/' + p.page + '.html',
    '图片目录：/' + p.slug + '/',
    '',
    '迁移到自己服务器时：把站点所有文件原样拷贝到 nginx 站点根目录即可，',
    '无需数据库、无需后端；若图片仍想走加速，可继续用 jsDelivr，',
    '也可以把 _template.html 里的 CDN 常量改成你自己服务器的绝对路径。'
  ].join('\n');
}

/* ---------------- 5.4 离线单页：图片直接内嵌进 html ---------------- */
function loadBitmap(u8, type) {
  var blob = new Blob([u8], { type: type || 'image/jpeg' });
  if (window.createImageBitmap) return createImageBitmap(blob);
  return new Promise(function (res, rej) {
    var url = URL.createObjectURL(blob), im = new Image();
    im.onload = function () { URL.revokeObjectURL(url); res(im); };
    im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('图片无法解码')); };
    im.src = url;
  });
}

function blobToB64(blob) {
  return new Promise(function (res, rej) {
    var fr = new FileReader();
    fr.onload = function () {
      var s = String(fr.result), c = s.indexOf(','), semi = s.indexOf(';');
      res({ mime: s.slice(5, semi), data: s.slice(c + 1) });
    };
    fr.onerror = function () { rej(new Error('读取图片失败')); };
    fr.readAsDataURL(blob);
  });
}

/* 压成 WebP（浏览器不支持时退回 JPEG），返回 {mime, data(base64)} */
function encodeImage(src, maxEdge, quality) {
  return new Promise(function (res, rej) {
    try {
      var w = src.width || src.naturalWidth, h = src.height || src.naturalHeight;
      if (!w || !h) throw new Error('图片尺寸读取失败');
      var sc = Math.min(1, maxEdge / Math.max(w, h));
      var cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(w * sc));
      cv.height = Math.max(1, Math.round(h * sc));
      cv.getContext('2d').drawImage(src, 0, 0, cv.width, cv.height);
      if (!cv.toBlob) {
        var s = cv.toDataURL('image/jpeg', quality), c = s.indexOf(',');
        res({ mime: 'image/jpeg', data: s.slice(c + 1) });
        return;
      }
      cv.toBlob(function (b) {
        if (!b) {
          var s2 = cv.toDataURL('image/jpeg', quality), c2 = s2.indexOf(',');
          res({ mime: 'image/jpeg', data: s2.slice(c2 + 1) });
          return;
        }
        blobToB64(b).then(res, rej);
      }, 'image/webp', quality);
    } catch (e) { rej(e); }
  });
}

/* 生成自包含 html：所有图片变成 data: 内联，单文件可离线打开 */
function buildOfflinePage(project, tpl, onStep) {
  var rel = Object.assign({}, project, { prefix: 'rel' });
  var html = buildPage(tpl, rel);
  var list = [];
  list.push({ path: project.slug + '/plan-original.' + extOf(project.planOriginal), file: project.planOriginal, edge: 5000, q: 0.9 });
  project.plans.forEach(function (f, i) {
    list.push({ path: project.slug + '/plan-' + (i + 1) + '.' + extOf(f), file: f, edge: 5000, q: 0.9 });
  });
  project.rooms.forEach(function (r) {
    r.files.forEach(function (f, i) {
      list.push({ path: project.slug + '/ref/' + r.key + '-' + i + '.' + extOf(f), file: f, edge: 1400, q: 0.8 });
    });
  });
  var idx = 0;
  function step() {
    if (idx >= list.length) return Promise.resolve(html);
    var it = list[idx++];
    onStep('正在把图片压进网页 ' + idx + '/' + list.length + '…');
    return loadBitmap(it.file.data, it.file.type)
      .then(function (bmp) { return encodeImage(bmp, it.edge, it.q); })
      .then(function (o) {
        html = html.split(it.path).join('data:' + o.mime + ';base64,' + o.data);
      })
      .then(step);
  }
  return step();
}

/* ---------------- 5.6 读取已发布页面，回填表单 ---------------- */
function sliceBalanced(text, pos) {
  var open = text[pos];
  if (open !== '{' && open !== '[') return null;
  var depth = 0, inStr = null, escq = false, i, ch;
  for (i = pos; i < text.length; i++) {
    ch = text[i];
    if (inStr) {
      if (escq) { escq = false; continue; }
      if (ch === '\\') { escq = true; continue; }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === "'" || ch === '"') { inStr = ch; continue; }
    if (ch === '{' || ch === '[') depth++;
    else if (ch === '}' || ch === ']') { depth--; if (depth === 0) return text.slice(pos, i + 1); }
  }
  return null;
}

function readConst(text, name) {
  var key = 'const ' + name;
  var i = text.indexOf(key);
  if (i < 0) return null;
  var p = i + key.length;
  while (p < text.length && text[p] !== '{' && text[p] !== '[') p++;
  return sliceBalanced(text, p);
}

function evalLiteral(src) {
  if (!src) return null;
  return Function('"use strict";return (' + src + ');')();
}

function readPageTexts(html) {
  var doc = new DOMParser().parseFromString(html, 'text/html');
  var q = function (sel) {
    var el = doc.querySelector(sel);
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
  };
  var clientEl = doc.querySelector('[data-edit="client"]');
  var suffix = '';
  if (clientEl && clientEl.parentNode) {
    suffix = clientEl.parentNode.textContent.replace(clientEl.textContent, '').replace(/\s+/g, ' ').trim();
  }
  return {
    subtitle: q('#cover .top span'),
    tagline: q('.tagline'),
    suffix: suffix,
    nav1: q('#dots a:nth-of-type(2) em'),
    nav2: q('#dots a:nth-of-type(3) em'),
    nav3: q('#dots a:nth-of-type(4) em'),
    thanks: q('.thx'),
    works: q('#end .en') || q('.loader .en'),
    project: q('[data-edit="project"]'),
    unit: q('[data-edit="unit"]'),
    client: q('[data-edit="client"]'),
    date: q('[data-edit="date"]'),
    origLabel: (function () {
      var m = /original\s*:\s*\{[^}]*label\s*:\s*'([^']*)'/.exec(html);
      return m ? m[1] : '';
    })()
  };
}

/* 同一个文件在 jsDelivr / raw / GitHub Pages 上的等价地址，逐个试，谁通用谁 */
function srcAlternates(src) {
  var out = [src], m;
  m = /^https?:\/\/cdn\.jsdelivr\.net\/gh\/([^\/]+)\/([^@\/]+)@([^\/]+)\/(.+)$/.exec(src);
  if (m) {
    out.push('https://raw.githubusercontent.com/' + m[1] + '/' + m[2] + '/' + m[3] + '/' + m[4]);
    out.push('https://' + m[1] + '.github.io/' + m[2] + '/' + m[4]);
  }
  m = /^https?:\/\/raw\.githubusercontent\.com\/([^\/]+)\/([^\/]+)\/([^\/]+)\/(.+)$/.exec(src);
  if (m) {
    out.push('https://cdn.jsdelivr.net/gh/' + m[1] + '/' + m[2] + '@' + m[3] + '/' + m[4]);
    out.push('https://' + m[1] + '.github.io/' + m[2] + '/' + m[4]);
  }
  m = /^https?:\/\/([a-z0-9\-]+)\.github\.io\/([^\/]+)\/(.+)$/.exec(src);
  if (m) {
    out.push('https://raw.githubusercontent.com/' + m[1] + '/' + m[2] + '/main/' + m[3]);
    out.push('https://cdn.jsdelivr.net/gh/' + m[1] + '/' + m[2] + '@main/' + m[3]);
  }
  if (/^https?:\/\//.test(src) === false) {
    out.push(location.origin + '/' + src.replace(/^\.?\//, ''));
  }
  return out.filter(function (u, i) { return out.indexOf(u) === i; });
}

function fetchAsFile(src, asName) {
  var baseName = asName || decodeURIComponent(String(src).split('?')[0].split('#')[0].split('/').pop() || 'img.jpg');
  if (/^data:/.test(src)) {
    return fetch(src).then(function (r) { return r.blob(); }).then(function (b) {
      return new File([b], baseName, { type: b.type || 'image/jpeg' });
    });
  }
  var urls = srcAlternates(src), i = 0, errs = [];
  function next() {
    if (i >= urls.length) throw new Error('取图失败：' + (errs.join(' / ') || src));
    var u = urls[i++];
    return fetch(u, { mode: 'cors', cache: 'force-cache' }).then(function (r) {
      if (!r.ok) { errs.push(r.status + ' ' + u.replace(/^https?:\/\//, '').split('/')[0]); return next(); }
      return r.blob().then(function (b) {
        return new File([b], baseName, { type: b.type || 'image/jpeg' });
      });
    }).catch(function () { errs.push('网络 ' + u.replace(/^https?:\/\//, '').split('/')[0]); return next(); });
  }
  return Promise.resolve().then(next);
}

/* 读取一个已发布页面，返回结构化数据（图片已下载成 File） */
function readPublishedPage(href, onStep) {
  var htmlText = '';
  return fetch(href, { cache: 'no-store' })
    .then(function (r) {
      if (!r.ok) throw new Error('页面打不开（' + r.status + '）：' + href);
      return r.text();
    })
    .then(function (t) {
      htmlText = t;
      onStep('已读取 ' + href + '，开始解析…');
      var cdnM = /const CDN\s*=\s*'([^']*)'/.exec(t);
      var origin = cdnM ? cdnM[1] : '';
      var imgSrc = readConst(t, 'IMG');
      if (!imgSrc) throw new Error('这个页面没有 IMG 数据，可能是更早的版本');
      var useCdn = /CDN\s*\+/.test(imgSrc);
      var IMG = evalLiteral(imgSrc.replace(/CDN\s*\+/g, ''));
      var ROOMS = evalLiteral(readConst(t, 'ROOMS')) || [];
      var PLAN = evalLiteral(readConst(t, 'PLAN_DATA')) || { schemes: [] };
      var T = readPageTexts(t);
      var abs = function (u) {
        if (!u) return u;
        return /^(https?:|data:)/.test(u) ? u : (origin + u);
      };
      var slugMatch = /([^\/'"\s]+)\/ref\//.exec(imgSrc);
      var slug = slugMatch ? slugMatch[1] : '';

      var jobs = [];
      jobs.push({ kind: 'plan', src: abs(PLAN.original && PLAN.original.src) });
      (PLAN.schemes || []).forEach(function (s) { jobs.push({ kind: 'plan', src: abs(s.src) }); });
      ROOMS.forEach(function (r) {
        (IMG[r.key] || []).forEach(function (u) { jobs.push({ kind: 'ref', key: r.key, src: abs(u) }); });
      });

      var out = {
        html: t, slug: slug, prefix: useCdn ? 'cdn' : 'rel', texts: T,
        rooms: ROOMS.map(function (r) { return { key: r.key, name: r.name, en: r.en, files: [] }; }),
        planFiles: [], planOriginal: null,
        planLabels: (PLAN.schemes || []).map(function (s) { return s.label; }),
        origLabel: (PLAN.original && PLAN.original.label) || T.origLabel,
        refUrls: {}
      };

      var idx = 0;
      out.failed = [];
      function step() {
        if (idx >= jobs.length) return Promise.resolve(out);
        var j = jobs[idx++];
        onStep('下载图片 ' + idx + '/' + jobs.length + '…');
        return fetchAsFile(j.src).then(function (f) {
          if (j.kind === 'plan') {
            if (!out.planOriginal) out.planOriginal = f;
            else out.planFiles.push(f);
          } else {
            var room = out.rooms.filter(function (r) { return r.key === j.key; })[0];
            if (room) room.files.push(f);
            out.refUrls[f.name] = j.src;
          }
        }).catch(function (e) {
          out.failed.push((j.src || '') + '（' + (e && e.message ? e.message : '未知') + '）');
        }).then(step);
      }
      return step();
    });
}

/* ---------------- 5.5 发布通道 ---------------- */
function bytesToBase64(u8) {
  var s = '', CH = 0x8000;
  for (var i = 0; i < u8.length; i += CH) {
    s += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
  }
  return btoa(s);
}

/* 探测服务器通道（api.php 是否存在） */
function detectApi() {
  return fetch('api.php?ping=1', { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { return (j && j.ok) ? j : null; })
    .catch(function () { return null; });
}

/* 通道 A：发到自己服务器的 api.php */
function serverPublish(zipBlob, pass, onStep) {
  var fd = new FormData();
  fd.append('pass', pass);
  fd.append('zip', zipBlob, 'pkg.zip');
  onStep('上传到服务器…');
  return fetch('api.php', { method: 'POST', body: fd }).then(function (r) {
    return r.text().then(function (t) {
      var j;
      try { j = JSON.parse(t); } catch (e) { throw new Error('服务器返回异常：' + t.slice(0, 160)); }
      if (!r.ok || !j.ok) throw new Error(j.error || ('HTTP ' + r.status));
      return j;
    });
  });
}

/* 通道 B：直接提交到 GitHub 仓库（Git Data API，一次提交） */
function githubPublish(files, cfg, onStep) {
  var base = 'https://api.github.com/repos/' + cfg.owner + '/' + cfg.repo;
  var headers = {
    'Authorization': 'token ' + cfg.token,
    'Accept': 'application/vnd.github+json',
    'Content-Type': 'application/json'
  };
  function call(method, url, body) {
    return fetch(url, {
      method: method, headers: headers,
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = {};
        try { j = JSON.parse(t); } catch (e) { }
        if (!r.ok) throw new Error((j && j.message) ? j.message : ('HTTP ' + r.status));
        return j;
      });
    });
  }
  var list = files.filter(function (f) { return f.name !== '上传说明.txt'; });
  onStep('读取分支 ' + cfg.branch + '…');
  return call('GET', base + '/git/ref/heads/' + cfg.branch)
    .then(function (ref) {
      var sha = ref.object.sha;
      return call('GET', base + '/git/commits/' + sha).then(function (c) {
        return { commitSha: sha, treeSha: c.tree.sha };
      });
    })
    .then(function (ctx) {
      var acc = [], p = Promise.resolve();
      list.forEach(function (f, i) {
        p = p.then(function () {
          onStep('上传文件 ' + (i + 1) + '/' + list.length + '：' + f.name);
          return call('POST', base + '/git/blobs', {
            content: bytesToBase64(f.data), encoding: 'base64'
          }).then(function (b) {
            acc.push({ path: f.name, mode: '100644', type: 'blob', sha: b.sha });
          });
        });
      });
      return p.then(function () { return { ctx: ctx, tree: acc }; });
    })
    .then(function (o) {
      onStep('写入目录树…');
      return call('POST', base + '/git/trees', { base_tree: o.ctx.treeSha, tree: o.tree })
        .then(function (t) { return { ctx: o.ctx, tree: t.sha }; });
    })
    .then(function (o) {
      onStep('创建提交…');
      return call('POST', base + '/git/commits', {
        message: '发布方案页：' + cfg.message, tree: o.tree, parents: [o.ctx.commitSha]
      });
    })
    .then(function (c) {
      onStep('推送到 ' + cfg.branch + '…');
      return call('PATCH', base + '/git/refs/heads/' + cfg.branch, { sha: c.sha, force: false });
    });
}

/* ---------------- 6. 浏览器端交互 ---------------- */
function initAdmin() {
  var $ = function (id) { return document.getElementById(id); };
  var state = {
    tpl: null,
    indexText: null,
    entries: [],
    rooms: [],
    planOriginal: null,
    plans: [],
    planLabels: [],
    origLabel: '原始结构'
  };

  /* --- 口令 --- */
  var gate = $('gate'), app = $('app');
  function unlock() { gate.hidden = true; app.hidden = false; }
  if (localStorage.getItem('shanyu_admin')) unlock();
  $('gateForm').addEventListener('submit', function (e) {
    e.preventDefault();
    if ($('gatePass').value.trim() === ADMIN_PASS) {
      localStorage.setItem('shanyu_admin', '1');
      unlock();
    } else {
      $('gateErr').textContent = '口令不对';
    }
  });

  /* --- 素材加载 --- */
  function loadBase() {
    var jobs = [];
    jobs.push(fetch('_template.html').then(function (r) { return r.text(); }).then(function (t) {
      state.tpl = t;
    }).catch(function () { }));
    jobs.push(fetch('index.html').then(function (r) { return r.text(); }).then(function (t) {
      state.indexText = t;
      state.entries = parseEntries(t, 'PROPOSALS') || [];
    }).catch(function () { }));
    Promise.all(jobs).then(function () {
      var miss = [];
      if (!state.tpl) miss.push('_template.html');
      if (!state.indexText) miss.push('index.html');
      $('loadState').textContent = miss.length
        ? '没能自动读取：' + miss.join('、') + '（本地双击打开时会这样，请在下面手动选择这两个文件）'
        : '已读取模板与索引，可以开始新增。';
      $('manualLoad').hidden = miss.length === 0;
      renderList();
    });
  }

  $('pickTpl').addEventListener('change', function (e) {
    var f = e.target.files[0]; if (!f) return;
    f.text().then(function (t) { state.tpl = t; checkReady(); });
  });
  $('pickIndex').addEventListener('change', function (e) {
    var f = e.target.files[0]; if (!f) return;
    f.text().then(function (t) {
      state.indexText = t;
      state.entries = parseEntries(t, 'PROPOSALS') || [];
      checkReady(); renderList();
    });
  });
  function checkReady() {
    var ready = !!(state.tpl && state.indexText);
    $('loadState').textContent = ready ? '模板与索引已就绪。' : '还缺模板或索引文件。';
  }

  /* --- 平面方案 --- */
  $('pickOriginal').addEventListener('change', function (e) {
    state.planOriginal = e.target.files[0] || null;
    $('originalName').textContent = state.planOriginal ? state.planOriginal.name : '未选择';
  });
  $('pickPlans').addEventListener('change', function (e) {
    var old = state.plans || [], oldLabels = state.planLabels || [];
    var picked = [].slice.call(e.target.files);
    state.plans = picked;
    state.planLabels = picked.map(function (f, i) {
      var hit = -1;
      old.forEach(function (o, k) { if (o.name === f.name && o.size === f.size) hit = k; });
      if (hit >= 0 && oldLabels[hit]) return oldLabels[hit];
      return '方案' + '一二三四五六七八九十'[i];
    });
    updatePlansName();
    renderPlanLabels();
  });

  function updatePlansName() {
    $('plansName').textContent = state.plans.length
      ? state.plans.map(function (f, i) { return state.planLabels[i] || ('方案' + '一二三四五六七八九十'[i]); }).join(' / ') + '（共 ' + state.plans.length + ' 张）'
      : '未选择';
  }

  /* 删除已选的原始结构图 */
  if ($('clearOriginal')) {
    $('clearOriginal').addEventListener('click', function () {
      state.planOriginal = null;
      if ($('pickOriginal')) $('pickOriginal').value = '';
      $('originalName').textContent = '未选择';
    });
  }

  /* 方案名称（可自定义，比如「方案一 · 打通阳台」） */
  function renderPlanLabels() {
    var box = $('planLabels');
    if (!box) return;
    box.innerHTML = '';
    state.plans.forEach(function (f, i) {
      var d = document.createElement('div');
      d.className = 'field';
      d.innerHTML = '<label class="f">第 ' + (i + 1) + ' 张的名称</label>' +
        '<div class="pline">' +
          '<span class="pthumb"></span>' +
          '<div class="pgrow">' +
            '<span class="pfile">' + (f.name || '图片') + '</span>' +
            '<input type="text" class="planlabel" placeholder="方案' + '一二三四五六七八九十'[i] + '">' +
          '</div>' +
          '<button type="button" class="mini pdel">删除</button>' +
        '</div>';
      var th = d.querySelector('.pthumb');
      try { th.style.backgroundImage = 'url(' + URL.createObjectURL(f) + ')'; } catch (e) { }
      var inp = d.querySelector('input');
      inp.value = state.planLabels[i] || '';
      inp.addEventListener('input', function () {
        state.planLabels[i] = inp.value;
        updatePlansName();
      });
      d.querySelector('.pdel').addEventListener('click', function () {
        state.plans.splice(i, 1);
        state.planLabels.splice(i, 1);
        if ($('pickPlans')) $('pickPlans').value = '';
        updatePlansName();
        renderPlanLabels();
      });
      box.appendChild(d);
    });
  }

  if ($('origLabel')) {
    $('origLabel').addEventListener('input', function () {
      state.origLabel = $('origLabel').value;
    });
  }

  /* --- 空间与参考图 --- */
  function defaultRooms() {
    return [
      { key: 'living', name: '客餐厅', en: 'LIVING & DINING' },
      { key: 'island', name: '餐岛一体', en: 'ISLAND DINING' },
      { key: 'kitchen', name: '厨房', en: 'KITCHEN' },
      { key: 'study', name: '书房', en: 'STUDY' },
      { key: 'bath', name: '卫生间', en: 'BATHROOM' },
      { key: 'mud', name: '落尘区', en: 'MUDROOM' },
      { key: 'entry', name: '入户绿植区', en: 'ENTRY GREEN' }
    ].map(function (r) { r.files = []; return r; });
  }
  state.rooms = defaultRooms();

  function renderRooms() {
    var box = $('rooms');
    box.innerHTML = '';
    state.rooms.forEach(function (r, idx) {
      var wrap = document.createElement('div');
      wrap.className = 'room';
      wrap.innerHTML =
        '<div class="room-top">' +
        '<span class="room-no">' + pad2(idx + 1) + '</span>' +
        '<input class="in name" value="' + r.name + '" placeholder="空间名">' +
        '<input class="in en" value="' + r.en + '" placeholder="英文名">' +
        '<input class="in key" value="' + r.key + '" placeholder="英文键">' +
        '<button type="button" class="mini r-up">↑</button>' +
        '<button type="button" class="mini r-down">↓</button>' +
        '<button type="button" class="mini del">删除</button>' +
        '</div>' +
        '<div class="room-files"><label class="upload">选择图片<input type="file" accept="image/*" multiple hidden></label>' +
        '<span class="cnt">' + r.files.length + ' 张</span><div class="thumbs"></div></div>';
      var nameIn = wrap.querySelector('.name'), enIn = wrap.querySelector('.en'), keyIn = wrap.querySelector('.key');
      nameIn.addEventListener('input', function () { r.name = nameIn.value; });
      enIn.addEventListener('input', function () { r.en = enIn.value; });
      keyIn.addEventListener('input', function () { r.key = keyIn.value.replace(/[^a-zA-Z0-9_-]/g, ''); keyIn.value = r.key; });
      wrap.querySelector('.del').addEventListener('click', function () {
        state.rooms.splice(idx, 1); renderRooms();
      });
      wrap.querySelector('.r-up').addEventListener('click', function () {
        if (idx === 0) return;
        var t = state.rooms[idx - 1]; state.rooms[idx - 1] = state.rooms[idx]; state.rooms[idx] = t;
        renderRooms();
      });
      wrap.querySelector('.r-down').addEventListener('click', function () {
        if (idx === state.rooms.length - 1) return;
        var t = state.rooms[idx + 1]; state.rooms[idx + 1] = state.rooms[idx]; state.rooms[idx] = t;
        renderRooms();
      });
      var fileInput = wrap.querySelector('input[type=file]');
      fileInput.addEventListener('change', function (e) {
        r.files = [].slice.call(e.target.files);
        renderRooms();
      });
      var thumbs = wrap.querySelector('.thumbs');
      r.files.forEach(function (f, fi) {
        var cell = document.createElement('div');
        cell.className = 'thumb';
        var im = document.createElement('img');
        im.src = URL.createObjectURL(f);
        cell.appendChild(im);
        var ops = document.createElement('div');
        ops.className = 'tops';
        ops.innerHTML = '<button type="button" class="mini t-left">←</button>' +
          '<button type="button" class="mini t-right">→</button>' +
          '<button type="button" class="mini t-del">✕</button>';
        ops.querySelector('.t-left').addEventListener('click', function () {
          if (fi === 0) return;
          var t = r.files[fi - 1]; r.files[fi - 1] = r.files[fi]; r.files[fi] = t; renderRooms();
        });
        ops.querySelector('.t-right').addEventListener('click', function () {
          if (fi === r.files.length - 1) return;
          var t = r.files[fi + 1]; r.files[fi + 1] = r.files[fi]; r.files[fi] = t; renderRooms();
        });
        ops.querySelector('.t-del').addEventListener('click', function () {
          r.files.splice(fi, 1); renderRooms();
        });
        cell.appendChild(ops);
        thumbs.appendChild(cell);
      });
      box.appendChild(wrap);
    });
    renderCoverPick();
  }

  /* 索引封面：从所有已上传的参考图里挑一张 */
  function renderCoverPick() {
    var sel = $('coverPick');
    if (!sel) return;
    var cur = sel.value || (state.cover ? state.cover.r + ':' + state.cover.f : '');
    sel.innerHTML = '';
    var any = false;
    state.rooms.forEach(function (r, ri) {
      r.files.forEach(function (f, fi) {
        var o = document.createElement('option');
        o.value = ri + ':' + fi;
        o.textContent = (r.name || r.key) + ' · 第 ' + (fi + 1) + ' 张';
        if (o.value === cur) o.selected = true;
        sel.appendChild(o);
        any = true;
      });
    });
    if (!any) {
      var o2 = document.createElement('option');
      o2.value = '';
      o2.textContent = '先上传参考图';
      sel.appendChild(o2);
    }
    if (!sel.value && sel.options.length) sel.selectedIndex = 0;
    var parts = (sel.value || '').split(':');
    state.cover = { r: Number(parts[0]) || 0, f: Number(parts[1]) || 0 };
  }
  if ($('coverPick')) {
    $('coverPick').addEventListener('change', function () {
      var parts = $('coverPick').value.split(':');
      state.cover = { r: Number(parts[0]) || 0, f: Number(parts[1]) || 0 };
    });
  }
  $('addRoom').addEventListener('click', function () {
    state.rooms.push({ key: 'room' + (state.rooms.length + 1), name: '新空间', en: 'NEW SPACE', files: [] });
    renderRooms();
  });
  $('resetRooms').addEventListener('click', function () {
    state.rooms = defaultRooms(); renderRooms();
  });

  /* --- 生成 --- */
  function collect() {
    var name = $('fName').value.trim();
    var unit = $('fUnit').value.trim();
    var client = $('fClient').value.trim();
    var date = $('fDate').value.trim() || '2026 . 12';
    var page = $('fPage').value.trim().replace(/\.html$/i, '');
    var slug = $('fSlug').value.trim().replace(/[^a-zA-Z0-9_-]/g, '');
    var prefix = $('imgMode').value === 'rel' ? 'rel' : 'cdn';
    var val = function (id) { var el = $(id); return el ? el.value.trim() : ''; };
    return {
      name: name, unit: unit, client: client, date: date, page: page, slug: slug, prefix: prefix,
      planLabels: state.planLabels.slice(),
      origLabel: (val('origLabel') || state.origLabel || '原始结构'),
      texts: {
        subtitle: val('txtSubtitle'), tagline: val('txtTagline'), suffix: val('txtSuffix'),
        nav1: val('txtNav1'), nav2: val('txtNav2'), nav3: val('txtNav3'),
        thanks: val('txtThanks'), works: val('txtWorks')
      }
    };
  }

  $('fPage').addEventListener('blur', function () {
    if (!$('fSlug').value.trim()) {
      $('fSlug').value = $('fPage').value.replace(/[^a-zA-Z0-9]/g, '');
    }
  });

  function validate(p) {
    var errs = [];
    if (!state.tpl) errs.push('缺少模板 _template.html');
    if (!state.indexText) errs.push('缺少 index.html');
    if (!p.name) errs.push('项目名必填');
    if (!p.unit) errs.push('房号必填');
    if (!p.client) errs.push('客户必填');
    if (!p.page) errs.push('页面文件名必填（如 jinke-20-2003）');
    if (!p.slug) errs.push('图片目录名必填（英文，如 jinke2003）');
    if (!state.planOriginal) errs.push('请选择原始结构图');
    if (!state.plans.length) errs.push('请选择至少一张平面方案图');
    var rooms = state.rooms.filter(function (r) { return r.files.length; });
    if (!rooms.length) errs.push('至少给一个空间上传参考图');
    var keys = rooms.map(function (r) { return r.key; });
    if (new Set(keys).size !== keys.length) errs.push('空间英文键有重复');
    state.rooms.forEach(function (r) {
      if (r.files.length && !/^[a-zA-Z0-9_-]+$/.test(r.key)) errs.push('空间英文键只能用字母数字：' + r.name);
    });
    return errs;
  }

  /* --- 发布通道设置 --- */
  var CH = { server: null };

  function loadCfg() {
    var g = {};
    try { g = JSON.parse(localStorage.getItem('shanyu_gh') || '{}'); } catch (e) { }
    $('ghOwner').value = g.owner || '1356050797';
    $('ghRepo').value = g.repo || 'shanyu-space-proposal';
    $('ghBranch').value = g.branch || 'main';
    $('ghToken').value = g.token || '';
    $('svrPass').value = localStorage.getItem('shanyu_svr') || '';
  }
  function saveCfg() {
    localStorage.setItem('shanyu_gh', JSON.stringify({
      owner: $('ghOwner').value.trim(),
      repo: $('ghRepo').value.trim(),
      branch: $('ghBranch').value.trim() || 'main',
      token: $('ghToken').value.trim()
    }));
    localStorage.setItem('shanyu_svr', $('svrPass').value.trim());
    renderChannel();
  }
  function ghCfg() {
    return {
      owner: $('ghOwner').value.trim(), repo: $('ghRepo').value.trim(),
      branch: $('ghBranch').value.trim() || 'main', token: $('ghToken').value.trim()
    };
  }
  function renderChannel() {
    var g = ghCfg(), hasGh = !!(g.owner && g.repo && g.token);
    var txt = [];
    if (CH.server) txt.push('服务器通道：已连接（api.php ' + (CH.server.php || '') + '）');
    else txt.push('服务器通道：未检测到 api.php');
    txt.push(hasGh ? 'GitHub 通道：已填令牌' : 'GitHub 通道：未填令牌');
    $('chanState').textContent = txt.join('　｜　');
  }
  $('saveCfg').addEventListener('click', saveCfg);
  $('clearToken').addEventListener('click', function () {
    $('ghToken').value = '';
    saveCfg();
    $('pubMsg').textContent = '已清除本机保存的令牌。';
  });

  /* --- 收集并生成 --- */
  function prepare(cb) {
    var p = collect();
    var errs = validate(p);
    $('pubMsg').textContent = errs.length ? errs.join('；') : '';
    if (errs.length) return;

    var project = Object.assign({}, p, {
      planOriginal: state.planOriginal,
      plans: state.plans,
      rooms: state.rooms.filter(function (r) { return r.files.length; })
    });

    var readJobs = [];
    readJobs.push(state.planOriginal.arrayBuffer());
    state.plans.forEach(function (f) { readJobs.push(f.arrayBuffer()); });
    project.rooms.forEach(function (r) {
      r.files.forEach(function (f) { readJobs.push(f.arrayBuffer()); });
    });

    Promise.all(readJobs).then(function (bufs) {
      var k = 0;
      project.planOriginal = { name: state.planOriginal.name, type: state.planOriginal.type, data: new Uint8Array(bufs[k++]) };
      project.plans = state.plans.map(function (f) {
        return { name: f.name, type: f.type, data: new Uint8Array(bufs[k++]) };
      });
      project.rooms.forEach(function (r) {
        r.files = r.files.map(function (f) {
          return { name: f.name, type: f.type, data: new Uint8Array(bufs[k++]) };
        });
      });

      var firstRoom = project.rooms[0], firstFile = firstRoom.files[0];
      var cRoom = state.rooms[(state.cover && state.cover.r) || 0];
      var cFi = (state.cover && state.cover.f) || 0;
      if (cRoom && cRoom.files.length && cRoom.files[cFi]) {
        firstRoom = cRoom; firstFile = cRoom.files[cFi];
      }
      var cover = (project.prefix === 'rel' ? '' : CDN) + project.slug + '/ref/' +
        firstRoom.key + '-' + firstRoom.files.indexOf(firstFile) + '.' + extOf(firstFile);
      var entry = {
        name: p.name,
        unit: p.unit,
        client: p.client,
        date: p.date,
        spaces: project.rooms.length,
        shots: project.rooms.reduce(function (n, r) { return n + r.files.length; }, 0),
        href: p.page + '.html',
        cover: cover
      };
      var entries = mergeEntry(state.entries.slice(), entry);
      var pkg = makePackage(project, state.tpl, state.indexText, entries);
      cb(pkg, entries, p, project);
    });
  }

  function setMsg(t) { $('pubMsg').textContent = t; }

  /* 统一发布：服务器优先，其次 GitHub */
  function runPublish(files, blob, label) {
    if (CH.server) {
      var pass = $('svrPass').value.trim();
      if (!pass) return Promise.reject(new Error('请先填写服务器口令（api.php 里设置的）'));
      return serverPublish(blob, pass, setMsg);
    }
    if (ghCfg().token) {
      return githubPublish(files, Object.assign(ghCfg(), { message: label }), setMsg);
    }
    return Promise.reject(new Error('还没有可用通道：填 GitHub 令牌，或把 api.php 放到自己服务器上；也可以点「只下载 zip」手动上传'));
  }

  /* --- 一键发布 --- */
  $('pubBtn').addEventListener('click', function () {
    prepare(function (pkg, entries, p) {
      setMsg('准备发布…');
      $('pubBtn').disabled = true;
      runPublish(pkg.files, pkg.blob, p.name + ' ' + p.unit)
        .then(function (res) {
          state.entries = entries;
          renderList();
          var extra = (res && res.count) ? '，写入 ' + res.count + ' 个文件' : '';
          setMsg('已发布：' + p.page + '.html' + extra + '。' + (CH.server ? '' : 'Pages 构建约需 1 分钟。'));
        })
        .catch(function (err) {
          setMsg('发布失败：' + err.message);
        })
        .then(function () { $('pubBtn').disabled = false; });
    });
  });

  /* --- 导出离线网页（图片全部内嵌，单文件可离线/direct 发送） --- */
  $('offlineBtn').addEventListener('click', function () {
    prepare(function (pkg, entries, p, project) {
      $('offlineBtn').disabled = true;
      setMsg('开始生成离线版，图片要逐张压进网页，稍等…');
      buildOfflinePage(project, state.tpl, setMsg)
        .then(function (html) {
          var blob = new Blob([html], { type: 'text/html;charset=utf-8' });
          var url = URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = url;
          a.download = p.page + '-离线版.html';
          a.click();
          setTimeout(function () { URL.revokeObjectURL(url); }, 8000);
          setMsg('离线版已生成：' + (blob.size / 1048576).toFixed(1) + ' MB，' +
            '所有图片已内嵌，单文件可断网打开。');
        })
        .catch(function (e) { setMsg('生成离线版失败：' + e.message); })
        .then(function () { $('offlineBtn').disabled = false; });
    });
  });

  /* --- 只下载 zip --- */
  $('buildBtn').addEventListener('click', function () {
    prepare(function (pkg, entries, p) {
      var url = URL.createObjectURL(pkg.blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = p.slug + '-项目包.zip';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      state.entries = entries;
      renderList();
      setMsg('已生成 ' + pkg.names.length + ' 个文件，开始下载。');
    });
  });

  loadCfg();
  detectApi().then(function (info) {
    CH.server = info;
    renderChannel();
  });
  renderChannel();

  /* --- 把已发布页面读回表单，便于修改后覆盖发布 --- */
  function loadToForm(entry) {
    if (!entry || !entry.href) return;
    var msg = $('listMsg');
    msg.textContent = '正在读取 ' + entry.href + ' …';
    readPublishedPage(entry.href, function (m) { msg.textContent = m; })
      .then(function (d) {
        var T = d.texts || {};
        $('fName').value = T.project || entry.name || '';
        $('fUnit').value = T.unit || entry.unit || '';
        $('fClient').value = T.client || entry.client || '';
        $('fDate').value = T.date || entry.date || '';
        $('fPage').value = entry.href.replace(/\.html$/i, '').replace(/^\.\//, '');
        $('fSlug').value = d.slug || '';
        $('imgMode').value = d.prefix;

        if ($('txtSubtitle')) $('txtSubtitle').value = T.subtitle || '';
        if ($('txtTagline')) $('txtTagline').value = T.tagline || '';
        if ($('txtSuffix')) $('txtSuffix').value = T.suffix || '';
        if ($('txtNav1')) $('txtNav1').value = T.nav1 || '';
        if ($('txtNav2')) $('txtNav2').value = T.nav2 || '';
        if ($('txtNav3')) $('txtNav3').value = T.nav3 || '';
        if ($('txtThanks')) $('txtThanks').value = T.thanks || '';
        if ($('txtWorks')) $('txtWorks').value = T.works || '';
        if ($('origLabel')) $('origLabel').value = d.origLabel || '原始结构';

        state.planOriginal = d.planOriginal;
        state.plans = d.planFiles;
        state.planLabels = (d.planLabels || []).slice();
        state.origLabel = d.origLabel || '原始结构';
        state.rooms = d.rooms.map(function (r) {
          return { key: r.key, name: r.name, en: r.en, files: r.files };
        });

        $('originalName').textContent = d.planOriginal ? d.planOriginal.name : '未选择';
        $('plansName').textContent = state.plans.length
          ? state.planLabels.map(function (s, i) { return s || ('方案' + '一二三四五六七八九十'[i]); }).join(' / ') + '（共 ' + state.plans.length + ' 张）'
          : '未选择';
        renderPlanLabels();
        renderRooms();

        if (entry.cover) {
          var m = /\/([^\/]+)-(\d+)\.[A-Za-z]+$/.exec(entry.cover);
          if (m) {
            var ri = -1;
            state.rooms.forEach(function (r, k) { if (r.key === m[1]) ri = k; });
            if (ri >= 0) {
              var fi = Number(m[2]) || 0;
              var sel = $('coverPick');
              if (sel) { sel.value = ri + ':' + fi; state.cover = { r: ri, f: fi }; }
            }
          }
        }

        var shots = state.rooms.reduce(function (n, r) { return n + r.files.length; }, 0);
        var bad = (d.failed || []).length;
        msg.textContent = '已载入「' + $('fName').value + '」：' + state.plans.length +
          ' 张方案图 / ' + shots + ' 张参考图' +
          (bad ? '（' + bad + ' 张图没取到，可稍后重试）' : '') +
          '。改完点「一键发布」就覆盖原页面。';
        window.scrollTo({ top: 0, behavior: 'smooth' });
      })
      .catch(function (err) {
        msg.textContent = '载入失败：' + err.message;
      });
  }

  /* --- 清单 --- */
  function renderList() {    var box = $('list');
    if (!state.entries.length) { box.innerHTML = '<p class="hint">还没有读到项目清单。</p>'; return; }
    box.innerHTML = '';
    state.entries.forEach(function (e, i) {
      var row = document.createElement('div');
      row.className = 'row';
      row.innerHTML =
        '<span class="idx">' + pad2(i + 1) + '</span>' +
        '<input class="in nm" value="' + (e.name || '') + '">' +
        '<input class="in un" value="' + (e.unit || '') + '">' +
        '<input class="in cl" value="' + (e.client || '') + '">' +
        '<input class="in dt" value="' + (e.date || '') + '">' +
        '<input class="in sp" value="' + (e.spaces || 0) + '">' +
        '<input class="in sh" value="' + (e.shots || 0) + '">' +
        '<button type="button" class="mini up">↑</button>' +
        '<button type="button" class="mini down">↓</button>' +
        '<button type="button" class="mini load">载入</button>' +
        '<button type="button" class="mini del">删除</button>';
      row.querySelector('.nm').addEventListener('input', function (ev) { e.name = ev.target.value; });
      row.querySelector('.un').addEventListener('input', function (ev) { e.unit = ev.target.value; });
      row.querySelector('.cl').addEventListener('input', function (ev) { e.client = ev.target.value; });
      row.querySelector('.dt').addEventListener('input', function (ev) { e.date = ev.target.value; });
      row.querySelector('.sp').addEventListener('input', function (ev) { e.spaces = Number(ev.target.value) || 0; });
      row.querySelector('.sh').addEventListener('input', function (ev) { e.shots = Number(ev.target.value) || 0; });

      /* 同一客户可以有多版提案，最多 6 个入口 */
      if (!e.pages || !e.pages.length) e.pages = e.href ? [{ label: '提案 1', href: e.href }] : [];
      var pl = document.createElement('div');
      pl.className = 'plist';
      function drawPages() {
        pl.innerHTML = '<span class="plabel">提案入口</span>';
        e.pages.forEach(function (g, k) {
          var chip = document.createElement('span');
          chip.className = 'chip';
          chip.innerHTML =
            '<input class="in plab" value="' + (g.label || ('提案 ' + (k + 1))) + '">' +
            '<input class="in phref" value="' + (g.href || '') + '">' +
            '<button type="button" class="mini pload">载入</button>' +
            '<button type="button" class="mini pdel">✕</button>';
          chip.querySelector('.plab').addEventListener('input', function (ev) { g.label = ev.target.value; });
          chip.querySelector('.phref').addEventListener('input', function (ev) {
            g.href = ev.target.value.trim();
            if (k === 0) e.href = g.href;
          });
          chip.querySelector('.pload').addEventListener('click', function () {
            if (!g.href) { $('listMsg').textContent = '这一版还没填页面文件名。'; return; }
            loadToForm({ href: g.href, name: e.name, unit: e.unit, client: e.client, date: e.date, cover: e.cover });
          });
          chip.querySelector('.pdel').addEventListener('click', function () {
            if (e.pages.length <= 1) { $('listMsg').textContent = '至少留一版。可以直接删掉整行。'; return; }
            e.pages.splice(k, 1);
            e.pages.forEach(function (g2, n) { if (!g2.label || /^提案\s*\d+$/.test(g2.label)) g2.label = '提案 ' + (n + 1); });
            e.href = e.pages[0].href;
            drawPages();
          });
          pl.appendChild(chip);
        });
        if (e.pages.length < 6) {
          var add = document.createElement('button');
          add.type = 'button';
          add.className = 'mini';
          add.textContent = '＋ 加一版';
          add.addEventListener('click', function () {
            if (e.pages.length >= 6) return;
            e.pages.push({ label: '提案 ' + (e.pages.length + 1), href: '' });
            drawPages();
          });
          pl.appendChild(add);
        } else {
          var cap = document.createElement('span');
          cap.className = 'plabel';
          cap.textContent = '已满 6 版';
          pl.appendChild(cap);
        }
      }
      drawPages();
      row.querySelector('.up').addEventListener('click', function () {
        if (i === 0) return;
        var t = state.entries[i - 1]; state.entries[i - 1] = e; state.entries[i] = t; renderList();
      });
      row.querySelector('.down').addEventListener('click', function () {
        if (i === state.entries.length - 1) return;
        var t = state.entries[i + 1]; state.entries[i + 1] = e; state.entries[i] = t; renderList();
      });
      row.querySelector('.load').addEventListener('click', function () {
        loadToForm(e);
      });
      row.querySelector('.del').addEventListener('click', function () {
        if (!confirm('从索引里移除「' + (e.name || '') + ' ' + (e.unit || '') + '」？只影响你导出的 index.html，不会动线上文件。')) return;
        state.entries.splice(i, 1); renderList();
      });
      box.appendChild(row);
      box.appendChild(pl);
    });
  }

  $('exportIndex').addEventListener('click', function () {
    if (!state.indexText) { $('listMsg').textContent = '还没有读到 index.html。'; return; }
    var out = buildIndex(state.indexText, state.entries);
    var blob = new Blob([out], { type: 'text/html;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'index.html';
    a.click();
    $('listMsg').textContent = '已导出 index.html（' + state.entries.length + ' 个项目），替换站点的同名文件即可。';
  });

  $('pubIndex').addEventListener('click', function () {
    if (!state.indexText) { $('listMsg').textContent = '还没有读到 index.html。'; return; }
    var out = buildIndex(state.indexText, state.entries);
    var data = new TextEncoder().encode(out);
    var blown = makeZip([{ name: 'index.html', data: data }]);
    $('pubIndex').disabled = true;
    $('listMsg').textContent = '正在发布索引…';
    runPublish([{ name: 'index.html', data: data }], blown, '更新方案索引')
      .then(function () { $('listMsg').textContent = '索引已发布（' + state.entries.length + ' 个项目）。'; })
      .catch(function (e) { $('listMsg').textContent = '发布失败：' + e.message; })
      .then(function () { $('pubIndex').disabled = false; });
  });

  renderRooms();
  loadBase();
}

if (typeof document !== 'undefined' && document.getElementById('adminRoot')) {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAdmin);
  else initAdmin();
}
