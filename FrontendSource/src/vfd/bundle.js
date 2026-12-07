/* @ds-bundle: {"format":4,"namespace":"VFD","components":[{"name":"Panel"},{"name":"Seg7"},{"name":"Seg14"},{"name":"Annunciator"},{"name":"Lamp"},{"name":"Glyph"},{"name":"Wedge"},{"name":"DotMatrix"},{"name":"PhosphorScreen"},{"name":"LevelMeter"},{"name":"BarGauge"},{"name":"ArcGauge"},{"name":"Spectrum"},{"name":"StateMatrix"},{"name":"Machine"},{"name":"Power"},{"name":"Key"},{"name":"Knob"},{"name":"Cursor"},{"name":"Zone"},{"name":"ClockSet"},{"name":"Selector"},{"name":"Deck"},{"name":"Field"}]} */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var uid = 0;

  /* ---------- helpers ---------- */
  function clamp01(v) { return Math.max(0, Math.min(1, v)); }
  function cssMs(el, name, fb) {
    var v = getComputedStyle(el).getPropertyValue(name).trim(), n = parseFloat(v);
    if (isNaN(n)) return fb;
    return /ms$/.test(v) ? n : (/s$/.test(v) ? n * 1000 : n);
  }
  function reducedMotion() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function define(name, cls) { if (window.customElements && !customElements.get(name)) customElements.define(name, cls); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function list(attr) { return (attr || '').split(',').map(function (s) { return s.trim(); }).filter(function (s) { return s.length; }); }

  /* ---------- geometry ---------- */
  function hseg(x, y, l, t) { var h = t / 2; return [[x, y], [x + h, y - h], [x + l - h, y - h], [x + l, y], [x + l - h, y + h], [x + h, y + h]]; }
  function vseg(x, y, l, t) { var h = t / 2; return [[x, y], [x + h, y + h], [x + h, y + l - h], [x, y + l], [x - h, y + l - h], [x - h, y + h]]; }
  function back(b, d) { return [[b[0], b[1]], [b[0] + d, b[1]], [b[2], b[3] - d], [b[2], b[3]], [b[2] - d, b[3]], [b[0], b[1] + d]]; }
  function slash(b, d) { return [[b[2], b[1]], [b[2], b[1] + d], [b[0] + d, b[3]], [b[0], b[3]], [b[0], b[3] - d], [b[2] - d, b[1]]]; }
  function pts(a) { return a.map(function (p) { return (+p[0].toFixed(2)) + ',' + (+p[1].toFixed(2)); }).join(' '); }

  var G7 = (function () {
    var x0 = 8, x1 = 46, y0 = 8, ym = 50, y1 = 92, t = 8, g = 1.6;
    var hw = x1 - x0 - 2 * g, vh = ym - y0 - 2 * g;
    return {
      w: 60, dp: [55, 92, 4], colon: 57,
      segs: {
        a: hseg(x0 + g, y0, hw, t), b: vseg(x1, y0 + g, vh, t), c: vseg(x1, ym + g, vh, t),
        d: hseg(x0 + g, y1, hw, t), e: vseg(x0, ym + g, vh, t), f: vseg(x0, y0 + g, vh, t),
        g: hseg(x0 + g, ym, hw, t)
      }
    };
  })();

  var G14 = (function () {
    var x0 = 8, x1 = 48, xm = 28, y0 = 8, ym = 50, y1 = 92, t = 6.5, g = 1.6, i = t / 2 + g + 0.8, d = t * 0.95;
    var hw = x1 - x0 - 2 * g, hh = xm - x0 - 2 * g, vh = ym - y0 - 2 * g;
    return {
      w: 62, dp: [56, 92, 3.5], colon: 55,
      segs: {
        a: hseg(x0 + g, y0, hw, t), d: hseg(x0 + g, y1, hw, t),
        b: vseg(x1, y0 + g, vh, t), c: vseg(x1, ym + g, vh, t),
        e: vseg(x0, ym + g, vh, t), f: vseg(x0, y0 + g, vh, t),
        g1: hseg(x0 + g, ym, hh, t), g2: hseg(xm + g, ym, hh, t),
        tc: vseg(xm, y0 + g, vh, t), bc: vseg(xm, ym + g, vh, t),
        tl: back([x0 + i, y0 + i, xm - i, ym - i], d), tr: slash([xm + i, y0 + i, x1 - i, ym - i], d),
        bl: slash([x0 + i, ym + i, xm - i, y1 - i], d), br: back([xm + i, ym + i, x1 - i, y1 - i], d)
      }
    };
  })();

  /* ---------- character maps ---------- */
  var M7src = {
    '0': 'abcdef', '1': 'bc', '2': 'abdeg', '3': 'abcdg', '4': 'bcfg', '5': 'acdfg', '6': 'acdefg', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg',
    '-': 'g', '_': 'd', ' ': '', '°': 'abfg', '=': 'dg',
    'A': 'abcefg', 'B': 'cdefg', 'C': 'adef', 'D': 'bcdeg', 'E': 'adefg', 'F': 'aefg', 'G': 'acdef', 'H': 'bcefg', 'I': 'bc', 'J': 'bcde',
    'L': 'def', 'N': 'ceg', 'O': 'abcdef', 'P': 'abefg', 'R': 'eg', 'S': 'acdfg', 'T': 'defg', 'U': 'bcdef', 'Y': 'bcdfg',
    'b': 'cdefg', 'c': 'deg', 'd': 'bcdeg', 'h': 'cefg', 'n': 'ceg', 'o': 'cdeg', 'r': 'eg', 't': 'defg', 'u': 'cde', 'y': 'bcdfg'
  };
  var M14src = {
    'A': 'a b c e f g1 g2', 'B': 'a b c d g2 tc bc', 'C': 'a d e f', 'D': 'a b c d tc bc', 'E': 'a d e f g1 g2', 'F': 'a e f g1',
    'G': 'a c d e f g2', 'H': 'b c e f g1 g2', 'I': 'a d tc bc', 'J': 'b c d e', 'K': 'e f g1 tr br', 'L': 'd e f',
    'M': 'b c e f tl tr', 'N': 'b c e f tl br', 'O': 'a b c d e f', 'P': 'a b e f g1 g2', 'Q': 'a b c d e f br',
    'R': 'a b e f g1 g2 br', 'S': 'a c d f g1 g2', 'T': 'a tc bc', 'U': 'b c d e f', 'V': 'e f bl tr', 'W': 'b c e f bl br',
    'X': 'tl tr bl br', 'Y': 'tl tr bc', 'Z': 'a d tr bl',
    '0': 'a b c d e f tr bl', '1': 'b c tr', '2': 'a b d e g1 g2', '3': 'a b c d g2', '4': 'b c f g1 g2', '5': 'a c d f g1 g2',
    '6': 'a c d e f g1 g2', '7': 'a b c', '8': 'a b c d e f g1 g2', '9': 'a b c d f g1 g2',
    ' ': '', '-': 'g1 g2', '+': 'g1 g2 tc bc', '/': 'tr bl', '*': 'tl tc tr bl bc br g1 g2', '<': 'tr br', '>': 'tl bl',
    '=': 'd g1 g2', '_': 'd', "'": 'tc', '"': 'tc b', '(': 'tr br', ')': 'tl bl', '?': 'a b g2 bc', '!': 'b c', '%': 'c f tr bl'
  };
  function norm(src, sep) { var o = {}; for (var k in src) o[k] = src[k] ? (sep ? src[k].split(sep) : src[k].split('')) : []; return o; }
  var M7 = norm(M7src, ''), M14 = norm(M14src, ' ');
  var SPIN = ['tc', 'tr', 'g2', 'br', 'bc', 'bl', 'g1', 'tl'];

  function blank() { return { t: 'd', segs: [], dp: false }; }
  function parse(str, map) {
    var cells = [], s = String(str == null ? '' : str);
    for (var k = 0; k < s.length; k++) {
      var ch = s[k];
      if (ch === '.' || ch === ',') {
        var last = cells[cells.length - 1];
        if (last && last.t === 'd' && !last.dp) { last.dp = true; continue; }
        var b = blank(); b.dp = true; cells.push(b); continue;
      }
      if (ch === ':' || ch === '|') {
        /* the colon sits in the gap after the previous digit: it never adds width */
        var prev = cells[cells.length - 1];
        if (!prev) { prev = blank(); cells.push(prev); }
        prev.colon = ch === ':';
        continue;
      }
      var m = map[ch]; if (m == null) m = map[ch.toUpperCase()]; if (m == null) m = [];
      cells.push({ t: 'd', segs: m, dp: false });
    }
    return cells;
  }

  function glowDef(id) {
    return '<defs><filter id="' + id + '" x="-15%" y="-25%" width="130%" height="150%" color-interpolation-filters="sRGB">' +
      '<feGaussianBlur in="SourceGraphic" stdDeviation="1.1" result="b1"/>' +
      '<feGaussianBlur in="SourceGraphic" stdDeviation="4.5" result="b2"/>' +
      '<feComponentTransfer in="b2" result="b2a"><feFuncA type="linear" slope="0.8"/></feComponentTransfer>' +
      '<feMerge><feMergeNode in="b2a"/><feMergeNode in="b1"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>';
  }

  function hasColon(c) { return c.colon !== undefined || c.colonSlot; }
  function buildSegSvg(cells, geo) {
    var id = 'vfdglow' + (++uid), x = 0, parts = [];
    cells.forEach(function (c, ci) {
      parts.push('<g transform="translate(' + x + ' 0)">');
      for (var name in geo.segs) parts.push('<polygon class="s" data-c="' + ci + '" data-s="' + name + '" points="' + pts(geo.segs[name]) + '"/>');
      parts.push('<circle class="s" data-c="' + ci + '" data-s="dp" cx="' + geo.dp[0] + '" cy="' + geo.dp[1] + '" r="' + geo.dp[2] + '"/>');
      if (hasColon(c)) parts.push('<circle class="s" data-c="' + ci + '" data-s="col" cx="' + geo.colon + '" cy="33" r="4"/><circle class="s" data-c="' + ci + '" data-s="col" cx="' + geo.colon + '" cy="67" r="4"/>');
      parts.push('</g>');
      x += geo.w;
    });
    var W = x + 14;
    return '<svg class="vfd-svg" xmlns="' + NS + '" viewBox="0 0 ' + W + ' 100" aria-hidden="true">' + glowDef(id) +
      '<g filter="url(#' + id + ')"><g transform="translate(12 0) skewX(-7)">' + parts.join('') + '</g></g></svg>';
  }

  function applyCells(root, cells) {
    var nodes = root.querySelectorAll('.s');
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i], c = cells[+n.getAttribute('data-c')], s = n.getAttribute('data-s'), on;
      if (!c) on = false;
      else if (s === 'col') on = c.colon === true;
      else if (s === 'dp') on = c.dp;
      else on = c.segs.indexOf(s) >= 0;
      n.classList.toggle('on', !!on);
    }
  }

  /* ---------- segment displays ---------- */
  class SegDisplay extends HTMLElement {
    static get observedAttributes() { return ['value', 'digits', 'align', 'busy', 'colons']; }
    connectedCallback() { this.setAttribute('role', 'img'); this.update(); }
    disconnectedCallback() { this._stopBusy(); }
    attributeChangedCallback() { if (this.isConnected) this.update(); }
    get value() { return this.getAttribute('value') || ''; }
    set value(v) { this.setAttribute('value', v); }
    _cells() {
      var C = this.constructor, cells = parse(this.value, C.map);
      var n = parseInt(this.getAttribute('digits'), 10) || 0;
      var count = cells.length;
      var left = (this.getAttribute('align') || C.align) === 'left';
      while (count < n) { if (left) cells.push(blank()); else cells.unshift(blank()); count++; }
      /* colons="2": a colon physically present after the 2nd cell from the left, lit or not */
      list(this.getAttribute('colons')).forEach(function (k) { var c = cells[parseInt(k, 10) - 1]; if (c) c.colonSlot = true; });
      return cells;
    }
    update() {
      var cells = this._cells();
      var key = cells.map(function (c) { return hasColon(c) ? 'd:' : 'd'; }).join('');
      if (key !== this._key) { this._key = key; this.innerHTML = buildSegSvg(cells, this.constructor.geo); }
      this._cellsNow = cells;
      if (this.hasAttribute('busy') && this.constructor.geo === G14) this._startBusy();
      else { this._stopBusy(); applyCells(this, cells); }
      this.setAttribute('aria-label', this.hasAttribute('busy') ? 'busy' : this.value.trim());
    }
    _startBusy() {
      if (this._busy) return;
      var self = this, step = 0, ms = cssMs(this, '--timing-step', 80);
      var tick = function () {
        var seg = SPIN[step++ % SPIN.length];
        applyCells(self, self._cellsNow.map(function () { return { t: 'd', segs: [seg], dp: false }; }));
      };
      tick(); this._busy = setInterval(tick, ms);
    }
    _stopBusy() { if (this._busy) { clearInterval(this._busy); this._busy = null; } }
  }
  class Seg7 extends SegDisplay {}
  Seg7.map = M7; Seg7.geo = G7; Seg7.align = 'right';
  class Seg14 extends SegDisplay {}
  Seg14.map = M14; Seg14.geo = G14; Seg14.align = 'left';

  /* ---------- icons (solid shapes; cut out of lamps) ---------- */
  var ICONS = {
    play: '<path d="M3 2 L13 8 L3 14 Z"/>',
    pause: '<rect x="3" y="2" width="3.5" height="12"/><rect x="9.5" y="2" width="3.5" height="12"/>',
    stop: '<rect x="3" y="3" width="10" height="10"/>',
    rec: '<circle cx="8" cy="8" r="5.5"/>',
    ffwd: '<path d="M1 3 L8 8 L1 13 Z M8 3 L15 8 L8 13 Z"/>',
    rew: '<path d="M15 3 L8 8 L15 13 Z M8 3 L1 8 L8 13 Z"/>',
    eject: '<path d="M8 2 L14 9 L2 9 Z"/><rect x="2" y="11" width="12" height="3"/>',
    up: '<path d="M8 3 L14 12 L2 12 Z"/>',
    down: '<path d="M8 13 L2 4 L14 4 Z"/>',
    oil: '<path d="M1.5 6.5 H9 L12 4.5 L15 5.5 L10.5 11.5 H3.5 L1.5 9.5 Z"/><rect x="4.5" y="4" width="3" height="2"/><circle cx="14" cy="10.5" r="1.2"/>',
    temp: '<rect x="7" y="1.5" width="2.2" height="8.5"/><circle cx="8.1" cy="11.5" r="2.6"/><rect x="10.5" y="3" width="3" height="1.2"/><rect x="10.5" y="5.5" width="3" height="1.2"/><rect x="10.5" y="8" width="3" height="1.2"/>',
    battery: '<path fill-rule="evenodd" d="M1.5 5 H14.5 V13.5 H1.5 Z M3 6.5 V12 H13 V6.5 Z"/><rect x="3.5" y="3" width="2.5" height="2"/><rect x="10" y="3" width="2.5" height="2"/><rect x="4" y="8.6" width="3" height="1.2"/><rect x="9.5" y="8.6" width="3" height="1.2"/><rect x="10.4" y="7.7" width="1.2" height="3"/>',
    fuel: '<path fill-rule="evenodd" d="M2.5 2 H9 V14 H2.5 Z M4 3.5 V6.5 H7.5 V3.5 Z"/><path d="M9 5.5 H10.8 L13 7.7 V12.5 H11.6 V8.3 L10.2 6.9 H9 Z"/>',
    fault: '<path fill-rule="evenodd" d="M8 1.5 L15 14 H1 Z M7.2 5.5 V10 H8.8 V5.5 Z M7.2 11 V12.6 H8.8 V11 Z"/>',
    lamp: '<circle cx="8" cy="6.5" r="4.5"/><rect x="6" y="11.5" width="4" height="1.3"/><rect x="6.5" y="13.3" width="3" height="1.3"/>',
    brake: '<path fill-rule="evenodd" d="M8 2 A6 6 0 1 0 8.01 2 Z M8 3.6 A4.4 4.4 0 1 1 7.99 3.6 Z"/><rect x="7.25" y="4.8" width="1.5" height="4.2"/><rect x="7.25" y="10" width="1.5" height="1.5"/>',
    power: '<path fill-rule="evenodd" d="M4.6 4 A5.5 5.5 0 1 0 11.4 4 L10.4 5.2 A4 4 0 1 1 5.6 5.2 Z"/><rect x="7.25" y="1.5" width="1.5" height="6.5"/>'
  };
  function iconSvg(name, cls) { return ICONS[name] ? '<svg class="' + cls + '" data-icon="' + name + '" viewBox="0 0 16 16" aria-hidden="true">' + ICONS[name] + '</svg>' : ''; }

  /* ---------- annunciator ---------- */
  class Annunciator extends HTMLElement {
    static get observedAttributes() { return ['on', 'icon']; }
    connectedCallback() { this._icon(); var self = this; requestAnimationFrame(function () { self._aria(); }); }
    attributeChangedCallback() { if (this.isConnected) { this._icon(); this._aria(); } }
    get on() { return this.hasAttribute('on'); }
    set on(v) { this.toggleAttribute('on', !!v); }
    _icon() {
      var name = this.getAttribute('icon'), cur = this.querySelector(':scope > .vfd-ico');
      if (cur && cur.getAttribute('data-icon') === name) return;
      if (cur) cur.remove();
      if (name) this.insertAdjacentHTML('afterbegin', iconSvg(name, 'vfd-ico'));
    }
    _aria() {
      var label = (this.textContent || '').trim() || this.getAttribute('icon') || '';
      this.setAttribute('aria-label', label + (this.on ? '' : ' (off)'));
    }
  }

  /* ---------- lamp: a filled tile with the icon cut out ---------- */
  class Lamp extends HTMLElement {
    static get observedAttributes() { return ['on', 'icon']; }
    connectedCallback() { this.setAttribute('role', 'img'); this._render(); }
    attributeChangedCallback() { if (this.isConnected) this._render(); }
    get on() { return this.hasAttribute('on'); }
    set on(v) { this.toggleAttribute('on', !!v); }
    _render() {
      var name = this.getAttribute('icon') || '';
      if (name !== this._icon) {
        this._icon = name;
        var cur = this.querySelector(':scope > .vfd-lamp-ico'); if (cur) cur.remove();
        if (name) this.insertAdjacentHTML('afterbegin', iconSvg(name, 'vfd-lamp-ico'));
      }
      this.setAttribute('aria-label', (this.getAttribute('label') || name) + (this.on ? '' : ' (off)'));
    }
  }

  /* ---------- gauges: shared fill + settle behaviour ---------- */
  class Gauge extends HTMLElement {
    connectedCallback() {
      this.setAttribute('role', 'meter'); this.setAttribute('aria-valuemin', '0'); this.setAttribute('aria-valuemax', '1');
      this.update();
    }
    disconnectedCallback() { clearInterval(this._st); this._settling = false; }
    attributeChangedCallback() { if (this.isConnected) this.update(); }
    get value() { return clamp01(parseFloat(this.getAttribute('value')) || 0); }
    set value(v) { this.setAttribute('value', v); }
    get segments() { return parseInt(this.getAttribute('segments'), 10) || this.constructor.defaultSegments; }
    update() {
      var self = this, key = this.constructor.layoutAttrs.map(function (a) { return self.getAttribute(a); }).join('|');
      if (key !== this._key) { this._key = key; this._build(); this._cells = this.querySelectorAll('[data-g] > .s'); }
      var n = this._cells.length;
      if (!this._settling) {
        var pk = parseFloat(this.getAttribute('peak'));
        this._paint(Math.round(this.value * n), isNaN(pk) ? -1 : Math.round(clamp01(pk) * n) - 1);
      }
      this.setAttribute('aria-valuenow', this.value.toFixed(2));
      if (this._after) this._after();
    }
    _paint(k, pk) { for (var i = 0; i < this._cells.length; i++) this._cells[i].classList.toggle('on', i < k || i === pk); }
    /* Full scale, then segments extinguish one by one down to the current value. */
    settle() {
      var self = this, n = this._cells ? this._cells.length : 0, k = n, ms = cssMs(this, '--timing-settle', 20);
      clearInterval(this._st);
      if (!n || reducedMotion()) { this._settling = false; this.update(); return Promise.resolve(); }
      this._settling = true; this._paint(n, -1);
      return new Promise(function (res) {
        self._st = setInterval(function () {
          k--;
          if (k <= Math.round(self.value * n)) { clearInterval(self._st); self._settling = false; self.update(); res(); }
          else self._paint(k, -1);
        }, ms);
      });
    }
  }
  function zoneClass(f, hot, clip) { return f > clip ? ' clip' : (f > hot ? ' hot' : ''); }
  function thresholds(el, h, c) {
    var hot = parseFloat(el.getAttribute('hot')), clip = parseFloat(el.getAttribute('clip'));
    return [isNaN(hot) ? h : hot, isNaN(clip) ? c : clip];
  }

  /* level meter: one channel, horizontal */
  class LevelMeter extends Gauge {
    static get observedAttributes() { return ['value', 'peak', 'segments', 'hot', 'clip', 'label', 'scale']; }
    _build() {
      var n = this.segments, th = thresholds(this, 0.75, 0.92), id = 'vfdglow' + (++uid), cells = [], W = n * 6;
      for (var i = 0; i < n; i++) cells.push('<rect class="s' + zoneClass((i + 1) / n, th[0], th[1]) + '" x="' + (i * 6 + 1) + '" y="2" width="4" height="12"/>');
      var scale = list(this.getAttribute('scale')), scaleHtml = '';
      if (scale.length > 1) scaleHtml = '<div class="vfd-meter-scale">' + scale.map(function (p, k) { return '<span style="left:' + (k / (scale.length - 1) * 100) + '%">' + esc(p) + '</span>'; }).join('') + '</div>';
      this.innerHTML = '<span class="vfd-meter-label">' + esc(this.getAttribute('label') || '') + '</span>' +
        '<div class="vfd-meter-track"><svg class="vfd-svg" xmlns="' + NS + '" viewBox="0 0 ' + W + ' 16" preserveAspectRatio="none" aria-hidden="true">' +
        glowDef(id) + '<g data-g="1" filter="url(#' + id + ')">' + cells.join('') + '</g></svg>' + scaleHtml + '</div>';
      if (this.getAttribute('label')) this.setAttribute('aria-label', this.getAttribute('label'));
    }
  }
  LevelMeter.layoutAttrs = ['segments', 'hot', 'clip', 'label', 'scale'];
  LevelMeter.defaultSegments = 32;

  /* bar gauge: vertical or horizontal, optional taper, limit lamps */
  class BarGauge extends Gauge {
    static get observedAttributes() { return ['value', 'peak', 'segments', 'orient', 'taper', 'low', 'high', 'scale', 'label', 'icon', 'hot', 'clip']; }
    _build() {
      var n = this.segments, h = this.getAttribute('orient') === 'h', taper = this.hasAttribute('taper');
      var th = thresholds(this, 2, 2), id = 'vfdglow' + (++uid), cells = [], P = 7;
      for (var i = 0; i < n; i++) {
        var t = n > 1 ? i / (n - 1) : 1, z = zoneClass((i + 1) / n, th[0], th[1]), size = taper ? 30 * (0.35 + 0.65 * t) : 30;
        if (h) cells.push('<rect class="s' + z + '" x="' + (i * P + 1) + '" y="' + (30 - size) + '" width="' + (P - 2) + '" height="' + size + '"/>');
        else cells.push('<rect class="s' + z + '" x="0" y="' + ((n - 1 - i) * P + 1) + '" width="' + size + '" height="' + (P - 2) + '"/>');
      }
      var vb = h ? (n * P) + ' 30' : '30 ' + (n * P);
      var scale = list(this.getAttribute('scale')), sc = '';
      if (scale.length) sc = '<div class="vfd-bar-scale">' + scale.map(function (p, k) {
        var f = scale.length > 1 ? k / (scale.length - 1) * 100 : 50;
        return '<span style="' + (h ? 'left' : 'bottom') + ':' + f + '%">' + esc(p) + '</span>';
      }).join('') + '</div>';
      var up = this.hasAttribute('high') ? '<vfd-lamp class="vfd-bar-up" icon="up" ink="red" size="xs"></vfd-lamp>' : '';
      var down = this.hasAttribute('low') ? '<vfd-lamp class="vfd-bar-down" icon="down" ink="red" size="xs"></vfd-lamp>' : '';
      var label = this.getAttribute('label'), icon = this.getAttribute('icon');
      var cap = (label || icon) ? '<div class="vfd-bar-cap">' + iconSvg(icon, 'vfd-bar-ico') + (label ? '<span>' + esc(label) + '</span>' : '') + '</div>' : '';
      this.innerHTML = up + '<div class="vfd-bar-track"><svg class="vfd-svg" xmlns="' + NS + '" viewBox="0 0 ' + vb + '" preserveAspectRatio="none" aria-hidden="true">' +
        glowDef(id) + '<g data-g="1" filter="url(#' + id + ')">' + cells.join('') + '</g></svg></div>' + sc + down + cap;
      this._up = this.querySelector('.vfd-bar-up'); this._down = this.querySelector('.vfd-bar-down');
      if (label) this.setAttribute('aria-label', label);
    }
    _after() {
      var v = this.value, lo = parseFloat(this.getAttribute('low')), hi = parseFloat(this.getAttribute('high'));
      if (this._up) this._up.toggleAttribute('on', !this._settling && !isNaN(hi) && v >= hi);
      if (this._down) this._down.toggleAttribute('on', !this._settling && !isNaN(lo) && v <= lo);
    }
  }
  BarGauge.layoutAttrs = ['segments', 'orient', 'taper', 'low', 'high', 'scale', 'label', 'icon', 'hot', 'clip'];
  BarGauge.defaultSegments = 16;

  /* arc gauge: semi, arc (270°), ring (360°) or ramp (rising curve) */
  var ARC = {
    semi: { w: 200, h: 112, cx: 100, cy: 104, r: 60, a0: 180, a1: 360, center: [100, 80] },
    arc: { w: 200, h: 184, cx: 100, cy: 100, r: 56, a0: 135, a1: 405, center: [100, 100] },
    ring: { w: 200, h: 200, cx: 100, cy: 100, r: 60, a0: -90, a1: 270, center: [100, 100] }
  };
  function polar(cx, cy, r, deg) { var a = deg * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; }
  class ArcGauge extends Gauge {
    static get observedAttributes() { return ['value', 'peak', 'segments', 'shape', 'taper', 'scale', 'hot', 'clip']; }
    _build() {
      var shape = this.getAttribute('shape') || 'semi', n = this.segments, taper = this.hasAttribute('taper') || shape === 'ramp';
      var th = thresholds(this, 0.8, 0.92), id = 'vfdglow' + (++uid), bars = [], deco = [], scale = list(this.getAttribute('scale'));
      var W, H, center;
      if (shape === 'ramp') {
        W = 240; H = 124; center = [150, 80];
        var x0 = 14, span = 214, pitch = span / Math.max(1, n - 1), bw = pitch * 0.62;
        var base = function (t) { return 104 - 78 * Math.sin(t * Math.PI / 2); };
        for (var i = 0; i < n; i++) {
          var t = n > 1 ? i / (n - 1) : 1, x = x0 + t * span, yb = base(t), L = taper ? 9 + 14 * t : 16;
          bars.push('<rect class="s' + zoneClass((i + 1) / n, th[0], th[1]) + '" x="' + (x - bw / 2).toFixed(2) + '" y="' + (yb - L).toFixed(2) + '" width="' + bw.toFixed(2) + '" height="' + L.toFixed(2) + '"/>');
        }
        scale.forEach(function (lab, k) {
          var t2 = scale.length > 1 ? k / (scale.length - 1) : 0, x2 = x0 + t2 * span, y2 = base(t2);
          deco.push('<line class="tick" x1="' + x2.toFixed(1) + '" y1="' + (y2 + 2).toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + (y2 + 6).toFixed(1) + '"/>');
          deco.push('<text class="lbl" x="' + x2.toFixed(1) + '" y="' + (y2 + 16).toFixed(1) + '" text-anchor="middle">' + esc(lab) + '</text>');
        });
      } else {
        var g = ARC[shape] || ARC.semi; W = g.w; H = g.h; center = g.center;
        var sweep = g.a1 - g.a0, step = sweep / n, gap = step * 0.38;
        for (var j = 0; j < n; j++) {
          var tj = n > 1 ? j / (n - 1) : 1, L2 = taper ? 10 + 16 * tj : 18;
          var t0 = g.a0 + j * step + gap / 2, t1 = g.a0 + (j + 1) * step - gap / 2;
          bars.push('<polygon class="s' + zoneClass((j + 1) / n, th[0], th[1]) + '" points="' +
            pts([polar(g.cx, g.cy, g.r, t0), polar(g.cx, g.cy, g.r + L2, t0), polar(g.cx, g.cy, g.r + L2, t1), polar(g.cx, g.cy, g.r, t1)]) + '"/>');
        }
        var full = shape === 'ring';
        scale.forEach(function (lab, k) {
          var f = scale.length > 1 ? k / (full ? scale.length : scale.length - 1) : 0, a = g.a0 + f * sweep;
          var lr = g.r + (taper ? 26 : 18) + 10;
          var p1 = polar(g.cx, g.cy, g.r - 3, a), p2 = polar(g.cx, g.cy, g.r - 7, a), pl = polar(g.cx, g.cy, lr, a);
          deco.push('<line class="tick" x1="' + p1[0].toFixed(1) + '" y1="' + p1[1].toFixed(1) + '" x2="' + p2[0].toFixed(1) + '" y2="' + p2[1].toFixed(1) + '"/>');
          deco.push('<text class="lbl" x="' + pl[0].toFixed(1) + '" y="' + pl[1].toFixed(1) + '" text-anchor="middle" dominant-baseline="middle">' + esc(lab) + '</text>');
        });
      }
      var old = this.querySelector(':scope > .vfd-arc-svg'); if (old) old.remove();
      this.insertAdjacentHTML('afterbegin', '<svg class="vfd-svg vfd-arc-svg" xmlns="' + NS + '" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">' +
        glowDef(id) + '<g>' + deco.join('') + '</g><g data-g="1" filter="url(#' + id + ')">' + bars.join('') + '</g></svg>');
      this.style.setProperty('--cx', (center[0] / W * 100) + '%');
      this.style.setProperty('--cy', (center[1] / H * 100) + '%');
    }
  }
  ArcGauge.layoutAttrs = ['segments', 'shape', 'taper', 'scale', 'hot', 'clip'];
  ArcGauge.defaultSegments = 32;

  /* ---------- glyph: a picture made of fixed parts that switch on/off, played in 2–4 frames ---------- */
  function annulus(cx, cy, r0, r1, a0, a1) {
    var p = function (r, a) { a = a * Math.PI / 180; return (cx + r * Math.cos(a)).toFixed(2) + ' ' + (cy + r * Math.sin(a)).toFixed(2); };
    var large = (a1 - a0) > 180 ? 1 : 0;
    return '<path d="M' + p(r1, a0) + ' A' + r1 + ' ' + r1 + ' 0 ' + large + ' 1 ' + p(r1, a1) + ' L' + p(r0, a1) + ' A' + r0 + ' ' + r0 + ' 0 ' + large + ' 0 ' + p(r0, a0) + ' Z"/>';
  }
  function blades(deg) {
    return [0, 120, 240].map(function (a) { return '<ellipse cx="16" cy="8.2" rx="3.6" ry="6" transform="rotate(' + (a + deg) + ' 16 16)"/>'; }).join('');
  }
  var GLYPHS = {
    wifi: { vb: '0 0 32 32', parts: { dot: '<circle cx="16" cy="27" r="2.6"/>', w1: annulus(16, 27, 5.5, 8.5, 225, 315), w2: annulus(16, 27, 10.5, 13.5, 225, 315), w3: annulus(16, 27, 15.5, 18.5, 225, 315) }, frames: 'dot w1 / dot w2 / dot w3', lit: 'dot w1 w2 w3' },
    signal: { vb: '0 0 32 32', parts: { b1: '<rect x="3" y="22" width="5" height="7"/>', b2: '<rect x="10" y="16" width="5" height="13"/>', b3: '<rect x="17" y="10" width="5" height="19"/>', b4: '<rect x="24" y="4" width="5" height="25"/>' }, frames: 'b1 / b1 b2 / b1 b2 b3 / b1 b2 b3 b4', lit: 'b1 b2 b3 b4' },
    talk: {
      vb: '0 0 32 32',
      parts: {
        head: '<circle cx="10" cy="11" r="5.5"/>', body: '<path d="M1 30 Q1 19.5 10 19.5 Q19 19.5 19 30 Z"/>',
        bubble: '<rect x="19.5" y="0.5" width="12" height="7.5" rx="2"/><path d="M21 7.5 H24.5 L19.5 11.5 Z"/>',
        s1: annulus(16.5, 13, 3.5, 5, -40, 40), s2: annulus(16.5, 13, 7, 8.5, -40, 40)
      },
      frames: 'head body / head body bubble', lit: 'head body'
    },
    car: {
      vb: '0 0 32 52',
      parts: {
        body: '<path fill-rule="evenodd" d="M10 13 H22 Q23.5 13 23.5 14.5 V36.5 Q23.5 38 22 38 H10 Q8.5 38 8.5 36.5 V14.5 Q8.5 13 10 13 Z M11 15.5 V20 H21 V15.5 Z M11 32 V35.5 H21 V32 Z"/>',
        hood: '<path d="M9 11 V6 Q9 2 16 2 Q23 2 23 6 V11 Z"/>',
        trunk: '<path d="M9 40 H23 V46 Q23 49.5 16 49.5 Q9 49.5 9 46 Z"/>',
        'door-fl': '<rect x="3.5" y="14" width="3.5" height="11"/>', 'door-rl': '<rect x="3.5" y="26.5" width="3.5" height="11"/>',
        'door-fr': '<rect x="25" y="14" width="3.5" height="11"/>', 'door-rr': '<rect x="25" y="26.5" width="3.5" height="11"/>'
      },
      frames: 'body hood trunk / body hood trunk door-fl door-fr door-rl door-rr', lit: 'body hood trunk'
    },
    tire: { vb: '0 0 32 32', parts: { tire: '<path fill-rule="evenodd" d="M16 2.5 A13.5 13.5 0 1 0 16.01 2.5 Z M16 8.5 A7.5 7.5 0 1 1 15.99 8.5 Z"/>', hub: '<circle cx="16" cy="16" r="3.5"/>' }, frames: 'tire hub / hub', lit: 'tire hub' },
    meal: {
      vb: '0 0 32 32',
      parts: {
        plate: '<rect x="2" y="25" width="28" height="3.5" rx="1.75"/>', cloche: '<path d="M4.5 23.5 A11.5 11.5 0 0 1 27.5 23.5 Z"/><circle cx="16" cy="10" r="1.8"/>',
        s1: '<rect x="9" y="2" width="2" height="5" rx="1"/>', s2: '<rect x="15" y="1" width="2" height="5" rx="1"/>', s3: '<rect x="21" y="2" width="2" height="5" rx="1"/>'
      },
      frames: 'plate cloche s1 / plate cloche s2 / plate cloche s3', lit: 'plate cloche'
    },
    fan: { vb: '0 0 32 32', parts: { hub: '<circle cx="16" cy="16" r="3"/>', a: blades(0), b: blades(60) }, frames: 'hub a / hub b', lit: 'hub a' },
    seek: { vb: '0 0 32 32', parts: { c1: '<path d="M2 6 L10 16 L2 26 H6 L14 16 L6 6 Z"/>', c2: '<path d="M10 6 L18 16 L10 26 H14 L22 16 L14 6 Z"/>', c3: '<path d="M18 6 L26 16 L18 26 H22 L30 16 L22 6 Z"/>' }, frames: 'c1 / c1 c2 / c1 c2 c3', lit: 'c1 c2 c3' },
    battery: {
      vb: '0 0 32 32',
      parts: {
        shell: '<path fill-rule="evenodd" d="M2 8 H27 V24 H2 Z M4 10 V22 H25 V10 Z"/><rect x="28" y="12.5" width="3" height="7"/>',
        c1: '<rect x="5.5" y="11.5" width="5.5" height="9"/>', c2: '<rect x="12" y="11.5" width="5.5" height="9"/>', c3: '<rect x="18.5" y="11.5" width="5" height="9"/>'
      },
      frames: 'shell c1 / shell c1 c2 / shell c1 c2 c3', lit: 'shell c1 c2 c3'
    }
  };
  function partSet(s) { var o = {}; (s || '').split(/[\s,]+/).forEach(function (p) { if (p) o[p] = true; }); return o; }
  function partsSvg(def, id) {
    var out = [];
    for (var name in def.parts) out.push('<g class="s" data-p="' + name + '">' + def.parts[name] + '</g>');
    return '<svg class="vfd-svg" xmlns="' + NS + '" viewBox="' + def.vb + '" aria-hidden="true">' + glowDef(id) + '<g filter="url(#' + id + ')">' + out.join('') + '</g></svg>';
  }
  class Glyph extends HTMLElement {
    static get observedAttributes() { return ['icon', 'lit', 'warn', 'alarm', 'frames', 'play']; }
    connectedCallback() { this.setAttribute('role', 'img'); this.update(); }
    disconnectedCallback() { this.stop(); }
    attributeChangedCallback() { if (this.isConnected) this.update(); }
    get def() { return GLYPHS[this.getAttribute('icon')] || null; }
    get frames() { var d = this.def, f = this.getAttribute('frames') || (d && d.frames) || ''; return f.split('/').map(function (s) { return s.trim(); }); }
    update() {
      var d = this.def; if (!d) { this.innerHTML = ''; this._icon = null; return; }
      if (this._icon !== this.getAttribute('icon')) { this._icon = this.getAttribute('icon'); this.innerHTML = partsSvg(d, 'vfdglow' + (++uid)); this._parts = this.querySelectorAll('[data-p]'); }
      this.setAttribute('aria-label', this.getAttribute('label') || this._icon);
      if (this.hasAttribute('play') && !reducedMotion()) this.play();
      else { this.stop(); this._paint(this.hasAttribute('play') ? this.frames[this.frames.length - 1] : (this.hasAttribute('lit') ? this.getAttribute('lit') : d.lit)); }
    }
    _paint(litStr) {
      var lit = partSet(litStr), warn = partSet(this.getAttribute('warn')), alarm = partSet(this.getAttribute('alarm'));
      for (var i = 0; i < this._parts.length; i++) {
        var el = this._parts[i], p = el.getAttribute('data-p');
        el.classList.toggle('hot', !!warn[p] && !alarm[p]); el.classList.toggle('clip', !!alarm[p]);
        el.classList.toggle('on', !!(lit[p] || warn[p] || alarm[p]));
      }
    }
    /* show frame i (0-based) */
    frame(i) { var f = this.frames; this._f = ((i % f.length) + f.length) % f.length; this._paint(f[this._f]); }
    play() {
      if (this._t) return;
      var self = this, once = this.getAttribute('play') === 'once', ms = cssMs(this, '--timing-frame', 350);
      this.frame(0);
      this._t = setInterval(function () {
        if (once && self._f >= self.frames.length - 1) { self.stop(); return; }
        self.frame(self._f + 1);
      }, ms);
    }
    stop() { if (this._t) { clearInterval(this._t); this._t = null; } }
  }
  Glyph.register = function (name, def) { GLYPHS[name] = def; };

  /* ---------- wedge: a triangular pointer at a fixed target ---------- */
  var WEDGE_ROT = { right: 0, down: 90, left: 180, up: 270 };
  class Wedge extends HTMLElement {
    static get observedAttributes() { return ['dir', 'on']; }
    connectedCallback() { this.setAttribute('role', 'img'); this.update(); }
    attributeChangedCallback() { if (this.isConnected) this.update(); }
    get on() { return this.hasAttribute('on'); }
    set on(v) { this.toggleAttribute('on', !!v); }
    update() {
      var dir = this.getAttribute('dir') || 'right';
      if (dir !== this._dir) {
        this._dir = dir; var id = 'vfdglow' + (++uid);
        this.innerHTML = '<svg class="vfd-svg" xmlns="' + NS + '" viewBox="0 0 16 16" aria-hidden="true">' + glowDef(id) +
          '<g filter="url(#' + id + ')"><polygon class="s" points="2,1.5 14.5,8 2,14.5" transform="rotate(' + (WEDGE_ROT[dir] || 0) + ' 8 8)"/></g></svg>';
        this._s = this.querySelector('.s');
      }
      this._s.classList.toggle('on', this.on);
      this.setAttribute('aria-label', (this.getAttribute('label') || 'indicator') + (this.on ? '' : ' (off)'));
    }
  }

  /* ---------- 5×7 dot font (columns, LSB = top row), ASCII 0x20–0x7E ---------- */
  var F57src = ('0000000000 00005f0000 0007000700 147f147f14 242a7f2a12 2313086462 3649552250 0005030000 001c224100 0041221c00 ' +
    '082a1c2a08 08083e0808 0050300000 0808080808 0060600000 2010080402 3e5149453e 00427f4000 4261514946 2141454b31 ' +
    '1814127f10 2745454539 3c4a494930 0171090503 3649494936 064949291e 0036360000 0056360000 0008142241 1414141414 ' +
    '4122140800 0201510906 324979413e 7e1111117e 7f49494936 3e41414122 7f4141221c 7f49494941 7f09090101 3e41415132 ' +
    '7f0808087f 00417f4100 2040413f01 7f08142241 7f40404040 7f0204027f 7f0408107f 3e4141413e 7f09090906 3e4151215e ' +
    '7f09192946 4649494931 01017f0101 3f4040403f 1f2040201f 7f2018207f 6314081463 0304780403 6151494543 00007f4141 ' +
    '0204081020 41417f0000 0402010204 4040404040 0001020400 2054545478 7f48444438 3844444420 384444487f 3854545418 ' +
    '087e090102 081454543c 7f08040478 00447d4000 2040443d00 007f102844 00417f4000 7c04180478 7c08040478 3844444438 ' +
    '7c14141408 081414187c 7c08040408 4854545420 043f444020 3c4040207c 1c2040201c 3c4030403c 4428102844 0c5050503c ' +
    '4464544c44 0008364100 00007f0000 0041360800 0201020402').split(' ');
  var F57x = { '°': '0006090906', '█': '7f7f7f7f7f', '▲': '40707c7040', '▼': '01071f0701', '►': '7f3e1c0800', '◄': '00081c3e7f', '♪': '30783f020c', '·': '0000080000' };
  function glyph57(ch) {
    var h = F57x[ch], c = ch.charCodeAt(0);
    if (!h && c >= 32 && c <= 126) h = F57src[c - 32];
    if (!h && ch.normalize) { var base = ch.normalize('NFD').charAt(0); if (base !== ch) return glyph57(base); }
    if (!h) h = '0000000000';
    return [0, 1, 2, 3, 4].map(function (k) { return parseInt(h.substr(k * 2, 2), 16); });
  }

  /* ---------- dot surface: canvas renderer with ghost dots, decay and bloom ---------- */
  var colorCtx = null;
  function rgb(str) {
    if (!colorCtx) colorCtx = document.createElement('canvas').getContext('2d');
    colorCtx.fillStyle = '#000'; colorCtx.fillStyle = str || '#000';
    var v = colorCtx.fillStyle;
    if (v[0] === '#') return [parseInt(v.substr(1, 2), 16), parseInt(v.substr(3, 2), 16), parseInt(v.substr(5, 2), 16)];
    var m = v.match(/[\d.]+/g) || [0, 0, 0]; return [+m[0], +m[1], +m[2]];
  }
  function cssVar(el, name, fb) { var v = getComputedStyle(el).getPropertyValue(name).trim(); return v || fb; }
  function panelPower(el) { var p = el.closest && el.closest('vfd-panel'); return p ? (p.getAttribute('power') || 'on') : 'on'; }

  function DotSurface(host) {
    this.host = host;
    this.canvas = document.createElement('canvas'); this.canvas.className = 'vfd-canvas';
    this.ctx = this.canvas.getContext('2d');
    this.glow = document.createElement('canvas'); this.gctx = this.glow.getContext('2d');
    host.appendChild(this.canvas);
  }
  DotSurface.prototype.layout = function (xs, ys, size, W, H, round) {
    this.xs = xs; this.ys = ys; this.n = xs.length; this.size = size; this.W = W; this.H = H; this.round = !!round;
    this.target = new Uint8Array(this.n); this.b = new Float32Array(this.n);
    var dpr = window.devicePixelRatio || 1; this.dpr = dpr;
    this.canvas.width = Math.ceil(W * dpr); this.canvas.height = Math.ceil(H * dpr);
    this.canvas.style.width = W + 'px'; this.canvas.style.height = H + 'px';
    this.glow.width = Math.max(1, Math.ceil(W / 3)); this.glow.height = Math.max(1, Math.ceil(H / 3));
  };
  DotSurface.prototype.kick = function () {
    if (this._raf) return;
    var self = this; this._last = 0;
    this._raf = requestAnimationFrame(function f(t) { self._raf = self._tick(t) ? requestAnimationFrame(f) : null; });
  };
  DotSurface.prototype._tick = function (t) {
    var dt = this._last ? t - this._last : 1000; this._last = t;
    var decay = cssMs(this.host, '--timing-decay', 90), power = panelPower(this.host), moving = false;
    for (var i = 0; i < this.n; i++) {
      var on = power === 'lamp' ? 1 : (power === 'off' ? 0 : this.target[i]);
      if (on) this.b[i] = 1;
      else if (this.b[i] > 0) { this.b[i] = Math.max(0, this.b[i] - dt / decay); if (this.b[i] > 0) moving = true; }
    }
    this._draw();
    return moving;
  };
  DotSurface.prototype._dots = function (ctx, sel, scale) {
    var s = this.size * scale;
    ctx.beginPath();
    for (var i = 0; i < this.n; i++) {
      if (!sel(i)) continue;
      var x = this.xs[i] * scale, y = this.ys[i] * scale;
      if (this.round) { ctx.moveTo(x + s, y + s / 2); ctx.arc(x + s / 2, y + s / 2, s / 2, 0, Math.PI * 2); }
      else ctx.rect(x, y, s, s);
    }
    ctx.fill();
  };
  DotSurface.prototype._draw = function () {
    var ctx = this.ctx, b = this.b, host = this.host;
    var ink = rgb(cssVar(host, '--vfd-ink', '#62f5d9')), ghost = rgb(cssVar(host, '--vfd-ghost', '#10302a'));
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, this.W, this.H);
    ctx.fillStyle = 'rgb(' + ghost.join(',') + ')';
    this._dots(ctx, function (i) { return b[i] < 1; }, 1);
    for (var k = 0; k < 3; k++) {
      var lo = k / 3, hi = (k + 1) / 3, f = (k + 0.5) / 3;
      ctx.fillStyle = 'rgb(' + ghost.map(function (g, j) { return Math.round(g + (ink[j] - g) * f); }).join(',') + ')';
      this._dots(ctx, function (i) { return b[i] > lo && b[i] <= hi && b[i] < 1; }, 1);
    }
    ctx.fillStyle = 'rgb(' + ink.join(',') + ')';
    this._dots(ctx, function (i) { return b[i] >= 1; }, 1);
    /* bloom: lit dots drawn small, scaled back up blurred, added on top */
    var g = this.gctx; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.glow.width, this.glow.height);
    g.fillStyle = 'rgb(' + ink.join(',') + ')';
    this._dots(g, function (i) { return b[i] > 0.5; }, 1 / 3);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.4; ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.glow, -1, -1, this.W + 2, this.H + 2);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  };

  /* ---------- dot matrix: character cells (5×7) or free pixels ---------- */
  class DotMatrix extends HTMLElement {
    static get observedAttributes() { return ['mode', 'cols', 'rows', 'width', 'height', 'text', 'dot', 'pitch', 'cursor', 'scroll', 'align']; }
    connectedCallback() {
      if (!this._s) this._s = new DotSurface(this);
      this.setAttribute('role', 'img');
      this._layout(); this._render();
    }
    disconnectedCallback() { this._timers(false); }
    attributeChangedCallback(n) {
      if (!this.isConnected || !this._s) return;
      if (['mode', 'cols', 'rows', 'width', 'height', 'dot', 'pitch'].indexOf(n) >= 0) this._layout();
      this._render();
    }
    get pixel() { return this.getAttribute('mode') === 'pixel'; }
    _layout() {
      var p = parseFloat(this.getAttribute('pitch')) || parseFloat(cssVar(this, '--dot-pitch', '4')) || 4, size = p * 0.78, xs = [], ys = [], W, H;
      if (this.pixel) {
        var w = parseInt(this.getAttribute('width'), 10) || 64, h = parseInt(this.getAttribute('height'), 10) || 16;
        this.pw = w; this.ph = h; this._buf = new Uint8Array(w * h);
        for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) { xs.push(x * p); ys.push(y * p); }
        W = w * p; H = h * p;
      } else {
        var cols = parseInt(this.getAttribute('cols'), 10) || 16, rows = parseInt(this.getAttribute('rows'), 10) || 2;
        var cw = 5 * p + p * 1.3, rh = 7 * p + p * 2.5;
        this.cols = cols; this.rows = rows;
        for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) for (var dy = 0; dy < 7; dy++) for (var dx = 0; dx < 5; dx++) { xs.push(c * cw + dx * p); ys.push(r * rh + dy * p); }
        W = cols * cw - p * 1.3 + (p - size); H = rows * rh - p * 2.5 + (p - size);
      }
      this._s.layout(xs, ys, size, Math.ceil(W), Math.ceil(H), this.getAttribute('dot') === 'round');
    }
    _lines() { return (this.getAttribute('text') || '').split(/\n|\\n/); }
    _render() {
      var s = this._s;
      if (this.pixel) { for (var i = 0; i < s.n; i++) s.target[i] = this._buf[i]; }
      else {
        var lines = this._lines(), cols = this.cols, sc = parseInt(this.getAttribute('scroll'), 10), right = this.getAttribute('align') === 'right';
        var cur = list(this.getAttribute('cursor')).map(Number);
        for (var r = 0; r < this.rows; r++) {
          var line = lines[r] || '';
          if (r === sc && line.length > cols) { var loop = line + '   '; var off = (this._scroll || 0) % loop.length; line = (loop + loop).substr(off, cols); }
          else if (right) line = (new Array(cols + 1).join(' ') + line).slice(-cols);
          for (var c = 0; c < cols; c++) {
            var bits = glyph57(line.charAt(c) || ' ');
            if (cur.length === 2 && cur[0] === c && cur[1] === r && this._blink) bits = [127, 127, 127, 127, 127];
            var base = (r * cols + c) * 35;
            for (var dy = 0; dy < 7; dy++) for (var dx = 0; dx < 5; dx++) s.target[base + dy * 5 + dx] = (bits[dx] >> dy) & 1;
          }
        }
        this.setAttribute('aria-label', lines.join(' ').trim());
      }
      this._timers(true);
      s.kick();
    }
    _timers(on) {
      var self = this, needScroll = on && !this.pixel && this.hasAttribute('scroll') && !reducedMotion(), needCur = on && !this.pixel && this.hasAttribute('cursor');
      if (needScroll && !this._st) this._st = setInterval(function () { self._scroll = (self._scroll || 0) + 1; self._render(); }, cssMs(this, '--timing-step', 80) * 3);
      if (!needScroll && this._st) { clearInterval(this._st); this._st = null; }
      if (needCur && !this._ct) this._ct = setInterval(function () { self._blink = !self._blink; self._render(); }, cssMs(this, '--timing-blink', 500));
      if (!needCur && this._ct) { clearInterval(this._ct); this._ct = null; }
    }
    _power() { if (this._s) this._s.kick(); }
    /* pixel-mode drawing API; call flush() to show */
    clear() { if (this._buf) this._buf.fill(0); return this; }
    set(x, y, on) { if (this._buf && x >= 0 && y >= 0 && x < this.pw && y < this.ph) this._buf[y * this.pw + x] = on === false ? 0 : 1; return this; }
    get(x, y) { return this._buf ? this._buf[y * this.pw + x] : 0; }
    print(x, y, str) {
      for (var k = 0; k < str.length; k++) {
        var bits = glyph57(str.charAt(k));
        for (var dx = 0; dx < 5; dx++) for (var dy = 0; dy < 7; dy++) if ((bits[dx] >> dy) & 1) this.set(x + k * 6 + dx, y + dy, true);
      }
      return this;
    }
    bitmap(x, y, rows) { var self = this; rows.forEach(function (row, dy) { for (var dx = 0; dx < row.length; dx++) if (row[dx] === '1' || row[dx] === '#') self.set(x + dx, y + dy, true); }); return this; }
    flush() { this._render(); return this; }
  }

  /* ---------- phosphor screen: high-persistence raster with a monospace face ---------- */
  class PhosphorScreen extends HTMLElement {
    static get observedAttributes() { return ['cols', 'rows', 'text', 'font-size', 'cursor']; }
    connectedCallback() {
      if (!this._c) {
        this._c = document.createElement('canvas'); this._c.className = 'vfd-canvas'; this.appendChild(this._c);
        this._ctx = this._c.getContext('2d'); this._vec = []; this._fades = 0;
        /* the persistent image lives off-screen, sharp; bloom is added once per frame on the visible canvas */
        this._buf = document.createElement('canvas'); this._bctx = this._buf.getContext('2d', { willReadFrequently: true });
        this._glow = document.createElement('canvas'); this._gctx = this._glow.getContext('2d');
        this._lines = this.hasAttribute('text') ? this.getAttribute('text').split(/\n|\\n/) : [''];
        var self = this;
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { self._layout(); self._dirty(); });
      }
      this.setAttribute('role', 'log');
      this._layout(); this._cursorTimer(); this._dirty();
    }
    disconnectedCallback() { if (this._ct) { clearInterval(this._ct); this._ct = null; } }
    attributeChangedCallback(n, o, v) {
      if (!this._c) return;
      if (n === 'text') this._lines = (v || '').split(/\n|\\n/);
      if (n === 'cols' || n === 'rows' || n === 'font-size') this._layout();
      this._cursorTimer(); this._dirty();
    }
    _layout() {
      var cols = parseInt(this.getAttribute('cols'), 10) || 40, rows = parseInt(this.getAttribute('rows'), 10) || 12;
      var fs = parseFloat(this.getAttribute('font-size')) || 15, fam = cssVar(this, '--font-mono', 'monospace'), ctx = this._ctx;
      ctx.font = fs + 'px ' + fam;
      var cw = ctx.measureText('M').width || fs * 0.6, lh = Math.round(fs * 1.3), pad = Math.round(fs * 0.8);
      this._m = { cols: cols, rows: rows, fs: fs, fam: fam, cw: cw, lh: lh, pad: pad, W: Math.ceil(cols * cw + pad * 2), H: Math.ceil(rows * lh + pad * 2) };
      var dpr = window.devicePixelRatio || 1; this._dpr = dpr;
      this._c.width = this._buf.width = Math.ceil(this._m.W * dpr); this._c.height = this._buf.height = Math.ceil(this._m.H * dpr);
      this._glow.width = Math.ceil(this._m.W / 4); this._glow.height = Math.ceil(this._m.H / 4);
      this._c.style.width = this._m.W + 'px'; this._c.style.height = this._m.H + 'px';
      this._full = true;
    }
    _cursorTimer() {
      var self = this, want = this.hasAttribute('cursor');
      if (want && !this._ct) this._ct = setInterval(function () { self._blink = !self._blink; self._dirty(); }, cssMs(this, '--timing-blink', 500));
      if (!want && this._ct) { clearInterval(this._ct); this._ct = null; this._blink = false; }
    }
    /* text API */
    write(str) {
      var m = this._m, L = this._lines;
      for (var i = 0; i < str.length; i++) {
        var ch = str.charAt(i);
        if (ch === '\n') L.push('');
        else { if (L[L.length - 1].length >= m.cols) L.push(''); L[L.length - 1] += ch; }
      }
      while (L.length > m.rows) L.shift();
      this._dirty(); return this;
    }
    println(s) { return this.write((s || '') + '\n'); }
    setLines(arr) { this._lines = arr.slice(-this._m.rows); this._dirty(); return this; }
    clear() { this._lines = ['']; this._vec = []; this._dirty(); return this; }
    /* vector API: points in 0..1 of the screen; replaces the current trace, the old one fades */
    plot(points, opts) { this._vec = [{ pts: points, closed: !!(opts && opts.closed), width: (opts && opts.width) || 1.6 }]; this._dirty(); return this; }
    _power() { this._dirty(); }
    _dirty() {
      this._changed = performance.now();
      if (this._raf || !this._c) return;
      var self = this; this._last = 0;
      this._raf = requestAnimationFrame(function f(t) { self._raf = self._tick(t) ? requestAnimationFrame(f) : null; });
    }
    _tick(t) {
      var ctx = this._bctx, m = this._m, dpr = this._dpr, tau = cssMs(this, '--timing-persist', 80);
      var dt = this._last ? t - this._last : 16; this._last = t;
      var settled = (t - this._changed) > tau * 5, power = panelPower(this);
      /* the image is light on a transparent canvas: the glass behind it is the panel's, or the screen's own background */
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
      if (this._full || settled || reducedMotion()) { ctx.clearRect(0, 0, m.W, m.H); this._full = false; this._acc = 0; }
      else {
        /* fade in steps of at least 8%: tiny per-frame fades round to zero in 8-bit and leave a stuck glow */
        this._acc = (this._acc || 0) + dt;
        var a = 1 - Math.exp(-this._acc / tau);
        if (a >= 0.08) {
          ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = a; ctx.fillStyle = '#000';
          ctx.fillRect(0, 0, m.W, m.H);
          ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; this._acc = 0;
          if (++this._fades % 3 === 0) this._snap();
        }
      }
      if (power !== 'off') this._content(power === 'lamp');
      /* present: sharp image + one bounded bloom pass (never accumulated into the persistence) */
      var out = this._ctx, g = this._gctx;
      out.setTransform(1, 0, 0, 1, 0, 0); out.globalCompositeOperation = 'source-over'; out.globalAlpha = 1;
      out.clearRect(0, 0, this._c.width, this._c.height);
      out.drawImage(this._buf, 0, 0);
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'copy'; g.imageSmoothingEnabled = true;
      g.drawImage(this._buf, 0, 0, this._glow.width, this._glow.height);
      out.globalCompositeOperation = 'lighter'; out.globalAlpha = 0.28; out.imageSmoothingEnabled = true;
      out.drawImage(this._glow, 0, 0, this._c.width, this._c.height);
      out.globalCompositeOperation = 'source-over'; out.globalAlpha = 1;
      /* the cursor is drawn live, outside the persistence, so it leaves no trail behind the text */
      if (power === 'on' && this.hasAttribute('cursor') && this._blink) {
        var L = this._lines, lr = Math.min(L.length, m.rows) - 1, lc = Math.min((L[lr] || '').length, m.cols - 1);
        out.setTransform(dpr, 0, 0, dpr, 0, 0); out.fillStyle = cssVar(this, '--vfd-ink', '#62f5d9');
        out.fillRect(m.pad + lc * m.cw, m.pad + lr * m.lh + 2, m.cw - 1, m.lh - 4);
      }
      return !settled;
    }
    /* the last few levels of opacity can never fade by multiplication: clear them */
    _snap() {
      var c = this._buf, img = this._bctx.getImageData(0, 0, c.width, c.height), d = img.data, T = 8, hit = false;
      for (var i = 0; i < d.length; i += 4) {
        if (d[i + 3] && d[i + 3] <= T) { d[i] = d[i + 1] = d[i + 2] = d[i + 3] = 0; hit = true; }
      }
      if (hit) this._bctx.putImageData(img, 0, 0);
    }
    _content(lamp) {
      var ctx = this._bctx, m = this._m, ink = cssVar(this, '--vfd-ink', '#62f5d9');
      ctx.fillStyle = ink; ctx.strokeStyle = ink; ctx.shadowBlur = 0;
      ctx.font = m.fs + 'px ' + m.fam; ctx.textBaseline = 'top';
      var L = this._lines;
      for (var r = 0; r < m.rows; r++) {
        var y = m.pad + r * m.lh + (m.lh - m.fs) / 2;
        if (lamp) { ctx.fillRect(m.pad, m.pad + r * m.lh, m.cols * m.cw, m.lh - 2); continue; }
        var line = L[r] || '';
        for (var c = 0; c < line.length && c < m.cols; c++) ctx.fillText(line.charAt(c), m.pad + c * m.cw, y);
      }
      var iw = m.W - m.pad * 2, ih = m.H - m.pad * 2;
      this._vec.forEach(function (v) {
        if (!v.pts.length) return;
        ctx.lineWidth = v.width; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.beginPath();
        v.pts.forEach(function (p, i) { var x = m.pad + p[0] * iw, y = m.pad + p[1] * ih; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
        if (v.closed) ctx.closePath();
        ctx.stroke();
      });
      ctx.shadowBlur = 0;
    }
  }

  /* ---------- physical controls ---------- */
  /* Hotkeys: an optional single key on the computer keyboard per physical key. No modifiers, ever. */
  var HOTKEY_GLYPH = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Enter: '↵', ' ': '␣', Space: '␣', Escape: 'ESC' };
  function hotkeyNorm(k) { if (!k) return ''; if (k === 'Space') return ' '; return k.length === 1 ? k.toUpperCase() : k; }
  var hotkeyDown = null;
  function hotkeyFind(e) {
    var want = hotkeyNorm(e.key), found = null;
    document.querySelectorAll('vfd-key[hotkey]').forEach(function (k) {
      if (!found && hotkeyNorm(k.getAttribute('hotkey')) === want && !k.hasAttribute('disabled') && k.getClientRects().length && !k.closest('[inert]')) found = k;
    });
    return found;
  }
  function hotkeyIgnore(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return true;
    var t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return true;
    /* a focused cap already handles Enter/Space natively */
    if (t && t.classList && t.classList.contains('vfd-key-cap') && (e.key === 'Enter' || e.key === ' ')) return true;
    return false;
  }
  /* holding Cmd, Alt or Ctrl reveals the hotkeys in place of the key names — modifiers only reveal, never press */
  var REVEAL = { Meta: 1, Alt: 1, Control: 1 };
  function reveal(on) { document.documentElement.toggleAttribute('data-vfd-hotkeys', !!on); }
  window.addEventListener('blur', function () { reveal(false); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) reveal(false); });
  document.addEventListener('keyup', function (e) { if (REVEAL[e.key]) reveal(e.metaKey || e.altKey || e.ctrlKey); });
  document.addEventListener('keydown', function (e) {
    if (REVEAL[e.key]) { reveal(true); return; }
    if (hotkeyIgnore(e)) return;
    var k = hotkeyFind(e); if (!k) return;
    e.preventDefault();
    if (e.repeat || hotkeyDown) return;
    hotkeyDown = k; k._down();
  });
  document.addEventListener('keyup', function (e) {
    if (!hotkeyDown || hotkeyNorm(e.key) !== hotkeyNorm(hotkeyDown.getAttribute('hotkey'))) return;
    var k = hotkeyDown; hotkeyDown = null; k._up(true);
  });

  /* Key: a physical button. Uniform cap, printed legend around (or on) it, optional LED, optional hotkey. */
  class Key extends HTMLElement {
    static get observedAttributes() { return ['label', 'label-pos', 'shape', 'led', 'led-pos', 'led-blink', 'disabled', 'hotkey', 'aria-label', 'ack']; }
    connectedCallback() {
      if (!this._cap) {
        var self = this;
        this._cap = document.createElement('button'); this._cap.type = 'button'; this._cap.className = 'vfd-key-cap';
        this._lbl = document.createElement('span'); this._lbl.className = 'vfd-key-label';
        this._led = document.createElement('span'); this._led.className = 'vfd-led'; this._led.setAttribute('aria-hidden', 'true');
        this.appendChild(this._cap); this.appendChild(this._lbl); this.appendChild(this._led);
        this._cap.addEventListener('pointerdown', function (e) { if (e.button > 0) return; self._down(); });
        ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { self._cap.addEventListener(ev, function () { self._up(false); }); });
        this._cap.addEventListener('click', function (e) {
          e.stopPropagation();
          if (self.hasAttribute('disabled')) return;
          if (self._held) { self._held = false; return; }
          self._press();
        });
      }
      this._render();
    }
    attributeChangedCallback() { if (this._cap) this._render(); }
    _press() {
      this.dispatchEvent(new CustomEvent('press', { bubbles: true }));
      if (this.hasAttribute('ack') && this.getAttribute('ack') !== 'manual') this.ack(parseInt(this.getAttribute('ack'), 10) || 1);
    }
    /* acknowledge: the key's LED blinks once (action done) or twice (process finished).
       For keys whose action has no other visible result. Inverts a lit LED; lights a dark one. */
    ack(times) {
      var self = this, n = (times || 1) * 2, i = 0, ms = cssMs(this, '--timing-confirm', 120);
      var led = this.getAttribute('led'), color = led && led !== 'off' ? led : (this.getAttribute('lens') || 'green');
      var startLit = !!(led && led !== 'off');
      clearTimeout(this._ackT);
      this.setAttribute('data-ack-color', color);
      var step = function () {
        if (i >= n) { self.removeAttribute('data-ack'); self.removeAttribute('data-ack-color'); return; }
        var lit = (i % 2 === 0) ? !startLit : startLit;
        self.setAttribute('data-ack', lit ? 'on' : 'off');
        i++; self._ackT = setTimeout(step, ms);
      };
      step();
      return this;
    }
    _down() {
      if (this.hasAttribute('disabled')) return;
      var self = this; this._stop(); this._held = false; this.setAttribute('data-down', '');
      this._hold = setTimeout(function () {
        self._held = true;
        self.dispatchEvent(new CustomEvent('hold', { bubbles: true }));
        if (self.hasAttribute('repeat')) self._rep = setInterval(function () {
          self.dispatchEvent(new CustomEvent('repeat', { bubbles: true }));
          if (self.hasAttribute('ack') && self.getAttribute('ack') !== 'manual') self.ack(1);
        }, 120);
      }, 550);
    }
    _stop() { clearTimeout(this._hold); clearInterval(this._rep); this._hold = this._rep = null; this.removeAttribute('data-down'); }
    /* fromKeyboard: there is no click after a keyup, so the press is dispatched here */
    _up(fromKeyboard) {
      var wasDown = this.hasAttribute('data-down'); this._stop();
      if (fromKeyboard && wasDown) { if (this._held) this._held = false; else this._press(); }
    }
    /* the legend carries both: the printed name, and the hotkey (shown instead while Cmd/Alt/Ctrl is held) */
    _legend(text) {
      var hk = this.getAttribute('hotkey');
      if (!hk) return '<span class="vfd-legend-name">' + esc(text) + '</span>';
      var glyph = HOTKEY_GLYPH[hk] || hotkeyNorm(hk);
      return '<span class="vfd-legend-name">' + esc(text) + '</span><span class="vfd-legend-key">' + esc(glyph) + '</span>';
    }
    _render() {
      var label = this.getAttribute('label') || '', pos = this.getAttribute('label-pos') || 'bottom', led = this.getAttribute('led');
      /* the LED always sits opposite the legend (legend below → LED above, legend left → LED right…) */
      var OPP = { bottom: 'top', top: 'bottom', left: 'right', right: 'left', inside: 'top' };
      var ledPos = this.getAttribute('led-pos') || OPP[pos] || 'top', hk = this.getAttribute('hotkey');
      if (label && pos !== 'inside' && ledPos === pos) ledPos = OPP[pos];
      this._cap.innerHTML = pos === 'inside' ? this._legend(label) : '';
      if (ledPos === 'inside') this._cap.appendChild(this._led); else if (this._led.parentNode !== this) this.appendChild(this._led);
      this._lbl.innerHTML = pos === 'inside' ? '' : this._legend(label);
      this._lbl.setAttribute('data-pos', pos); this._lbl.hidden = pos === 'inside' || (!label && !hk);
      this._led.setAttribute('data-pos', ledPos); this._led.hidden = !this.hasAttribute('led') && !this.hasAttribute('ack');
      this._cap.disabled = this.hasAttribute('disabled');
      var state = led && led !== 'off' ? ' — LED ' + led + (this.getAttribute('led-blink') ? ' ' + this.getAttribute('led-blink') : '') : '';
      this._cap.setAttribute('aria-label', (this.getAttribute('aria-label') || label || 'key') + state);
      if (hk) this._cap.setAttribute('aria-keyshortcuts', hk === ' ' ? 'Space' : hk); else this._cap.removeAttribute('aria-keyshortcuts');
    }
    focus() { this._cap.focus(); }
  }

  /* Knob: a detented rotary control (use sparingly). Emits 'step' with detail.delta = ±1. */
  class Knob extends HTMLElement {
    static get observedAttributes() { return ['label', 'label-pos', 'detents']; }
    connectedCallback() {
      if (!this._cap) {
        var self = this;
        this._cap = document.createElement('div'); this._cap.className = 'vfd-knob-cap';
        this._cap.tabIndex = 0; this._cap.setAttribute('role', 'slider');
        this._cap.innerHTML = '<span class="vfd-knob-notch"></span>';
        this._lbl = document.createElement('span'); this._lbl.className = 'vfd-key-label';
        this.appendChild(this._cap); this.appendChild(this._lbl);
        this._pos = 0;
        this._cap.addEventListener('wheel', function (e) { e.preventDefault(); self.step(e.deltaY < 0 ? 1 : -1); }, { passive: false });
        this._cap.addEventListener('keydown', function (e) {
          if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); self.step(1); }
          if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); self.step(-1); }
        });
        var y0 = null;
        this._cap.addEventListener('pointerdown', function (e) { y0 = e.clientY; self._cap.setPointerCapture(e.pointerId); });
        this._cap.addEventListener('pointermove', function (e) {
          if (y0 == null) return;
          var d = y0 - e.clientY;
          while (Math.abs(d) >= 12) { self.step(d > 0 ? 1 : -1); y0 -= d > 0 ? 12 : -12; d = y0 - e.clientY; }
        });
        ['pointerup', 'pointercancel'].forEach(function (ev) { self._cap.addEventListener(ev, function () { y0 = null; }); });
      }
      this._render();
    }
    attributeChangedCallback() { if (this._cap) this._render(); }
    _render() {
      var label = this.getAttribute('label') || '';
      this._lbl.textContent = label; this._lbl.setAttribute('data-pos', this.getAttribute('label-pos') || 'bottom'); this._lbl.hidden = !label;
      this._cap.setAttribute('aria-label', label || 'knob');
      this._turn();
    }
    _turn() { var n = parseInt(this.getAttribute('detents'), 10) || 24; this._cap.style.transform = 'rotate(' + (this._pos * 360 / n) + 'deg)'; }
    step(delta) {
      this._pos += delta; this._turn();
      this.dispatchEvent(new CustomEvent('step', { bubbles: true, detail: { delta: delta } }));
    }
  }

  /* Cursor: indirect selection driven by 1, 2 or more keys. */
  function Cursor(opts) {
    opts = opts || {};
    var c = { index: opts.index || 0, count: opts.count || 1, wrap: opts.wrap !== false };
    function emit() { if (opts.onChange) opts.onChange(c.index); }
    c.set = function (i) {
      var n = c.count, v = c.wrap ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i));
      if (v !== c.index) { c.index = v; emit(); }
      return c;
    };
    c.next = function () { return c.set(c.index + 1); };
    c.prev = function () { return c.set(c.index - 1); };
    /* keys: { next, prev, first, last } — any subset; 'repeat' events on held keys also move */
    c.bind = function (keys) {
      [['next', c.next], ['prev', c.prev]].forEach(function (p) {
        var k = keys[p[0]]; if (!k) return;
        k.addEventListener('press', p[1]); k.addEventListener('repeat', p[1]);
      });
      if (keys.first) keys.first.addEventListener('press', function () { c.set(0); });
      if (keys.last) keys.last.addEventListener('press', function () { c.set(c.count - 1); });
      if (keys.knob) keys.knob.addEventListener('step', function (e) { c.set(c.index + e.detail.delta); });
      return c;
    };
    return c;
  }

  /* ---------- Deck: several panels in one window, changed by sliding like a physical part ---------- */
  /* <vfd-deck axis="x|y" width="640" height="220" index="0"> — each child is a panel of exactly width × height.
     Changing panel moves the whole strip (passing through the panels in between); it never cuts or dissolves. */
  class Deck extends HTMLElement {
    static get observedAttributes() { return ['index', 'axis', 'width', 'height']; }
    connectedCallback() {
      if (!this._track) {
        var self = this;
        this._track = document.createElement('div'); this._track.className = 'vfd-deck-track';
        while (this.firstChild) this._track.appendChild(this.firstChild);
        this.appendChild(this._track);
        /* panels parsed after the element connects are moved into the track */
        this._mo = new MutationObserver(function () {
          Array.prototype.slice.call(self.childNodes).forEach(function (n) { if (n !== self._track) self._track.appendChild(n); });
          self._apply(true);
        });
        this._mo.observe(this, { childList: true });
        this._track.addEventListener('transitionend', function (e) { if (e.target === self._track) self._settle(); });
      }
      this._layout(); this._apply(true);
    }
    attributeChangedCallback(n) { if (!this._track) return; if (n === 'index') this._apply(false); else { this._layout(); this._apply(true); } }
    get panels() { return this._track ? Array.prototype.filter.call(this._track.children, function (c) { return c.nodeType === 1; }) : []; }
    get index() { return parseInt(this.getAttribute('index'), 10) || 0; }
    _layout() {
      var w = parseFloat(this.getAttribute('width')) || 640, h = parseFloat(this.getAttribute('height')) || 240;
      this.style.setProperty('--deck-w', w + 'px'); this.style.setProperty('--deck-h', h + 'px');
      this._w = w; this._h = h;
    }
    _apply(instant) {
      var i = Math.max(0, Math.min(this.panels.length - 1, this.index)), y = this.getAttribute('axis') === 'y';
      if (instant || reducedMotion()) { this._track.style.transition = 'none'; void this._track.offsetWidth; }
      this._track.style.transform = y ? 'translateY(' + (-i * this._h) + 'px)' : 'translateX(' + (-i * this._w) + 'px)';
      var self = this;
      /* the arriving panel becomes reachable at once; the others leave the tab order when the slide ends */
      this.panels.forEach(function (p, k) { if (k === i) { p.inert = false; p.removeAttribute('aria-hidden'); } });
      if (instant || reducedMotion()) { this._settle(); requestAnimationFrame(function () { self._track.style.transition = ''; }); }
    }
    _settle() { var i = this.index; this.panels.forEach(function (p, k) { var off = k !== i; p.inert = off; if (off) p.setAttribute('aria-hidden', 'true'); }); }
    go(i) {
      var n = this.panels.length; if (!n) return this;
      i = ((i % n) + n) % n;
      if (i !== this.index) { this.setAttribute('index', i); this.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: { index: i } })); }
      return this;
    }
    next() { return this.go(this.index + 1); }
    prev() { return this.go(this.index - 1); }
  }

  /* ---------- Selector: one of N, each with its own key and LED (input selection) ---------- */
  /* Pressing a key selects it: its LED lights, the others go out. A cycling key can drive the same selection. */
  function Selector(o) {
    var keys = Array.prototype.slice.call(o.keys || []), led = o.led || 'green';
    var sel = Cursor({ count: keys.length, index: o.index || 0, wrap: true, onChange: function (i) { paint(); if (o.onChange) o.onChange(i, keys[i]); } });
    function paint() {
      keys.forEach(function (k, i) {
        var on = i === sel.index;
        k.setAttribute('led', on ? led : 'off');
        if (k._cap) k._cap.setAttribute('aria-pressed', String(on));
      });
    }
    keys.forEach(function (k, i) { k.addEventListener('press', function () { sel.set(i); }); });
    /* make sure the caps exist before painting aria state */
    requestAnimationFrame(paint); paint();
    sel.keys = keys;
    return sel;
  }

  /* ---------- Zone: display priority and timeouts ---------- */
  /* A zone shows its base content; messages borrow it for a while, by priority, then hand it back. */
  var PRIORITY = { info: 1, adjust: 2, warn: 3, critical: 4 };
  function Zone(opts) {
    opts = opts || {};
    var z = { current: null }, base = opts.base, t = null, queue = [];
    function meta(m) { return m ? { temporary: true, priority: m.priority, key: m.key } : { temporary: false }; }
    function paint() { if (opts.render) opts.render(z.current ? z.current.content : base, meta(z.current)); }
    function announce(m) {
      if (!opts.live || !m) return;
      var say = m.say != null ? m.say : (typeof m.content === 'string' ? m.content : '');
      if (!say) return;
      opts.live.textContent = ''; setTimeout(function () { opts.live.textContent = say; }, 30);
    }
    function start(m, quiet) {
      clearTimeout(t); t = null; z.current = m; paint();
      if (isFinite(m.ms)) t = setTimeout(expire, m.ms);
      if (!quiet) announce(m);
      if (opts.onChange) opts.onChange(m.content, meta(m));
    }
    function expire() {
      t = null; z.current = null;
      queue.sort(function (a, b) { return b.p - a.p; });
      var next = queue.shift();
      if (next) start(next); else { paint(); if (opts.onChange) opts.onChange(base, meta(null)); }
    }
    z.base = function (content) { base = content; if (!z.current) paint(); return z; };
    z.show = function (content, o) {
      o = o || {};
      var pr = o.priority || 'info', p = PRIORITY[pr] || 1, key = o.key || null;
      var ms = o.ms != null ? o.ms : (p >= 3 ? Infinity : cssMs(document.documentElement, '--timing-overlay', 3000));
      var m = { content: content, priority: pr, p: p, key: key, ms: ms, say: o.say };
      var c = z.current;
      if (c && key && c.key === key) { start(m, c.content === content); return z; }   /* same message: refresh, restart the timer */
      if (!c || p >= c.p) {
        if (c && !isFinite(c.ms)) queue.push(c);                                    /* a persistent message comes back later */
        start(m);
      } else if (!isFinite(ms) || p === 1) {
        queue = queue.filter(function (q) { return !(key && q.key === key); }); queue.push(m);   /* waits its turn */
      }                                                                             /* a lower, timed adjustment is dropped */
      return z;
    };
    /* clear(): the current message; clear(key) or clear('warn'): by key or priority, current or queued */
    z.clear = function (k) {
      if (k) queue = queue.filter(function (q) { return q.key !== k && q.priority !== k; });
      if (z.current && (!k || z.current.key === k || z.current.priority === k)) { clearTimeout(t); expire(); }
      return z;
    };
    z.paint = paint;
    paint();
    return z;
  }

  /* ---------- ClockSet: set a clock with three keys (SET, +, −) ---------- */
  /* hold SET: start · SET: hours ↔ minutes · +/−: value (minutes reset seconds) · hold SET: finish, two quick blinks */
  function ClockSet(o) {
    var h = o.h != null ? o.h : 12, m = o.m != null ? o.m : 0, s = o.s != null ? o.s : 0;
    var field = null, blinkOn = true, blank = false, blinkT = null, tick = null, flashT = null;
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function draw() {
      if (blank) { o.clock.value = '  |  '; if (o.seconds) o.seconds.value = '  '; return; }
      var hh = field === 'h' && !blinkOn ? '  ' : (h < 10 ? ' ' : '') + h;
      var mm = field === 'm' && !blinkOn ? '  ' : pad(m);
      o.clock.value = hh + (field || s % 2 === 0 ? ':' : '|') + mm;
      if (o.seconds) o.seconds.value = pad(s);
    }
    function blink(on) {
      clearInterval(blinkT); blinkT = null; blinkOn = true;
      if (on) blinkT = setInterval(function () { blinkOn = !blinkOn; draw(); }, cssMs(document.documentElement, '--timing-blink', 500));
    }
    function run(on) {
      clearInterval(tick); tick = null;
      if (on) tick = setInterval(function () {
        s++; if (s > 59) { s = 0; m++; } if (m > 59) { m = 0; h = (h + 1) % 24; } draw();
      }, 1000);
    }
    function bump(d) {
      if (field === 'h') h = (h + d + 24) % 24;
      else if (field === 'm') { m = (m + d + 60) % 60; s = 0; }
      blink(true); draw();                                  /* a change shows the value at once, then blinking resumes */
      if (o.onChange) o.onChange({ h: h, m: m, s: s });
    }
    var mc = Machine({
      initial: 'RUN',
      states: {
        RUN: { enter: function () { field = null; blink(false); run(true); if (o.ann) o.ann.on = false; draw(); }, on: { HOLD_SET: 'SET_H' } },
        SET_H: { enter: function () { run(false); field = 'h'; blink(true); if (o.ann) o.ann.on = true; draw(); }, on: { SET: 'SET_M', HOLD_SET: 'DONE' } },
        SET_M: { enter: function () { field = 'm'; blink(true); draw(); }, on: { SET: 'SET_H', HOLD_SET: 'DONE' } },
        DONE: {
          enter: function () {
            field = null; blink(false); if (o.ann) o.ann.on = false;
            var n = 0, ms = cssMs(document.documentElement, '--timing-confirm', 120);
            clearInterval(flashT);
            flashT = setInterval(function () {                /* two quick blinks: off, on, off, on */
              blank = n % 2 === 0; draw(); n++;
              if (n >= 4) { clearInterval(flashT); blank = false; mc.go('RUN'); if (o.onCommit) o.onCommit({ h: h, m: m, s: s }); }
            }, ms);
          }
        }
      }
    });
    /* every action shows on the display (field blinks, value changes, two blinks at the end): no acknowledge LED needed */
    o.set.addEventListener('press', function () { mc.send('SET'); });
    o.set.addEventListener('hold', function () { mc.send('HOLD_SET'); });
    [[o.plus, 1], [o.minus, -1]].forEach(function (p) {
      if (!p[0]) return;
      var f = function () { if (field) bump(p[1]); };
      p[0].addEventListener('press', f); p[0].addEventListener('repeat', f);
    });
    mc.start();
    mc.time = function () { return { h: h, m: m, s: s }; };
    return mc;
  }

  /* ---------- spectrum ---------- */
  class Spectrum extends HTMLElement {
    static get observedAttributes() { return ['bands', 'rows', 'values', 'live']; }
    connectedCallback() { this.setAttribute('role', 'img'); this.setAttribute('aria-label', 'spectrum'); this.update(); }
    disconnectedCallback() { this._stop(); }
    attributeChangedCallback() { if (this.isConnected) this.update(); }
    update() {
      var b = parseInt(this.getAttribute('bands'), 10) || 16, r = parseInt(this.getAttribute('rows'), 10) || 8;
      if (b + 'x' + r !== this._key) {
        this._key = b + 'x' + r; this._b = b; this._r = r;
        var id = 'vfdglow' + (++uid), out = [];
        for (var x = 0; x < b; x++) for (var y = 0; y < r; y++) {
          var level = r - y, z = level === r ? ' clip' : (level >= r - 1 ? ' hot' : '');
          out.push('<rect class="s' + z + '" data-b="' + x + '" data-l="' + level + '" x="' + (x * 10 + 1) + '" y="' + (y * 6 + 1) + '" width="8" height="4"/>');
        }
        this.innerHTML = '<svg class="vfd-svg" xmlns="' + NS + '" viewBox="0 0 ' + (b * 10) + ' ' + (r * 6) + '" aria-hidden="true">' + glowDef(id) + '<g filter="url(#' + id + ')">' + out.join('') + '</g></svg>';
        this._v = new Array(b).fill(0); this._pk = new Array(b).fill(0); this._pt = new Array(b).fill(0);
      }
      var vals = (this.getAttribute('values') || '').split(',').map(parseFloat).filter(function (n) { return !isNaN(n); });
      if (vals.length) { for (var i = 0; i < this._b; i++) this._v[i] = vals[i % vals.length]; this._paint(); }
      if (this.hasAttribute('live')) this._start(); else this._stop();
    }
    setLevels(arr) { for (var i = 0; i < this._b; i++) this._v[i] = arr[i] || 0; this._paint(); }
    _paint() {
      var r = this._r, self = this;
      var lvl = this._v.map(function (v) { return Math.round(clamp01(v) * r); });
      lvl.forEach(function (l, i) {
        if (l >= self._pk[i]) { self._pk[i] = l; self._pt[i] = 8; }
        else if (self._pt[i]-- <= 0) { self._pk[i] = Math.max(l, self._pk[i] - 1); self._pt[i] = 2; }
      });
      var rects = this.querySelectorAll('.s');
      for (var k = 0; k < rects.length; k++) {
        var n = rects[k], bi = +n.getAttribute('data-b'), L = +n.getAttribute('data-l');
        n.classList.toggle('on', L <= lvl[bi] || (L === this._pk[bi] && L > 0));
      }
    }
    _start() {
      if (this._t) return;
      var self = this, phase = Math.random() * 10;
      var tick = function () {
        phase += 0.35;
        for (var i = 0; i < self._b; i++) {
          var base = 0.75 - (i / self._b) * 0.45, wob = Math.sin(phase + i * 0.7) * 0.18 + Math.sin(phase * 2.3 + i * 1.9) * 0.1;
          var target = clamp01(Math.max(0.05, base + wob + (Math.random() - 0.5) * 0.25));
          self._v[i] = self._v[i] * 0.35 + target * 0.65;
        }
        self._paint();
      };
      tick(); this._t = setInterval(tick, reducedMotion() ? 600 : cssMs(this, '--timing-step', 80));
    }
    _stop() { if (this._t) { clearInterval(this._t); this._t = null; } }
  }

  /* ---------- state matrix: X/Y table, one lit cell per row (or one point) ---------- */
  class StateMatrix extends HTMLElement {
    static get observedAttributes() { return ['cols', 'rows', 'state', 'point', 'inks']; }
    connectedCallback() { this.setAttribute('role', 'table'); this.update(); }
    attributeChangedCallback() { if (this.isConnected) this.update(); }
    update() {
      var cols = list(this.getAttribute('cols')), rows = list(this.getAttribute('rows')), inks = (this.getAttribute('inks') || '').split(',');
      if (!rows.length) rows = [''];
      var key = cols.join(',') + '|' + rows.join(',') + '|' + inks.join(',');
      if (key !== this._key) {
        this._key = key; this._cols = cols; this._rows = rows;
        var html = ['<span class="vfd-mx-corner"></span>'];
        cols.forEach(function (c) { html.push('<span class="vfd-mx-col">' + esc(c) + '</span>'); });
        rows.forEach(function (r, ri) {
          html.push('<span class="vfd-mx-row">' + esc(r) + '</span>');
          cols.forEach(function (c, ci) {
            var ink = (inks[ci] || '').trim();
            html.push('<span class="vfd-cell" data-r="' + ri + '" data-c="' + ci + '"' + (ink ? ' ink="' + esc(ink) + '"' : '') + '></span>');
          });
        });
        this.innerHTML = html.join('');
        this.style.setProperty('--nc', cols.length);
        this.toggleAttribute('data-nolabels', rows.length === 1 && !rows[0]);
      }
      var self = this, idx = function (arr, v) { var i = arr.indexOf(v); if (i < 0) i = parseInt(v, 10); return isNaN(i) ? -1 : i; };
      var lit = {};
      var point = list(this.getAttribute('point'));
      if (point.length === 2) lit[idx(self._rows, point[1]) + ':' + idx(self._cols, point[0])] = true;
      else list(this.getAttribute('state')).forEach(function (s, ri) { lit[ri + ':' + idx(self._cols, s)] = true; });
      var cells = this.querySelectorAll('.vfd-cell');
      for (var i = 0; i < cells.length; i++) cells[i].classList.toggle('on', !!lit[cells[i].getAttribute('data-r') + ':' + cells[i].getAttribute('data-c')]);
    }
    /* set(rowIndexOrName, stateName) */
    set(row, state) {
      var ri = typeof row === 'number' ? row : this._rows.indexOf(row), st = list(this.getAttribute('state'));
      while (st.length < this._rows.length) st.push('');
      st[ri] = state; this.setAttribute('state', st.join(','));
    }
  }

  /* ---------- machine: a small finite-state machine ---------- */
  /* def = { initial, states: { NAME: { enter(prev, data), after: [msOrToken, 'NEXT'], on: { EVENT: 'NEXT' } } }, on: { EVENT: 'NEXT' }, onChange(state, prev) } */
  function Machine(def) {
    var m = { state: null, def: def, _t: null, _subs: [] };
    function ms(v) { return typeof v === 'string' ? cssMs(document.documentElement, v, 0) : v; }
    m.go = function (next, data) {
      var prev = m.state; clearTimeout(m._t); m.state = next;
      var s = def.states[next] || {};
      if (s.enter) s.enter.call(m, prev, data);
      if (m.state !== next) return m;
      if (def.onChange) def.onChange.call(m, next, prev);
      m._subs.forEach(function (f) { f(next, prev); });
      if (s.after) m._t = setTimeout(function () { if (m.state === next) m.go(s.after[1]); }, ms(s.after[0]));
      return m;
    };
    m.send = function (ev, data) {
      var s = def.states[m.state] || {}, next = s.on && s.on[ev];
      if (next == null && def.on) next = def.on[ev];
      if (next != null) m.go(next, data);
      return m;
    };
    m.can = function (ev) { var s = def.states[m.state] || {}; return !!((s.on && s.on[ev]) || (def.on && def.on[ev])); };
    m.subscribe = function (f) { m._subs.push(f); return function () { m._subs = m._subs.filter(function (g) { return g !== f; }); }; };
    m.start = function () { return m.go(def.initial); };
    m.stop = function () { clearTimeout(m._t); return m; };
    return m;
  }

  /* ---------- panel ---------- */
  class Panel extends HTMLElement {
    static get observedAttributes() { return ['layout', 'cols', 'rows', 'power', 'width']; }
    connectedCallback() {
      if (!this.hasAttribute('power')) this.setAttribute('power', 'on');
      var self = this;
      if (!this._mo) { this._mo = new MutationObserver(function () { self.place(); }); this._mo.observe(this, { childList: true }); }
      this.place(); this._size();
    }
    disconnectedCallback() { if (this._mo) { this._mo.disconnect(); this._mo = null; } }
    /* width="760": the panel is designed for one screen at one size. It never adapts to its container. */
    _size() { var w = parseFloat(this.getAttribute('width')); this.style.width = w ? w + 'px' : ''; }
    attributeChangedCallback(name) {
      if (!this.isConnected) return;
      if (name === 'power') { this.querySelectorAll('vfd-dots, vfd-phosphor').forEach(function (e) { if (e._power) e._power(); }); return; }
      if (name === 'width') { this._size(); return; }
      this.place();
    }
    place() {
      if (this.getAttribute('layout') !== 'grid') return;
      this.style.setProperty('--cols', this.getAttribute('cols') || 24);
      this.style.setProperty('--rows', this.getAttribute('rows') || 6);
      Array.prototype.forEach.call(this.children, function (ch) {
        var at = (ch.getAttribute('data-at') || '').trim().split(/\s+/).map(Number);
        if (at.length >= 2 && !isNaN(at[0]) && !isNaN(at[1])) ch.style.gridArea = at[1] + ' / ' + at[0] + ' / span ' + (at[3] || 1) + ' / span ' + (at[2] || 1);
      });
    }
  }

  /* ---------- power: boot state machine ---------- */
  function gaugesIn(root) { return Array.prototype.filter.call(root.querySelectorAll('vfd-meter, vfd-bar, vfd-arc'), function (g) { return typeof g.settle === 'function'; }); }
  function settleAll(root) { return Promise.all(gaugesIn(root).map(function (g) { return g.settle(); })); }
  function boot(panel, finalState) {
    if (panel._vfdBoot) panel._vfdBoot.stop();
    if (reducedMotion()) { panel.setAttribute('power', finalState); return Promise.resolve(); }
    return new Promise(function (resolve) {
      var m = panel._vfdBoot = Machine({
        initial: 'LAMP',
        states: {
          LAMP: { enter: function () { panel.setAttribute('power', 'lamp'); }, after: ['--timing-lamp', 'SETTLE'] },
          SETTLE: {
            enter: function () {
              var p = settleAll(panel); panel.setAttribute('power', finalState);
              p.then(function () { if (m.state === 'SETTLE') m.go('READY'); });
            }
          },
          READY: { enter: function () { resolve(); } }
        },
        onChange: function (s) { panel.setAttribute('data-boot', s); }
      });
      m.start();
    });
  }
  function powerOn(panel) { return boot(panel, 'on'); }
  function powerOff(panel) { if (panel._vfdBoot) panel._vfdBoot.stop(); panel.setAttribute('power', 'off'); panel.setAttribute('data-boot', 'OFF'); return Promise.resolve(); }
  function lampTest(panel) { return boot(panel, panel.getAttribute('power') === 'off' ? 'off' : 'on'); }

  /* ---------- Field: a CRT window behind the VFD glass, for typing text in any script ---------- */
  /* <vfd-field rows="1" scan="static|interlace" ink="p1|p3">. The typing is a native <input>/<textarea>, so IME,
     right-to-left text, joined scripts, spellcheck and screen readers all work; the tube is only how it looks. */
  var FIELD_PASS = ['value', 'placeholder', 'name', 'maxlength', 'minlength', 'required', 'readonly', 'disabled', 'autocomplete', 'inputmode', 'spellcheck', 'dir', 'pattern', 'enterkeyhint'];
  var scanFields = [], scanRaf = null, scanHalf = 16.667, scanMql = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  function scanTick(now) {
    if (!scanFields.length || (scanMql && scanMql.matches)) { scanRaf = null; return; }
    /* by the clock, not by frames: 60 flips a second on a 60Hz and on a 120Hz screen alike */
    var shift = Math.floor(now / scanHalf) % 2;
    scanFields.forEach(function (f) { if (f._shift !== shift) { f._shift = shift; f.style.setProperty('--vfd-scan-shift', shift + 'px'); } });
    scanRaf = requestAnimationFrame(scanTick);
  }
  function scanStart() {
    if (scanRaf || !scanFields.length || (scanMql && scanMql.matches)) return;
    scanHalf = cssMs(document.documentElement, '--timing-scan', 16.667) || 16.667;
    scanRaf = requestAnimationFrame(scanTick);
  }
  if (scanMql && scanMql.addEventListener) scanMql.addEventListener('change', scanStart);
  class Field extends HTMLElement {
    static get observedAttributes() { return FIELD_PASS.concat(['rows', 'scan', 'label', 'width']); }
    connectedCallback() {
      if (!this._in) this._build();
      this._scan();
    }
    disconnectedCallback() { this._unscan(); }
    attributeChangedCallback(n, o, v) {
      if (!this._in) return;
      if (n === 'rows') { var val = this._in.value; this._build(); this._in.value = val; return; }
      if (n === 'scan') { this._scan(); return; }
      if (n === 'value') { this._in.value = v || ''; return; }
      if (n === 'label') { if (v) this._in.setAttribute('aria-label', v); else this._in.removeAttribute('aria-label'); return; }
      if (n === 'width') { this.style.width = v ? parseFloat(v) + 'px' : ''; return; }
      this._pass(n, v);
    }
    _pass(n, v) {
      if (n === 'dir') v = v || 'auto';
      if (n === 'spellcheck') v = v === null ? 'false' : v;
      if (v === null) this._in.removeAttribute(n); else this._in.setAttribute(n, v);
    }
    _build() {
      var rows = Math.max(1, parseInt(this.getAttribute('rows'), 10) || 1), self = this;
      if (this._in) this._in.remove();
      var el = document.createElement(rows > 1 ? 'textarea' : 'input');
      el.className = 'vfd-field-input';
      if (rows > 1) el.rows = rows; else el.type = 'text';
      /* the window never grows with its content: its height is fixed by rows */
      el.style.height = 'calc(var(--field-lh) * ' + rows + ' + var(--field-pad-y) * 2)';
      this._in = el;
      FIELD_PASS.forEach(function (n) { if (n !== 'value') self._pass(n, self.getAttribute(n)); });
      if (this.hasAttribute('value')) el.value = this.getAttribute('value');
      if (this.hasAttribute('label')) el.setAttribute('aria-label', this.getAttribute('label'));
      if (this.hasAttribute('width')) this.style.width = parseFloat(this.getAttribute('width')) + 'px';
      if (!this._scanEl) {
        this._scanEl = document.createElement('div'); this._scanEl.className = 'vfd-field-scan'; this._scanEl.setAttribute('aria-hidden', 'true');
        this._vig = document.createElement('div'); this._vig.className = 'vfd-field-vignette'; this._vig.setAttribute('aria-hidden', 'true');
        this.appendChild(this._scanEl); this.appendChild(this._vig);
      }
      this.insertBefore(el, this._scanEl);
      /* the caret stays lit while keys go in, and starts blinking again 600ms after the last one */
      var hold = function () {
        self.setAttribute('data-typing', '');
        clearTimeout(self._ht); self._ht = setTimeout(function () { self.removeAttribute('data-typing'); }, 600);
      };
      ['keydown', 'input', 'compositionupdate', 'pointerdown'].forEach(function (ev) { el.addEventListener(ev, hold); });
    }
    _scan() {
      var on = this.isConnected && this.getAttribute('scan') === 'interlace', i = scanFields.indexOf(this);
      if (on && i < 0) { scanFields.push(this); scanStart(); }
      if (!on) this._unscan();
    }
    _unscan() { var i = scanFields.indexOf(this); if (i >= 0) scanFields.splice(i, 1); this.style.removeProperty('--vfd-scan-shift'); this._shift = null; }
    get input() { return this._in; }
    get value() { return this._in ? this._in.value : (this.getAttribute('value') || ''); }
    set value(v) { if (this._in) this._in.value = v; else this.setAttribute('value', v); }
    focus(o) { if (this._in) this._in.focus(o); }
    select() { if (this._in) this._in.select(); }
  }

  define('vfd-seg7', Seg7);
  define('vfd-seg14', Seg14);
  define('vfd-ann', Annunciator);
  define('vfd-lamp', Lamp);
  define('vfd-glyph', Glyph);
  define('vfd-wedge', Wedge);
  define('vfd-dots', DotMatrix);
  define('vfd-phosphor', PhosphorScreen);
  define('vfd-meter', LevelMeter);
  define('vfd-bar', BarGauge);
  define('vfd-arc', ArcGauge);
  define('vfd-spectrum', Spectrum);
  define('vfd-matrix', StateMatrix);
  define('vfd-panel', Panel);
  define('vfd-deck', Deck);
  define('vfd-key', Key);
  define('vfd-knob', Knob);
  define('vfd-field', Field);

  window.VFD = {
    Panel: Panel, Seg7: Seg7, Seg14: Seg14, Annunciator: Annunciator, Lamp: Lamp, Glyph: Glyph, Wedge: Wedge, DotMatrix: DotMatrix, PhosphorScreen: PhosphorScreen,
    LevelMeter: LevelMeter, BarGauge: BarGauge, ArcGauge: ArcGauge, Spectrum: Spectrum, StateMatrix: StateMatrix,
    Machine: Machine, Key: Key, Knob: Knob, Cursor: Cursor, Zone: Zone, ClockSet: ClockSet, Selector: Selector, Deck: Deck, Field: Field,
    Power: { on: powerOn, off: powerOff, lampTest: lampTest, settle: settleAll },
    icons: Object.keys(ICONS),
    glyphs: GLYPHS,
    font5x7: glyph57,
    maps: { seg7: M7, seg14: M14 }
  };
})();
