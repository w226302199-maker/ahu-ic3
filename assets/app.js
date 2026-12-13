/* ==========================================================
 *  班级资料库 —— 页面逻辑
 * ========================================================== */
(function () {
  "use strict";

  var cfg = window.SITE_CONFIG || {};
  var ALL = "全部";

  var state = {
    items: [],
    q: "",
    category: ALL,
    group: ALL,
    sort: "date-desc",
    view: "grid",
    expanded: new Set(), // 树状视图中手动展开过的文件夹路径
  };
  var expandedRestored = false; // 本地是否已存过展开状态，决定首次默认展开到哪一层

  var el = {
    title: document.getElementById("site-title"),
    subtitle: document.getElementById("site-subtitle"),
    search: document.getElementById("search"),
    clearSearch: document.getElementById("clear-search"),
    categoryFilters: document.getElementById("category-filters"),
    typeFilters: document.getElementById("type-filters"),
    stats: document.getElementById("stats"),
    grid: document.getElementById("file-grid"),
    tree: document.getElementById("file-tree"),
    treeToolbar: document.getElementById("tree-toolbar"),
    expandAll: document.getElementById("expand-all"),
    collapseAll: document.getElementById("collapse-all"),
    viewBtns: document.querySelectorAll(".view-btn"),
    main: document.getElementById("file-list"),
    empty: document.getElementById("empty-state"),
    error: document.getElementById("error-state"),
    noMatch: document.getElementById("nomatch-state"),
    themeBtn: document.getElementById("theme-btn"),
    repoLink: document.getElementById("repo-link"),
    generated: document.getElementById("generated-at"),
  };

  /* ---------------- 工具函数 ---------------- */

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function encodePath(p) {
    return p.split("/").map(encodeURIComponent).join("/");
  }

  function formatSize(bytes) {
    if (!bytes && bytes !== 0) return "";
    if (bytes < 1024) return bytes + " B";
    var kb = bytes / 1024;
    if (kb < 1024) return kb.toFixed(kb < 10 ? 1 : 0) + " KB";
    var mb = kb / 1024;
    if (mb < 1024) return mb.toFixed(mb < 10 ? 1 : 0) + " MB";
    return (mb / 1024).toFixed(2) + " GB";
  }

  function formatDate(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    var p = function (n) {
      return String(n).padStart(2, "0");
    };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }

  var GROUP_MAP = {
    pdf: "PDF",
    doc: "文档", docx: "文档", wps: "文档", md: "文档", txt: "文档", rtf: "文档",
    ppt: "幻灯片", pptx: "幻灯片", key: "幻灯片",
    xls: "表格", xlsx: "表格", csv: "表格",
    png: "图片", jpg: "图片", jpeg: "图片", gif: "图片", webp: "图片", svg: "图片", bmp: "图片",
    zip: "压缩包", rar: "压缩包", "7z": "压缩包", tar: "压缩包", gz: "压缩包",
    js: "代码", ts: "代码", py: "代码", java: "代码", c: "代码", cpp: "代码", h: "代码",
    html: "代码", css: "代码", json: "代码", ipynb: "代码", sql: "代码", sh: "代码",
  };

  function groupOf(ext) {
    return GROUP_MAP[String(ext || "").toLowerCase()] || "其他";
  }

  function tokens(q) {
    return q
      .toLowerCase()
      .split(/\s+/)
      .filter(function (t) {
        return t.length > 0;
      });
  }

  function matches(item, toks) {
    if (toks.length === 0) return true;
    var hay = (item.name + " " + item.path + " " + (item.subject || "") + " " + (item.category || "")).toLowerCase();
    return toks.every(function (t) {
      return hay.indexOf(t) !== -1;
    });
  }

  function highlight(text, toks) {
    var safe = escapeHtml(text);
    if (toks.length === 0) return safe;
    var escaped = toks
      .slice()
      .sort(function (a, b) {
        return b.length - a.length;
      })
      .map(function (t) {
        return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      })
      .filter(function (t) {
        return t.length > 0;
      });
    if (escaped.length === 0) return safe;
    try {
      return safe.replace(new RegExp("(" + escaped.join("|") + ")", "gi"), "<mark>$1</mark>");
    } catch (e) {
      return safe;
    }
  }

  /* ---------------- 树状结构 ---------------- */

  function cleanSegName(seg) {
    return seg.replace(/^\d+\s*[-_.、\s]*/, "").trim() || seg;
  }

  function buildTree(list) {
    var root = { name: "", path: "", children: new Map(), files: [] };
    list.forEach(function (item) {
      var parts = item.path.split("/");
      var fileName = parts.pop();
      var node = root;
      var acc = "";
      parts.forEach(function (seg) {
        acc = acc ? acc + "/" + seg : seg;
        if (!node.children.has(seg)) {
          node.children.set(seg, {
            name: cleanSegName(seg),
            path: acc,
            children: new Map(),
            files: [],
          });
        }
        node = node.children.get(seg);
      });
      node.files.push(item);
    });
    return root;
  }

  function countAll(node) {
    var c = node.files.length;
    node.children.forEach(function (child) {
      c += countAll(child);
    });
    return c;
  }

  function sortChildKeys(node, depth) {
    var keys = Array.from(node.children.keys());
    var order = depth === 0 && Array.isArray(cfg.categoryOrder) ? cfg.categoryOrder : null;
    keys.sort(function (a, b) {
      var na = node.children.get(a).name;
      var nb = node.children.get(b).name;
      if (order) {
        var ia = order.indexOf(na);
        var ib = order.indexOf(nb);
        if (ia === -1) ia = 999;
        if (ib === -1) ib = 999;
        if (ia !== ib) return ia - ib;
      }
      return na.localeCompare(nb, "zh-Hans-CN");
    });
    return keys;
  }

  /** 收集某棵树里所有包含搜索命中项的文件夹路径（用于搜索时自动展开） */
  function forceExpandSet(root, toks) {
    var result = new Set();
    function walk(node) {
      var childHit = false;
      node.children.forEach(function (child) {
        if (walk(child)) childHit = true;
      });
      var selfHit = node.files.some(function (f) {
        return matches(f, toks);
      });
      if ((selfHit || childHit) && node.path) result.add(node.path);
      return selfHit || childHit;
    }
    walk(root);
    return result;
  }

  /** 收集某棵树里所有文件夹路径（用于“全部展开” / 判断首次默认展开） */
  function allFolderPaths(node, result) {
    result = result || new Set();
    node.children.forEach(function (child) {
      if (child.path) result.add(child.path);
      allFolderPaths(child, result);
    });
    return result;
  }

  function treeFileRow(item, toks) {
    var url = encodePath(item.path);
    var group = groupOf(item.ext);

    var row = document.createElement("div");
    row.className = "tree-file-row";

    var badge = document.createElement("span");
    badge.className = "ext-badge";
    badge.dataset.group = group;
    badge.textContent = (item.ext || "file").toUpperCase();
    row.appendChild(badge);

    var a = document.createElement("a");
    a.className = "tree-file-name";
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener";
    a.innerHTML = highlight(item.name, toks);
    row.appendChild(a);

    if (item.big) {
      var warn = document.createElement("span");
      warn.className = "big-warn";
      warn.textContent = "超大";
      warn.title = "超过 100MB，GitHub 无法保存该文件，请改用网盘链接";
      row.appendChild(warn);
    }

    var meta = document.createElement("span");
    meta.className = "tree-file-meta";
    var sizeSpan = document.createElement("span");
    sizeSpan.textContent = formatSize(item.size);
    var dateSpan = document.createElement("span");
    dateSpan.textContent = formatDate(item.mtime);
    meta.appendChild(sizeSpan);
    meta.appendChild(dateSpan);
    row.appendChild(meta);

    var actions = document.createElement("div");
    actions.className = "card-actions";

    var open = document.createElement("a");
    open.className = "icon-btn";
    open.href = url;
    open.target = "_blank";
    open.rel = "noopener";
    open.textContent = "打开";
    actions.appendChild(open);

    var copy = document.createElement("button");
    copy.type = "button";
    copy.className = "icon-btn";
    copy.textContent = "复制链接";
    copy.addEventListener("click", function () {
      var full = new URL(url, location.href).href;
      var done = function () {
        copy.textContent = "已复制";
        setTimeout(function () {
          copy.textContent = "复制链接";
        }, 1400);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(full).then(done, function () {
          window.prompt("请手动复制链接：", full);
        });
      } else {
        window.prompt("请手动复制链接：", full);
      }
    });
    actions.appendChild(copy);
    row.appendChild(actions);

    return row;
  }

  function renderTreeChildren(node, toks, effectiveExpanded, searching, depth) {
    var frag = document.createDocumentFragment();
    sortChildKeys(node, depth).forEach(function (key) {
      var child = node.children.get(key);
      var expanded = effectiveExpanded.has(child.path);

      var folderDiv = document.createElement("div");
      folderDiv.className = "tree-folder" + (expanded ? " expanded" : "");

      var header = document.createElement("div");
      header.className = "tree-folder-header";

      var arrow = document.createElement("span");
      arrow.className = "tree-arrow";
      arrow.textContent = "▶";
      header.appendChild(arrow);

      var icon = document.createElement("span");
      icon.className = "tree-folder-icon";
      icon.textContent = "📁";
      header.appendChild(icon);

      var label = document.createElement("span");
      label.className = "tree-folder-name";
      label.innerHTML = highlight(child.name, toks);
      header.appendChild(label);

      var count = document.createElement("span");
      count.className = "tree-count";
      count.textContent = countAll(child) + " 项";
      header.appendChild(count);

      header.addEventListener("click", function () {
        if (searching) return; // 搜索命中时强制展开，搜索框清空后再允许手动折叠
        if (state.expanded.has(child.path)) {
          state.expanded.delete(child.path);
        } else {
          state.expanded.add(child.path);
        }
        saveExpanded();
        renderTree();
      });

      folderDiv.appendChild(header);

      var childrenWrap = document.createElement("div");
      childrenWrap.className = "tree-children";
      if (expanded) {
        sortItems(child.files).forEach(function (it) {
          childrenWrap.appendChild(treeFileRow(it, toks));
        });
        childrenWrap.appendChild(renderTreeChildren(child, toks, effectiveExpanded, searching, depth + 1));
      }
      folderDiv.appendChild(childrenWrap);

      frag.appendChild(folderDiv);
    });
    return frag;
  }

  /** 首次访问、本地还没存过展开状态时，默认把顶层分类展开一级 */
  function defaultExpandedPaths(items) {
    var set = new Set();
    items.forEach(function (it) {
      set.add(it.path.split("/")[0]);
    });
    return set;
  }

  function saveExpanded() {
    try {
      localStorage.setItem("cls-tree-expanded", JSON.stringify(Array.from(state.expanded)));
    } catch (e) {}
  }

  function renderTree(list) {
    if (list) renderTree._list = list; // 缓存最近一次的过滤结果，供展开/折叠按钮复用
    list = renderTree._list || [];

    var toks = tokens(state.q);
    var tree = buildTree(list);
    var searching = toks.length > 0;
    var effectiveExpanded = searching ? forceExpandSet(tree, toks) : state.expanded;

    el.tree.innerHTML = "";
    el.tree.appendChild(renderTreeChildren(tree, toks, effectiveExpanded, searching, 0));
  }

  /* ---------------- 渲染 ---------------- */

  function makeChip(label, count, active, onClick) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "chip" + (active ? " active" : "");
    b.innerHTML = escapeHtml(label) + '<span class="count">' + count + "</span>";
    b.addEventListener("click", onClick);
    return b;
  }

  function renderFilters() {
    var toks = tokens(state.q);
    var base = state.items.filter(function (it) {
      return matches(it, toks);
    });

    // 分类
    var cats = {};
    base.forEach(function (it) {
      var c = it.category || "未分类";
      cats[c] = (cats[c] || 0) + 1;
    });
    var order = Array.isArray(cfg.categoryOrder) ? cfg.categoryOrder : [];
    var catKeys = Object.keys(cats).sort(function (a, b) {
      var ia = order.indexOf(a);
      var ib = order.indexOf(b);
      if (ia === -1) ia = 999;
      if (ib === -1) ib = 999;
      if (ia !== ib) return ia - ib;
      return a.localeCompare(b, "zh-Hans-CN");
    });

    el.categoryFilters.innerHTML = "";
    el.categoryFilters.appendChild(
      makeChip("全部分类", base.length, state.category === ALL, function () {
        state.category = ALL;
        render();
      })
    );
    catKeys.forEach(function (c) {
      el.categoryFilters.appendChild(
        makeChip(c, cats[c], state.category === c, function () {
          state.category = c;
          render();
        })
      );
    });

    // 类型
    var groups = {};
    base.forEach(function (it) {
      var g = groupOf(it.ext);
      groups[g] = (groups[g] || 0) + 1;
    });
    var gOrder = ["PDF", "文档", "幻灯片", "表格", "图片", "压缩包", "代码", "其他"];
    var gKeys = Object.keys(groups).sort(function (a, b) {
      return gOrder.indexOf(a) - gOrder.indexOf(b);
    });

    el.typeFilters.innerHTML = "";
    el.typeFilters.appendChild(
      makeChip("全部类型", base.length, state.group === ALL, function () {
        state.group = ALL;
        render();
      })
    );
    gKeys.forEach(function (g) {
      el.typeFilters.appendChild(
        makeChip(g, groups[g], state.group === g, function () {
          state.group = g;
          render();
        })
      );
    });
  }

  /* 中文数字 → 阿拉伯数字，让「班旗二号」排在「班旗一号」后面，
     而不是按 Unicode 码位变成 一、三、二、五、四 */
  var CN_DIGIT = { "〇": 0, "零": 0, "一": 1, "二": 2, "两": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9 };

  function cnToNumber(str) {
    if (str.length === 1) return CN_DIGIT[str];
    var idx = str.indexOf("十");
    if (idx === -1) return NaN;
    var tens = idx === 0 ? 1 : CN_DIGIT[str.charAt(idx - 1)];
    var rest = str.slice(idx + 1);
    var ones = rest ? CN_DIGIT[rest.charAt(0)] : 0;
    if (typeof tens !== "number" || typeof ones !== "number" || isNaN(tens) || isNaN(ones)) return NaN;
    return tens * 10 + ones;
  }

  function numeralKey(name) {
    return String(name).replace(/[〇零一二两三四五六七八九十]+/g, function (m) {
      var n = cnToNumber(m);
      if (isNaN(n)) return m;
      var s = String(n);
      while (s.length < 4) s = "0" + s;
      return s;
    });
  }

  function compareName(a, b) {
    return numeralKey(a).localeCompare(numeralKey(b), "zh-Hans-CN");
  }

  /* 同一天上传的一批文件，按文件名排，避免顺序随机 */
  function compareDayDesc(a, b) {
    var da = String(a.mtime || "").slice(0, 10);
    var db = String(b.mtime || "").slice(0, 10);
    if (da === db) return 0;
    return da < db ? 1 : -1;
  }

  function sortItems(list) {
    var s = state.sort;
    return list.slice().sort(function (a, b) {
      if (s === "date-desc") return compareDayDesc(a, b) || compareName(a.name, b.name);
      if (s === "date-asc") return -compareDayDesc(a, b) || compareName(a.name, b.name);
      if (s === "size-desc") return (b.size || 0) - (a.size || 0) || compareName(a.name, b.name);
      if (s === "name-asc") return compareName(a.name, b.name);
      return 0;
    });
  }

  function card(item, toks) {
    var url = encodePath(item.path);
    var group = groupOf(item.ext);

    var article = document.createElement("article");
    article.className = "file-card";

    var head = document.createElement("div");
    head.className = "file-head";
    var badge = document.createElement("span");
    badge.className = "ext-badge";
    badge.dataset.group = group;
    badge.textContent = (item.ext || "file").toUpperCase();
    var size = document.createElement("span");
    size.className = "file-size";
    size.textContent = formatSize(item.size);
    head.appendChild(badge);
    head.appendChild(size);
    article.appendChild(head);

    var h3 = document.createElement("h3");
    h3.className = "file-name";
    var a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener";
    a.innerHTML = highlight(item.name, toks);
    h3.appendChild(a);
    article.appendChild(h3);

    var path = document.createElement("p");
    path.className = "file-path";
    path.textContent = item.category + (item.subject ? " / " + item.subject : "");
    path.title = item.path;
    article.appendChild(path);

    var foot = document.createElement("div");
    foot.className = "file-foot";
    var date = document.createElement("span");
    date.textContent = formatDate(item.mtime);
    foot.appendChild(date);

    if (item.big) {
      var warn = document.createElement("span");
      warn.className = "big-warn";
      warn.textContent = "超大";
      warn.title = "超过 100MB，GitHub 无法保存该文件，请改用网盘链接";
      foot.appendChild(warn);
    }

    var actions = document.createElement("div");
    actions.className = "card-actions";

    var open = document.createElement("a");
    open.className = "icon-btn";
    open.href = url;
    open.target = "_blank";
    open.rel = "noopener";
    open.textContent = "打开";
    actions.appendChild(open);

    var copy = document.createElement("button");
    copy.type = "button";
    copy.className = "icon-btn";
    copy.textContent = "复制链接";
    copy.addEventListener("click", function () {
      var full = new URL(url, location.href).href;
      var done = function () {
        copy.textContent = "已复制";
        setTimeout(function () {
          copy.textContent = "复制链接";
        }, 1400);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(full).then(done, function () {
          window.prompt("请手动复制链接：", full);
        });
      } else {
        window.prompt("请手动复制链接：", full);
      }
    });
    actions.appendChild(copy);
    foot.appendChild(actions);
    article.appendChild(foot);

    return article;
  }

  function render() {
    var toks = tokens(state.q);
    var list = state.items.filter(function (it) {
      if (!matches(it, toks)) return false;
      if (state.category !== ALL && (it.category || "未分类") !== state.category) return false;
      if (state.group !== ALL && groupOf(it.ext) !== state.group) return false;
      return true;
    });
    list = sortItems(list);

    renderFilters();

    if (state.view === "tree") {
      renderTree(list);
    } else {
      el.grid.innerHTML = "";
      var frag = document.createDocumentFragment();
      list.forEach(function (it) {
        frag.appendChild(card(it, toks));
      });
      el.grid.appendChild(frag);
    }

    var hasData = state.items.length > 0;
    el.empty.classList.toggle("show", !hasData);
    el.noMatch.classList.toggle("show", hasData && list.length === 0);

    var showGrid = state.view === "grid" && list.length > 0;
    var showTree = state.view === "tree" && list.length > 0;
    el.grid.style.display = showGrid ? "" : "none";
    el.tree.hidden = !showTree;
    el.treeToolbar.hidden = state.view !== "tree" || !hasData;

    var parts = ["共 " + state.items.length + " 个文件"];
    if (list.length !== state.items.length) parts.push("当前显示 " + list.length + " 个");
    var catCount = new Set(
      state.items.map(function (it) {
        return it.category;
      })
    ).size;
    parts.push(catCount + " 个分类");
    el.stats.textContent = parts.join(" · ");

    el.clearSearch.hidden = state.q === "";
  }

  /* ---------------- 主题 ---------------- */

  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    el.themeBtn.textContent = t === "dark" ? "☀️" : "🌙";
    try {
      localStorage.setItem("cls-theme", t);
    } catch (e) {}
  }

  function initTheme() {
    var saved = null;
    try {
      saved = localStorage.getItem("cls-theme");
    } catch (e) {}
    if (!saved) {
      saved = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    applyTheme(saved);
    el.themeBtn.addEventListener("click", function () {
      var cur = document.documentElement.getAttribute("data-theme");
      applyTheme(cur === "dark" ? "light" : "dark");
    });
  }

  /* ---------------- 启动 ---------------- */

  function applyConfig() {
    if (cfg.title) {
      el.title.textContent = cfg.title;
      document.title = cfg.title;
    }
    if (cfg.subtitle) {
      el.subtitle.textContent = cfg.subtitle;
    } else {
      el.subtitle.style.display = "none";
    }
    if (cfg.repoUrl) {
      el.repoLink.href = cfg.repoUrl;
      el.repoLink.hidden = false;
    }
  }

  function setView(view) {
    state.view = view;
    try {
      localStorage.setItem("cls-view", view);
    } catch (e) {}
    el.viewBtns.forEach(function (btn) {
      btn.classList.toggle("active", btn.dataset.view === view);
    });
    render();
  }

  function initViewState() {
    var savedView = null;
    try {
      savedView = localStorage.getItem("cls-view");
    } catch (e) {}
    state.view = savedView === "tree" ? "tree" : "grid";
    el.viewBtns.forEach(function (btn) {
      btn.classList.toggle("active", btn.dataset.view === state.view);
    });

    var savedExpanded = null;
    try {
      savedExpanded = JSON.parse(localStorage.getItem("cls-tree-expanded") || "null");
    } catch (e) {}
    if (Array.isArray(savedExpanded)) {
      state.expanded = new Set(savedExpanded);
      expandedRestored = true;
    }
  }

  function bindEvents() {
    el.viewBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        setView(btn.dataset.view);
      });
    });

    el.expandAll.addEventListener("click", function () {
      var tree = buildTree(state.items);
      state.expanded = allFolderPaths(tree);
      saveExpanded();
      render();
    });

    el.collapseAll.addEventListener("click", function () {
      state.expanded = new Set();
      saveExpanded();
      render();
    });

    var timer = null;
    el.search.addEventListener("input", function () {
      clearTimeout(timer);
      var v = el.search.value;
      timer = setTimeout(function () {
        state.q = v.trim();
        render();
      }, 120);
    });

    el.clearSearch.addEventListener("click", function () {
      el.search.value = "";
      state.q = "";
      el.search.focus();
      render();
    });

    var sortSel = document.getElementById("sort-select");
    if (sortSel) {
      sortSel.addEventListener("change", function () {
        state.sort = sortSel.value;
        render();
      });
    }

    document.addEventListener("keydown", function (e) {
      if (e.key === "/" && document.activeElement !== el.search) {
        e.preventDefault();
        el.search.focus();
      }
      if (e.key === "Escape" && document.activeElement === el.search) {
        el.search.value = "";
        state.q = "";
        render();
      }
    });
  }

  function load() {
    fetch("data.json?v=" + Date.now(), { cache: "no-store" })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (data) {
        state.items = (data && data.items) || [];
        if (!expandedRestored) {
          state.expanded = defaultExpandedPaths(state.items);
        }
        if (data && data.generatedAt && el.generated) {
          el.generated.textContent = "索引更新于 " + formatDate(data.generatedAt) + " " +
            new Date(data.generatedAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
        }
        render();
      })
      .catch(function (err) {
        console.error("读取 data.json 失败:", err);
        el.error.classList.add("show");
        el.empty.classList.remove("show");
        el.stats.textContent = "索引尚未生成";
      });
  }

  applyConfig();
  initTheme();
  initViewState();
  bindEvents();
  load();
})();
