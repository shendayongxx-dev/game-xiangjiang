(() => {
  "use strict";

  const routeIds = ["006", "007", "008", "009"];
  const headings = {
    "006": ["潮宗街", "寿星街—连升街"],
    "007": ["潮宗街", "历史文化街区"],
    "008": ["油脂厂1936", ""],
    "009": ["北辰荟", "紫凤路"]
  };
  const data = window.riddleData;
  const geo = window.riddleGeoData;
  const bank = window.personalityQuestions;
  const all = routeIds.flatMap(id => data[id].tiles.map(tile => ({ ...tile, routeId: id })));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const content = document.querySelector("#album-content");
  const drawer = document.querySelector(".album-drawer");
  const back = document.querySelector("#album-back");
  const brandTemplate = document.querySelector("#album-brand");
  let found, persona, previousView, closing;

  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); }
    catch { return null; }
  }
  function refresh() {
    const saved = read("xiangjiang2035.collected.v1");
    found = new Set(Array.isArray(saved) ? saved : []);
    const result = read("xiangjiang2035.personality.result");
    const checked = result?.version === bank.version
      ? evaluatePersonality(result.answers, bank.questions, result.tieBreakChoice)
      : null;
    persona = checked?.status === "complete" ? bank.personas.find(item => item.id === checked.personaId) : null;
  }
  const filterName = id => id === "009" ? headings[id][0] : headings[id][1] || headings[id][0];
  const collectedFor = id => all.filter(tile => found.has(tile.key) && (!id || tile.routeId === id));
  const complete = id => data[id].tiles.every(tile => found.has(tile.key));
  const tileImage = tile => "../riddles/" + geo.tiles[tile.key].tileImage;
  function riddle(id, options = {}) {
    const params = new URLSearchParams({ from: "album", ...options });
    return "../riddles/index.html?" + params.toString().replaceAll("&", "&amp;") + "#" + id;
  }
  function query() { return new URLSearchParams(location.hash.slice(1)); }
  function progress(value, max) {
    return `<div class="album-progress" role="progressbar" aria-label="收集进度" aria-valuenow="${value}" aria-valuemax="${max}"><span style="--progress:${value / max}"></span></div>`;
  }
  function title(words, english) {
    const punctuation = words === "字集" ? '<button class="album-title-dot" type="button" aria-label="让标题句号弹跳">。</button>' : "。";
    return `<h1 class="album-title" aria-label="我的${words}"><span>我的</span>${words}${punctuation}</h1><p class="album-english" lang="en">${english}</p>`;
  }
  function stats(value, max, label) {
    return `<div class="album-stat"><p><strong>${value}</strong><span> / ${max}</span></p><span>${label}</span></div>`;
  }
  function personaCard() {
    return `<a class="album-persona" href="../personality/quiz.html?from=album${persona ? "&amp;profile=1" : ""}">
      <div class="album-persona-card"><img src="../personality/assets/result/card-logo-dark.png" alt=""></div>
      <div>${persona
        ? `<small>我的探索人格</small><strong>${persona.name}</strong><p>${persona.axes.map(id => bank.axes.find(axis => axis.id === id).label).join(" × ")}</p><span>查看人格 →</span>`
        : `<strong>还未发现你的探索人格</strong><p>完成测试，认识你的城市偏好。</p><span>开始测试 →</span>`}</div>
    </a>`;
  }
  function districtCard(id) {
    const count = collectedFor(id).length;
    const total = data[id].tiles.length;
    if (!count) return `<article class="album-route" aria-label="${geo.routes[id].title}，尚未收集">
      <div class="album-cover"><div class="album-locked"><img src="../opening/assets/logo-light.png" alt=""><span>快去探索吧</span></div></div>
      <div class="album-route-caption"></div>${progress(0, total)}</article>`;
    const href = count === total ? riddle(id, { view: "map" }) : "#district=" + id;
    return `<article class="album-route"><a href="${href}" aria-label="${geo.routes[id].title}，已收集 ${count}/${total}">
      <div class="album-cover"><img class="album-poster" src="assets/${id}.jpg" alt="">${count === total ? '<img class="album-medal" src="../riddles/assets/geo/complete-stamp.png" alt="已完成">' : ""}</div>
      <div class="album-route-caption"><strong>${geo.routes[id].title}</strong><span>${count === total ? "已完成" : "探索中"} ${count}/${total}</span></div>
      ${progress(count, total)}</a></article>`;
  }
  function overview() {
    const total = collectedFor().length;
    return `<div class="album-columns">
      <section class="album-summary">
        ${title("图鉴", "MY CHANGSHA ARCHIVE")}
        <div class="album-stats">${stats(total, all.length, "已收集文字")}${stats(routeIds.filter(complete).length, routeIds.length, "已完成街区")}</div>
        ${progress(total, all.length)}
        ${personaCard()}
        <a class="album-button album-create" href="#studio&amp;step=pick">＋ 创作自己的谜底</a>
      </section>
      <section class="album-main"><div class="album-section-title"><h2>街区图鉴</h2><p>完成街区后解锁专属字图与勋章</p></div>
        <div class="album-routes">${routeIds.map(districtCard).join("")}</div>
      </section>
    </div>`;
  }
  function gallery(filter) {
    const tiles = collectedFor(filter);
    const filters = ["", ...routeIds].map(id =>
      `<a href="#glyphs${id ? "&filter=" + id : ""}"${filter === id ? ' aria-current="true"' : ""}>${id ? filterName(id) : "全部"}</a>`).join("");
    return `<div class="album-columns album-gallery">
      <section class="album-summary">${title("字集", "MY STREET GLYPHS")}
        <div class="album-gallery-count">${stats(tiles.length, filter ? data[filter].tiles.length : all.length, filter ? "枚街区文字" : tiles.length ? "每一个字，都来自真实的街头。" : "还没有收集文字")}</div>
        <div data-brand></div>
      </section>
      <section class="album-main">
        <nav class="album-filters" aria-label="街区筛选">${filters}<span class="album-coming">敬请期待</span></nav>
        ${tiles.length
          ? `<div class="album-glyph-grid">${tiles.map((tile, index) => `<button type="button" data-glyph="${tile.key}" style="--i:${Math.min(index, 10)}" aria-label="查看「${tile.c}」的文字档案"><img src="${tileImage(tile)}" alt="" loading="lazy"><span>${filterName(tile.routeId)}</span></button>`).join("")}</div><p class="album-hint">点击文字查看原始照片和采集位置</p>`
          : `<div class="album-empty"><h2>你的字集，等待第一个街头文字。</h2><p>去谜底广场，找到一个字，就会在这里留下它的真实来源。</p><a class="album-button" href="../square/index.html">${filter ? "去这个街区寻字" : "去谜底广场"} →</a></div>`}
      </section>
    </div>`;
  }
  function street(id) {
    const tiles = collectedFor(id);
    const total = data[id].tiles.length;
    return `<div class="album-street">
      <section><h1>${headings[id][0]}</h1><p class="album-street-sub">${headings[id][1]}</p>
        <a href="${riddle(id, { district: id })}" class="album-street-poster"><img src="assets/${id}.jpg" alt="${geo.routes[id].title}谜面"></a>
      </section>
      <section><h2>我的街区收藏</h2><p class="album-street-count"><strong>${tiles.length} / ${total}</strong><span>已收集文字</span></p>
        ${progress(tiles.length, total)}
        <div class="album-street-glyphs">${tiles.map(tile => `<button type="button" data-glyph="${tile.key}" aria-label="查看「${tile.c}」的文字档案"><img src="${tileImage(tile)}" alt=""></button>`).join("")}</div>
        <p class="album-hint">${tiles.length === total ? "已收齐这个街区的文字。" : `还有 ${total - tiles.length} 个文字等待你去发现。`}</p>
        <div class="album-street-actions"><a class="album-button" href="${riddle(id, { district: id })}">继续寻字 →</a><a class="album-button album-secondary" href="${riddle(id, { district: id, view: "map" })}">查看我的字图 →</a></div>
        ${tiles.length < total ? '<p class="album-hint">全部找到后，将解锁此街区的完整文字图鉴。</p>' : ""}
      </section>
    </div>`;
  }
  function attachBrand() {
    const target = content.querySelector("[data-brand]");
    if (!target) return;
    target.append(brandTemplate.content.cloneNode(true));
    const dot = target.querySelector(".title-dot");
    const peek = target.querySelector(".title-peek");
    for (const event of ["pointerenter", "click"]) {
      peek.addEventListener(event, () => { if (!reduced.matches) dot.dataset.peeking = ""; });
    }
    dot.addEventListener("animationend", () => delete dot.dataset.peeking);
  }
  function showGlyph(key, source, params) {
    const tile = all.find(item => item.key === key && found.has(key));
    if (!tile || drawer.open) return;
    const record = geo.tiles[key];
    const sign = document.createElement("h3");
    sign.textContent = record.sign || record.street || "街头字片";
    const returnOptions = source.dataset.glyph && params.has("glyphs")
      ? { albumView: "glyphs", filter: params.get("filter") || "" }
      : { district: tile.routeId };
    drawer.querySelector(".album-detail").innerHTML = `
      <div class="album-detail-glyph"><img src="${tileImage(tile)}" alt="原字片"><div><strong>${tile.c}</strong><div data-sign></div><p>${geo.routes[tile.routeId].title}</p><span>已收集</span></div></div>
      <h3>原始招牌照片</h3>
      <div class="album-detail-photos"><img src="../riddles/${record.photoImage}" alt="原始街拍"><img src="../riddles/${record.cropImage}" alt="招牌切片"></div>
      <h3>采集坐标</h3><p>${record.lat.toFixed(6)}°N · ${record.lng.toFixed(6)}°E</p>
      <a class="album-button" href="${riddle(tile.routeId, { ...returnOptions, view: "map", tile: key })}">查看地图中的位置 →</a>`;
    drawer.querySelector("[data-sign]").replaceWith(sign);
    drawer.showModal();
    drawer.addEventListener("close", () => source.focus({ preventScroll: true }), { once: true });
  }
  function closeDrawer() {
    if (!drawer.open || closing) return;
    if (reduced.matches) { drawer.close(); return; }
    closing = drawer.animate({ opacity: [1, 0], transform: ["none", "translateX(18px)"] }, { duration: 200, easing: "ease-out" });
    closing.finished.then(() => drawer.close()).catch(() => {}).finally(() => { closing = null; });
  }
  drawer.querySelector("[data-close-drawer]").addEventListener("click", closeDrawer);
  drawer.addEventListener("cancel", event => { event.preventDefault(); closeDrawer(); });
  drawer.addEventListener("click", event => {
    if (event.target === drawer && event.clientX < drawer.getBoundingClientRect().left) closeDrawer();
  });
  function render() {
    refresh();
    const params = query();
    const id = params.get("district");
    const isStreet = routeIds.includes(id);
    const isGallery = params.has("glyphs");
    const studio = params.has("studio");
    const impressions = ["impressions", "discover", "shop"].some(key => params.has(key));
    const activeTab = studio ? "studio" : impressions ? "impressions" : isGallery ? "glyphs" : "districts";
    const filter = routeIds.includes(params.get("filter")) ? params.get("filter") : "";
    back.href = isStreet || impressions || studio ? "#districts" : "../opening/index.html?view=home";
    back.lastChild.textContent = isStreet || impressions || studio ? "返回我的图鉴" : "返回游戏首页";
    for (const tab of document.querySelectorAll("[data-album-tab]")) {
      if (tab.dataset.albumTab === activeTab) tab.setAttribute("aria-current", "page");
      else tab.removeAttribute("aria-current");
    }
    if (drawer.open) drawer.close();
    for (const modal of content.querySelectorAll("dialog[open]")) modal.close();
    const context = { content, all, geo, found, complete };
    if (studio) window.albumStudio.show(params, context);
    else if (impressions) window.albumImpressions.show(params, context);
    else content.innerHTML = isGallery ? gallery(filter) : isStreet ? street(id) : overview();
    attachBrand();
    const titleDot = content.querySelector(".album-title-dot");
    if (titleDot) {
      let bounce;
      const jump = () => {
        if (reduced.matches) return;
        bounce?.cancel();
        bounce = titleDot.animate([
          { transform: "translateY(0)", offset: 0 },
          { transform: "translateY(-.25em)", offset: .38, easing: "ease-in" },
          { transform: "translateY(0)", offset: .73 },
          { transform: "translateY(-.06em)", offset: .87 },
          { transform: "translateY(0)", offset: 1 }
        ], { duration: 560, easing: "ease-out" });
      };
      titleDot.addEventListener("pointerenter", event => { if (event.pointerType !== "touch") jump(); });
      titleDot.addEventListener("click", jump);
    }
    for (const button of content.querySelectorAll("[data-glyph]")) {
      button.addEventListener("click", () => showGlyph(button.dataset.glyph, button, params));
    }
    if (!reduced.matches) content.animate({ opacity: [0, 1] }, { duration: 200, easing: "ease-out" });
    if (previousView !== location.hash) window.scrollTo(0, 0);
    previousView = location.hash;
  }
  window.addEventListener("hashchange", render);
  window.addEventListener("storage", render);
  window.addEventListener("pageshow", event => { if (event.persisted) render(); });
  render();
})();
