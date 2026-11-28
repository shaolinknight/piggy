// Measures the contrast of every visible piece of text on the page against the solid colour behind it (the first
// ancestor with an opaque background, blending translucent ones on the way), per WCAG 2. Text on a picture or a
// gradient is measured against its fallback colour, so it's a floor check, not a substitute for looking.
// Returns the elements under the bar: [{ text, ratio, size, fg, bg }].
module.exports = function audit(page, root, min) {
  return page.evaluate(function (a) {
    function parse(c) {
      var m = /rgba?\(([^)]+)\)/.exec(c);
      if (m) { var p = m[1].split(/[ ,\/]+/).filter(Boolean).map(parseFloat); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
      m = /color\(srgb ([^)]+)\)/.exec(c);
      if (m) { var q = m[1].split(/[ \/]+/).filter(Boolean).map(parseFloat); return [q[0] * 255, q[1] * 255, q[2] * 255, q.length > 3 ? q[3] : 1]; }
      return [0, 0, 0, 0];
    }
    function over(top, under) { var al = top[3]; return [top[0] * al + under[0] * (1 - al), top[1] * al + under[1] * (1 - al), top[2] * al + under[2] * (1 - al), 1]; }
    function lum(c) { return c.slice(0, 3).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (s, v, i) { return s + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
    function bgOf(el) {
      var stack = [];
      for (var e = el; e; e = e.parentElement) {
        var c = parse(getComputedStyle(e).backgroundColor);
        if (c[3] > 0) { stack.push(c); if (c[3] >= 1) break; }
      }
      var base = [255, 255, 255, 1];
      if (!stack.length || stack[stack.length - 1][3] < 1) base = parse(getComputedStyle(document.body).backgroundColor);
      for (var i = stack.length - 1; i >= 0; i--) base = over(stack[i], base);
      return base;
    }
    var out = [], root = document.querySelector(a.root);
    if (!root) return out;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    var seen = new Set();
    while (walker.nextNode()) {
      var n = walker.currentNode, el = n.parentElement;
      if (!n.textContent.trim() || seen.has(el)) continue;
      seen.add(el);
      var r = el.getBoundingClientRect(); if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) continue;
      var cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || el.closest('[aria-hidden="true"],.sr,[hidden]')) continue;
      var op = 1; for (var e2 = el; e2; e2 = e2.parentElement) op *= +getComputedStyle(e2).opacity;
      if (op < 0.1) continue;
      var bg = bgOf(el), fg = parse(cs.color); fg[3] *= op; fg = over(fg, bg);
      var l1 = lum(fg), l2 = lum(bg), ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      var size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700, large = size >= 24 || (bold && size >= 18.66);
      var need = el.closest('button:disabled,[disabled]') ? 0 : large ? 3 : a.min;
      if (ratio < need - 0.005) out.push({ text: n.textContent.trim().slice(0, 30), ratio: Math.round(ratio * 100) / 100, size: size, cls: (el.className && el.className.baseVal === undefined ? el.className : '') + ' < ' + (el.parentElement.className || el.parentElement.tagName) });
    }
    return out;
  }, { root: root || 'body', min: min || 4.5 });
};
