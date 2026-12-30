// ════════════════════════════════════════════════════════════════
//  Deepa Silks — performance charts (Overview) and one-page PDF
//
//  Both draw the same getPerformance report, so the screen and the PDF
//  always show the same numbers. bucketTrend() and pdfLayout() are pure.
// ════════════════════════════════════════════════════════════════
(function (global) {
  'use strict';

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function esc(s) { return global.UI.esc(s); }
  function dayMs(d) { return Date.parse(d + 'T12:00:00Z'); }
  function shortDay(d) { return +d.slice(8, 10) + ' ' + MONTHS[+d.slice(5, 7) - 1]; }
  function longDay(d) { return shortDay(d) + ' ' + d.slice(0, 4); }
  function periodLabel(r) { return r.from === r.to ? longDay(r.from) : longDay(r.from) + ' to ' + longDay(r.to); }
  function pct(a, b) { return b > 0 ? Math.round((a / b) * 100) : 0; }

  // Daily bars up to 31 days, then weekly (from Monday), then monthly.
  function bucketTrend(trend) {
    var unit = trend.length <= 31 ? 'day' : (trend.length <= 120 ? 'week' : 'month');
    var out = [], index = {};
    trend.forEach(function (t) {
      var key = t.date;
      if (unit === 'week') {
        var ms = dayMs(t.date);
        key = new Date(ms - ((new Date(ms).getUTCDay() + 6) % 7) * 86400000).toISOString().slice(0, 10);
      } else if (unit === 'month') key = t.date.slice(0, 7);
      var b = index[key];
      if (!b) {
        b = index[key] = { key: key, assigned: 0, done: 0,
          label: unit === 'month' ? MONTHS[+key.slice(5, 7) - 1] + ' ' + key.slice(2, 4) : shortDay(key) };
        out.push(b);
      }
      b.assigned += t.assigned;
      b.done += t.done;
    });
    out.forEach(function (b) { b.pct = pct(b.done, b.assigned); });
    return { unit: unit, bars: out };
  }

  function level(p) { return p >= 80 ? 'g' : (p >= 50 ? 'a' : 'r'); }

  // ── screen ───────────────────────────────────────────────────
  function card(title, note, body) {
    return '<div class="ov-card"><div class="ov-ct">' + esc(title) + (note ? ' <span>' + esc(note) + '</span>' : '') + '</div>' + body + '</div>';
  }
  function splitBar(t) {
    var w = function (n) { return t.assigned ? (n / t.assigned * 100).toFixed(2) : 0; };
    return '<div class="bar"><i class="b-d" style="width:' + w(t.passed) + '%"></i><i class="b-f" style="width:' + w(t.failed) + '%"></i></div>';
  }
  function ring(t) {
    var size = 132, stroke = 13, r = (size - stroke) / 2, C = 2 * Math.PI * r, off = 0, segs = '';
    [[t.passed, 'rg-d'], [t.failed, 'rg-f'], [t.missed, 'rg-m']].forEach(function (p) {
      if (!p[0] || !t.assigned) return;
      var len = p[0] / t.assigned * C;
      segs += '<circle class="rg ' + p[1] + '" cx="66" cy="66" r="' + r + '" stroke-width="' + stroke
        + '" stroke-dasharray="' + len.toFixed(2) + ' ' + (C - len).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '"/>';
      off += len;
    });
    return '<div class="ov-ring"><svg class="ring" viewBox="0 0 132 132" width="132" height="132" aria-hidden="true">'
      + '<circle class="rg rg-track" cx="66" cy="66" r="' + r + '" stroke-width="' + stroke + '"/>' + segs
      + '</svg><span class="ring-c"><b>' + t.pct + '%</b><small>completed</small></span></div>';
  }
  function hero(r) {
    var t = r.totals;
    var tile = function (cls, label, n) {
      return '<div class="kpi ' + cls + '"><span class="kpi-n">' + n + '</span><span class="kpi-l">' + label + '</span></div>';
    };
    return '<div class="ov-hero">' + ring(t)
      + '<div><div class="ov-eyebrow">' + esc(periodLabel(r)) + (r.floor ? ' · ' + esc(r.floor) : '') + '</div>'
      + '<div class="ov-verdict">' + t.done + ' of ' + t.assigned + ' tasks completed</div>'
      + '<div class="ov-hint">' + (r.to === r.today ? 'Today is still in progress.' : 'Missed means nobody submitted the task.') + '</div></div>'
      + '<div class="ov-kpis">' + tile('k-done', 'Passed', t.passed) + tile('k-failed', 'Failed', t.failed)
      + tile('k-missed', 'Missed', t.missed) + tile('k-all', 'Total due', t.assigned) + '</div></div>';
  }
  function trendCard(r) {
    var b = bucketTrend(r.trend);
    var skip = 'green 80%+, orange 50-79%, red under 50%' + (r.noDataDays.length ? ' · ' + r.noDataDays.length + ' day(s) with no data left out' : '');
    return card('Completion by ' + b.unit, skip, b.bars.length
      ? '<div class="tr-cols">' + b.bars.map(function (x) {
          return '<div class="tr" title="' + esc(x.label + ': ' + x.done + ' of ' + x.assigned) + '"><span class="tr-p">' + x.pct + '%</span>'
            + '<span class="tr-track"><i class="lv-' + level(x.pct) + '" style="height:' + x.pct + '%"></i></span>'
            + '<span class="tr-d">' + esc(x.label) + '</span></div>';
        }).join('') + '</div>'
      : '<div class="pf-empty">No data for this period.</div>');
  }
  function rankList(items, name, selected) {
    return items.map(function (x) {
      return '<div class="sb' + (selected && x[name] === selected ? ' on' : '') + '"><div class="sb-top"><span class="sb-n">' + esc(x[name])
        + '</span><span class="sb-v">' + x.pct + '% · ' + x.done + '/' + x.assigned + '</span></div>' + splitBar(x) + '</div>';
    }).join('') || '<div class="pf-empty">No data for this period.</div>';
  }
  var STATUS_CLASS = { 'Completed': 'st-done', 'Partly done': 'st-open', 'Not started': 'st-failed', 'Vacant': 'st-off' };
  function employeeCard(r, status) {
    var count = {};
    r.employees.forEach(function (e) { count[e.status] = (count[e.status] || 0) + 1; });
    var chips = [['', 'All', r.employees.length]].concat(Object.keys(STATUS_CLASS).map(function (k) { return [k, k, count[k] || 0]; }))
      .map(function (c) {
        return '<button type="button" class="pf-chip' + (status === c[0] ? ' on' : '') + '" data-pfstatus="' + esc(c[0]) + '">'
          + esc(c[1]) + ' <b>' + c[2] + '</b></button>';
      }).join('');
    var rows = r.employees.filter(function (e) { return !status || e.status === status; }).map(function (e) {
      var vacant = e.status === 'Vacant';
      return '<div class="em"><div class="em-who"><span class="sb-n">' + esc(e.name) + '</span><span class="em-sub">' + esc(e.floor) + '</span></div>'
        + (vacant ? '<div class="bar"></div><span class="em-p">–</span>' : splitBar(e) + '<span class="em-p">' + e.pct + '%</span>')
        + '<span class="st ' + STATUS_CLASS[e.status] + '">' + esc(e.status) + '</span></div>';
    }).join('');
    return card('Employee performance', 'best first', '<div class="pf-chips">' + chips + '</div>'
      + '<div class="pf-legend"><span class="l-d">Passed</span><span class="l-f">Failed</span><span class="l-m">Missed</span></div>'
      + (rows || '<div class="pf-empty">Nobody in this group.</div>'));
  }
  function missedCard(r) {
    return card('Most missed tasks', '', r.topMissed.map(function (t) {
      return '<div class="ms"><span class="ms-n">' + t.missed + '×</span><div><div class="ms-t">' + esc(t.taskName)
        + '</div><div class="em-sub">' + esc(t.section) + ' · missed ' + t.missed + ' of ' + t.due + '</div></div></div>';
    }).join('') || '<div class="pf-empty">Nothing was missed.</div>');
  }
  function renderOverview(r, status) {
    return hero(r)
      + '<div class="ov-row">' + trendCard(r) + card('Floor comparison', '', rankList(r.floors, 'floor', r.floor)) + '</div>'
      + '<div class="ov-row">' + employeeCard(r, status || '')
      + '<div class="ov-stack">' + card('Section performance', '', rankList(r.sections, 'section')) + missedCard(r) + '</div></div>';
  }

  // ── one-page PDF (A4 landscape) ──────────────────────────────
  var MAROON = [181, 18, 42], NAVY = [15, 34, 55], GREEN = [30, 107, 58], RED = [211, 48, 42],
      ORANGE = [224, 138, 30], INK = [42, 26, 28], GREY = [112, 104, 102], LINE = [234, 220, 198], TRACK = [244, 239, 232];
  var LV = { g: GREEN, a: ORANGE, r: RED };

  // Row height that fits `n` rows in `space` mm, never taller than `max`.
  function pdfLayout(n, space, max) {
    var h = Math.min(max, space / Math.max(1, n));
    return { rowH: h, pt: Math.max(3.5, Math.min(7.5, h * 1.9)) };
  }

  // Logo files shrunk on a canvas so the PDF stays small. A logo that cannot
  // be loaded is left out rather than stopping the report.
  function loadLogo(src, maxW) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () {
        try {
          var w = Math.min(maxW, img.naturalWidth), h = Math.round(img.naturalHeight * w / img.naturalWidth);
          var c = document.createElement('canvas');
          c.width = w; c.height = h;
          c.getContext('2d').drawImage(img, 0, 0, w, h);
          resolve({ url: c.toDataURL('image/png'), ratio: w / h });
        } catch (e) { resolve(null); }
      };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
  }

  function drawPdf(Ctor, r, logos) {
    logos = logos || {};
    var doc = new Ctor({ unit: 'mm', format: 'a4', orientation: 'landscape' });
    var rep = global.DeepaReport;

    function color(c) { doc.setTextColor(c[0], c[1], c[2]); }
    function rect(x, y, w, h, c) { if (w <= 0 || h <= 0) return; doc.setFillColor(c[0], c[1], c[2]); doc.rect(x, y, w, h, 'F'); }
    function text(s, x, y, o) {
      o = o || {};
      doc.setFont('helvetica', o.bold ? 'bold' : 'normal');
      doc.setFontSize(o.pt || 7.5);
      color(o.color || INK);
      var str = String(s);
      if (/[^\u0000-\u00FF]/.test(str)) {           // Tamil etc: drawn by the browser
        var im = rep && rep.textImage(str, o.width || 60, { pt: o.pt || 7.5, lh: (o.pt || 7.5) * 0.45, maxLines: o.maxLines || 1, color: o.color || INK, bold: o.bold });
        if (im) doc.addImage(im.url, 'PNG', x, y - (o.pt || 7.5) * 0.3, im.w, im.h);
        return;
      }
      if (o.width) {
        var lines = doc.splitTextToSize(str, o.width);
        var max = o.maxLines || 1;
        if (lines.length > max) { lines = lines.slice(0, max); lines[max - 1] = lines[max - 1].replace(/.{2}$/, '..'); }
        str = lines;
      }
      doc.text(str, x, y, { align: o.align || 'left' });
    }
    function panel(x, y, w, h, title) {
      doc.setDrawColor(LINE[0], LINE[1], LINE[2]); doc.setLineWidth(0.3);
      doc.roundedRect(x, y, w, h, 2, 2, 'S');
      text(title, x + 3, y + 5.5, { pt: 9.5, bold: true, color: MAROON });
    }
    function split(x, y, w, h, t) {
      rect(x, y, w, h, TRACK);
      if (!t.assigned) return;
      var a = w * t.passed / t.assigned, b = w * t.failed / t.assigned, c = w * t.missed / t.assigned;
      rect(x, y, a, h, GREEN); rect(x + a, y, b, h, RED); rect(x + a + b, y, c, h, ORANGE);
    }

    var t = r.totals;
    rect(0, 0, 297, 17, MAROON);
    // A logo centred on a white chip, keeping its shape.
    function logo(l, x, y, w, h) {
      doc.setFillColor(255, 255, 255); doc.roundedRect(x, y, w, h, 1.5, 1.5, 'F');
      var lw = Math.min(w - 2, (h - 1.6) * l.ratio), lh = lw / l.ratio;
      doc.addImage(l.url, 'PNG', x + (w - lw) / 2, y + (h - lh) / 2, lw, lh, undefined, 'FAST');
    }
    var titleX = 8;
    if (logos.client) { logo(logos.client, 8, 1.5, 13, 14); titleX = 25; }
    if (logos.company) logo(logos.company, 253, 3.75, 36, 9.5);
    text(r.storeName + ' - Employee Performance Report', titleX, 7.5, { pt: 14, bold: true, color: [255, 255, 255] });
    text(periodLabel(r) + '  |  ' + (r.floor || 'All floors') + '  |  Generated ' + longDay(r.today)
      + (r.to === r.today ? ' (today still in progress)' : ''), titleX, 13.5, { pt: 9, color: [255, 248, 231] });

    var people = r.employees.filter(function (e) { return e.status !== 'Vacant'; });
    var allDone = people.filter(function (e) { return e.status === 'Completed'; }).length;
    var kpis = [['Completion', t.pct + '%', NAVY], ['Tasks passed', t.passed, GREEN], ['Tasks failed', t.failed, RED],
      ['Tasks missed', t.missed, ORANGE], ['Total tasks due', t.assigned, NAVY], ['Staff with nothing missed', allDone + ' of ' + people.length, NAVY]];
    var kw = (281 - 5 * 3) / 6;
    kpis.forEach(function (k, i) {
      var x = 8 + i * (kw + 3);
      doc.setDrawColor(LINE[0], LINE[1], LINE[2]); doc.roundedRect(x, 20, kw, 15, 2, 2, 'S');
      rect(x, 22, 1.2, 11, k[2]);
      text(k[1], x + 4, 28, { pt: 15, bold: true, color: k[2] });
      text(k[0], x + 4, 32.8, { pt: 7, color: GREY });
    });

    // column 1: trend, floors, most missed
    var b = bucketTrend(r.trend);
    panel(8, 38, 94, 58, 'Completion by ' + b.unit);
    var slot = 88 / Math.max(1, b.bars.length);
    var every = Math.max(1, Math.ceil(b.bars.length / 8));
    b.bars.forEach(function (x, i) {
      var bx = 11 + i * slot + slot * 0.15, bw = Math.min(slot * 0.7, 12), h = 36 * x.pct / 100;
      rect(bx, 50, bw, 36, TRACK);
      rect(bx, 86 - h, bw, h, LV[level(x.pct)]);
      if (b.bars.length <= 14) text(x.pct + '%', bx + bw / 2, 48.5, { pt: 6, align: 'center', bold: true });
      if (i % every === 0) text(x.label, bx + bw / 2, 90.5, { pt: 5.5, align: 'center', color: GREY });
    });
    if (b.bars.length > 14) { text('100%', 9, 49, { pt: 5, color: GREY }); }
    text('Green 80%+, orange 50-79%, red under 50%.' + (r.noDataDays.length ? ' ' + r.noDataDays.length + ' day(s) with no data left out.' : ''), 11, 94, { pt: 5.5, color: GREY });

    panel(8, 99, 94, 46, 'Floor comparison');
    var fl = pdfLayout(r.floors.length, 36, 9);
    r.floors.forEach(function (f, i) {
      var y = 108 + i * fl.rowH;
      text(f.floor, 11, y + 2.6, { pt: fl.pt, bold: f.floor === r.floor, width: 24 });
      split(37, y, 50, Math.min(4, fl.rowH * 0.6), f);
      text(f.pct + '%', 99, y + 2.8, { pt: fl.pt, bold: true, align: 'right' });
    });

    panel(8, 148, 94, 54, 'Most missed tasks');
    if (!r.topMissed.length) text('Nothing was missed.', 11, 160, { color: GREY });
    r.topMissed.forEach(function (m, i) {
      var y = 158 + i * 8.8;
      text(m.missed + 'x', 11, y + 2, { pt: 8, bold: true, color: ORANGE });
      text(m.taskName, 20, y + 1, { pt: 6.3, width: 79, maxLines: 2 });
    });

    // column 2: every employee
    panel(105, 38, 114, 164, 'Employee performance (best first)');
    var list = r.employees, em = pdfLayout(list.length, 148, 6.5);
    list.forEach(function (e, i) {
      var y = 48 + i * em.rowH, mid = y + em.rowH * 0.62;
      text(e.name, 108, mid, { pt: em.pt, width: 40 });
      var bh = em.rowH * 0.62, by = y + em.rowH * 0.15;
      if (e.status === 'Vacant') { text('Vacant', 150, mid, { pt: em.pt, color: GREY }); return; }
      split(150, by, 40, bh, e);
      text(e.pct + '%', 199, mid, { pt: em.pt, bold: true, align: 'right' });
      text(e.status, 201, mid, { pt: em.pt * 0.9, color: e.status === 'Completed' ? GREEN : (e.status === 'Not started' ? RED : ORANGE) });
    });

    // column 3: sections and overall outcome
    panel(222, 38, 67, 101, 'Section performance');
    var sec = pdfLayout(r.sections.length, 90, 11.2);
    r.sections.forEach(function (s, i) {
      var y = 46 + i * sec.rowH;
      text(s.section, 225, y + 3, { pt: Math.min(7, sec.pt), width: 50 });
      text(s.pct + '%', 286, y + 3, { pt: Math.min(7, sec.pt), bold: true, align: 'right' });
      split(225, y + 4.5, 61, Math.min(3.2, sec.rowH * 0.3), s);
    });

    panel(222, 142, 67, 60, 'Overall result');
    var cx = 244, cy = 176, rad = 15, start = -Math.PI / 2;
    function arc(from, to, c) {
      var steps = Math.max(1, Math.ceil((to - from) / 0.04));
      doc.setFillColor(c[0], c[1], c[2]);
      for (var i = 0; i < steps; i++) {
        var a1 = from + (to - from) * i / steps, a2 = Math.min(to, from + (to - from) * (i + 1.15) / steps);
        doc.triangle(cx, cy, cx + rad * Math.cos(a1), cy + rad * Math.sin(a1), cx + rad * Math.cos(a2), cy + rad * Math.sin(a2), 'F');
      }
    }
    var parts = [['Passed', t.passed, GREEN], ['Failed', t.failed, RED], ['Missed', t.missed, ORANGE]];
    if (!t.assigned) arc(start, start + 2 * Math.PI, TRACK);
    parts.forEach(function (p) {
      if (!p[1] || !t.assigned) return;
      var end = start + 2 * Math.PI * p[1] / t.assigned;
      arc(start, end, p[2]); start = end;
    });
    doc.setFillColor(255, 255, 255); doc.circle(cx, cy, 9.5, 'F');
    text(t.pct + '%', cx, cy + 1.5, { pt: 10, bold: true, align: 'center' });
    parts.forEach(function (p, i) {
      var y = 168 + i * 9;
      rect(264, y - 2.5, 3, 3, p[2]);
      text(p[0], 269, y, { pt: 7.5 });
      text(pct(p[1], t.assigned) + '%', 286, y, { pt: 7.5, bold: true, align: 'right' });
    });

    text('Completed = passed + failed. Missed = not submitted. A shared task counts for each person holding that role.', 8, 207, { pt: 6.5, color: GREY });
    return doc;
  }

  function fileName(r) {
    return 'Deepa-Silks-performance_' + r.from + '_to_' + r.to + (r.floor ? '_' + r.floor.replace(/[^A-Za-z0-9]+/g, '-') : '') + '.pdf';
  }
  function downloadPdf(r) {
    return Promise.all([
      global.DeepaReport.ensureJsPdf(),
      loadLogo('images/deepa-logo.png', 200),
      loadLogo('images/cb-logo.png', 600)
    ]).then(function (got) {
      var doc = drawPdf(got[0], r, { client: got[1], company: got[2] });
      global.DeepaReport.savePdf(doc, fileName(r));
    });
  }

  var api = { bucketTrend: bucketTrend, pdfLayout: pdfLayout, periodLabel: periodLabel, fileName: fileName,
    renderOverview: renderOverview, drawPdf: drawPdf, downloadPdf: downloadPdf };
  global.DeepaPerf = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
