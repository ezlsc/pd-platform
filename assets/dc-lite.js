/*
 * dc-lite.js — 腹膜透析作業平台 網頁原型的輕量執行環境（無外部相依）
 *
 * 每個頁面把畫面樣板放在 <template id="dc-tpl">，邏輯寫在 class Component extends DCLogic。
 * 樣板語法：
 *   {{ a.b }}                        取值（只做點號查找，不做運算）
 *   data-dc-for="{{list}}" data-dc-as="x"   重複產生元素（迴圈內可用 {{x}}、{{$index}}）
 *   data-dc-if="{{cond}}"             條件顯示
 *   <dc-for list="" as="">、<dc-if value="">  多個子元素時的包裝標籤
 *   onclick / onchange / oninput="{{fn}}"     事件
 * 呼叫 this.setState(...) 後整頁依 renderVals() 重新產生。
 */
(function () {
  'use strict';
  var HOLE = /\{\{\s*([^}]*?)\s*\}\}/g;
  var WHOLE = /^\s*\{\{\s*([^}]*?)\s*\}\}\s*$/;
  var BOOL_PROPS = { checked: 'checked', selected: 'selected', disabled: 'disabled', readonly: 'readOnly' };

  function lookup(expr, scope) {
    expr = expr.trim();
    if (expr === 'true') return true;
    if (expr === 'false') return false;
    if (expr === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(expr)) return Number(expr);
    if (/^'.*'$|^".*"$/.test(expr)) return expr.slice(1, -1);
    var parts = expr.split('.'), v = scope;
    for (var i = 0; i < parts.length; i++) {
      if (v === null || v === undefined) return undefined;
      v = v[parts[i]];
    }
    return v;
  }
  function str(v) { return v === null || v === undefined ? '' : String(v); }
  function interp(text, scope) { return text.replace(HOLE, function (_, e) { return str(lookup(e, scope)); }); }
  function evalAttr(text, scope) {
    var m = WHOLE.exec(text);
    return m ? lookup(m[1], scope) : interp(text, scope);
  }
  function child(scope, extra) { var s = Object.create(scope); for (var k in extra) s[k] = extra[k]; return s; }

  function renderChildren(node, scope, parent) {
    var kids = node.childNodes;
    for (var i = 0; i < kids.length; i++) renderNode(kids[i], scope, parent);
  }

  function renderNode(node, scope, parent) {
    if (node.nodeType === 3) {
      var t = node.nodeValue;
      parent.appendChild(document.createTextNode(t.indexOf('{{') >= 0 ? interp(t, scope) : t));
      return;
    }
    if (node.nodeType !== 1) return;
    if (node.hasAttribute('data-dc-for')) {
      var list = evalAttr(node.getAttribute('data-dc-for'), scope) || [];
      var as = node.getAttribute('data-dc-as') || 'item';
      for (var i = 0; i < list.length; i++) {
        var extra = { $index: i }; extra[as] = list[i];
        renderElement(node, child(scope, extra), parent);
      }
      return;
    }
    renderElement(node, scope, parent);
  }

  function renderElement(node, scope, parent) {
    if (node.hasAttribute('data-dc-if') && !evalAttr(node.getAttribute('data-dc-if'), scope)) return;
    var tag = node.localName;
    if (tag === 'helmet') return;
    if (tag === 'dc-for' || tag === 'sc-for') {
      var list = evalAttr(node.getAttribute('list') || '', scope) || [];
      var as = node.getAttribute('as') || 'item';
      for (var i = 0; i < list.length; i++) {
        var extra = { $index: i }; extra[as] = list[i];
        renderChildren(node, child(scope, extra), parent);
      }
      return;
    }
    if (tag === 'dc-if' || tag === 'sc-if') {
      if (evalAttr(node.getAttribute('value') || '', scope)) renderChildren(node, scope, parent);
      return;
    }
    var el = node.cloneNode(false);
    var pendingValue, hasValue = false;
    var attrs = Array.prototype.slice.call(node.attributes);
    for (var a = 0; a < attrs.length; a++) {
      var name = attrs[a].name, raw = attrs[a].value;
      if (name.indexOf('data-dc-') === 0 || name.indexOf('hint-') === 0) { el.removeAttribute(name); continue; }
      if (raw.indexOf('{{') < 0) continue;
      var v = evalAttr(raw, scope);
      if (name.length > 2 && name.indexOf('on') === 0) {
        el.removeAttribute(name);
        if (typeof v === 'function') {
          var ev = name.slice(2);
          el.addEventListener(ev, (function (fn) { return function (e) { fn(e); }; })(v));
        }
        continue;
      }
      if (BOOL_PROPS[name]) {
        var on = v === true || v === 'true' || (typeof v !== 'boolean' && v !== 'false' && !!v);
        if (on) el.setAttribute(name, ''); else el.removeAttribute(name);
        el[BOOL_PROPS[name]] = on;
        continue;
      }
      if (name === 'value' && (tag === 'input' || tag === 'textarea' || tag === 'select')) {
        pendingValue = str(v); hasValue = true;
        el.setAttribute('value', pendingValue);
        continue;
      }
      el.setAttribute(name, str(v));
    }
    renderChildren(node, scope, el);
    if (hasValue) el.value = pendingValue;
    if (tag === 'textarea') el.value = el.textContent;
    parent.appendChild(el);
  }

  // ---- 保留焦點與捲動位置 ----
  function pathOf(el, root) {
    var p = [];
    while (el && el !== root) { var i = 0, s = el; while ((s = s.previousSibling)) i++; p.unshift(i); el = el.parentNode; }
    return el === root ? p : null;
  }
  function byPath(root, p) {
    var el = root;
    for (var i = 0; i < p.length && el; i++) el = el.childNodes[p[i]];
    return el;
  }

  var inst = null, root = null, tpl = null, queued = false;
  function draw() {
    queued = false;
    var active = document.activeElement, fp = null, sel = null;
    if (active && root.contains(active)) {
      fp = pathOf(active, root);
      try { sel = [active.selectionStart, active.selectionEnd]; } catch (e) { sel = null; }
    }
    var scrolls = [];
    if (root.firstChild) {
      var all = root.querySelectorAll('*');
      for (var i = 0; i < all.length; i++) if (all[i].scrollTop || all[i].scrollLeft) scrolls.push([pathOf(all[i], root), all[i].scrollTop, all[i].scrollLeft]);
    }
    var vals = inst.renderVals() || {};
    var frag = document.createDocumentFragment();
    renderChildren(tpl, vals, frag);
    while (root.firstChild) root.removeChild(root.firstChild);
    root.appendChild(frag);
    for (var j = 0; j < scrolls.length; j++) {
      var s = byPath(root, scrolls[j][0]);
      if (s && s.nodeType === 1) { s.scrollTop = scrolls[j][1]; s.scrollLeft = scrolls[j][2]; }
    }
    if (fp) {
      var f = byPath(root, fp);
      if (f && f.focus) {
        f.focus({ preventScroll: true });
        if (sel && sel[0] !== null && sel[0] !== undefined) { try { f.setSelectionRange(sel[0], sel[1]); } catch (e) { /* 不支援游標位置的欄位 */ } }
      }
    }
  }
  function schedule() {
    if (queued) return;
    queued = true;
    Promise.resolve().then(draw);
  }

  function DCLogic(props) { this.props = props || {}; this.state = {}; }
  DCLogic.prototype.setState = function (patch) {
    if (typeof patch === 'function') patch = patch(this.state, this.props);
    this.state = Object.assign({}, this.state, patch || {});
    schedule();
  };
  DCLogic.prototype.forceUpdate = function () { schedule(); };
  window.DCLogic = DCLogic;

  window.DC = {
    mount: function (Comp, props) {
      root = document.getElementById('dc-root');
      tpl = document.getElementById('dc-tpl').content;
      inst = new Comp(props || {});
      draw();
      if (typeof inst.componentDidMount === 'function') inst.componentDidMount();
    }
  };
})();
