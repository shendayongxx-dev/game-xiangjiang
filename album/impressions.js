(() => {
  const { escape: e, asset } = window.streetProjects;
  const key = "xiangjiang2035.impressions.v1";
  const modes = {
    unknown: ["未知探索", "008-09"],
    similarity: ["同频探索", "007-05"],
    contrast: ["反差探索", "009-03"]
  };
  // These verified sign records identify businesses. Street plaques and sign excerpts do not.
  const shopTiles = {
    "006": ["006-01", "006-02", "006-03", "006-04", "006-05", "006-08", "006-09", "006-10"],
    "007": ["007-04", "007-05", "007-06", "007-07", "007-08", "007-10", "007-11", "007-12"],
    "008": ["008-02", "008-09"],
    "009": ["009-01", "009-02", "009-03", "009-04", "009-05", "009-07", "009-08"]
  };
  const qualities = ["日常邻里型", "市井烟火型", "多元共生型", "潮流创意型"];
  const modeName = mode => modes[mode]?.[0] || "自由探索";
  const modeOf = value => Object.hasOwn(modes, value) ? value : "free";
  function read() {
    try { return JSON.parse(localStorage.getItem(key)) || {}; }
    catch { return {}; }
  }
  function write(records) { localStorage.setItem(key, JSON.stringify(records)); }
  function href(step, id, mode) { return "#" + new URLSearchParams({ [step]: id, mode }); }
  const shopName = record => record.sign.replace(/\s+/g, " ");
  function shops(id, { geo, found }) {
    const unique = new Map();
    for (const key of shopTiles[id]) {
      const record = geo.tiles[key];
      if (found.has(key) && record?.sign?.trim() && record.locationStatus === "verified" && !unique.has(record.sign.trim())) {
        unique.set(record.sign.trim(), record);
      }
    }
    return [...unique.values()];
  }
  function show(params, context) {
    const { content, geo } = context;
    const entries = Object.values(read()).sort((a, b) => b.updated - a.updated);
    const latestShop = entries.filter(item => geo.tiles[item.shop]).sort((a, b) => (b.shopUpdated || b.updated) - (a.shopUpdated || a.updated))[0];
    const favorite = geo.tiles[latestShop?.shop];
    const hasFreeExploration = entries.some(item => item.mode === "free");
    content.innerHTML = `<div class="album-columns impression-page">
      <section class="album-summary"><h1 class="album-title"><span>我的城市</span>气质。</h1><p class="album-english" lang="en">MY CITY IMPRESSIONS</p>
        <div class="album-stat"><p><strong>${entries.length}</strong></p><span>次新发现</span></div><p class="album-hint">气质来自每一次寻字后的真实观察。</p><div data-brand></div>
      </section>
      <section class="album-main impression-list"><div class="album-section-title"><h2>我的气质收藏</h2></div>
      <div class="impression-cards">${Object.entries(modes).map(([mode, [name, photo]]) => {
        const record = entries.find(item => item.mode === mode);
        const source = geo.tiles[record?.shop] || geo.tiles[record && shops(record.id, context)[0]?.tileKey] || geo.tiles[photo];
        return `<article><img src="${asset(source.photoImage)}" alt="${e(shopName(source))}的街拍"><div><div class="impression-card-heading"><h3>${name}</h3><small>${e(record?.quality || "待记录")}</small></div><p>${record ? e(geo.routes[record.id].title) : "尚未记录"}</p><p>${e(record?.notes || (record ? "" : "完成一次街区寻字后，记下你的发现。"))}</p>${record ? `<a href="${href("discover", record.id, mode)}">查看或编辑 →</a>` : ""}</div></article>`;
      }).join("")}</div>
      <div class="impression-list-actions"><a class="album-button album-secondary" href="../square/index.html">继续探索 →</a></div>
      ${entries.length ? `<details ${hasFreeExploration ? "open" : ""}><summary>查看全部探索记录</summary><ul class="impression-history">${entries.map(item => `<li><a href="${href("discover", item.id, item.mode)}">${modeName(item.mode)} · ${e(geo.routes[item.id].title)} · ${e(item.quality)}</a></li>`).join("")}</ul></details>` : ""}
      </section>
      <section class="impression-favorite"><h3>最能代表我的长沙的一家店</h3>${favorite ? `<div><img src="${asset(favorite.photoImage)}" alt=""><div><strong>${e(shopName(favorite))}</strong><p>${e(latestShop.reason)}</p><a href="${href("shop", latestShop.id, latestShop.mode)}">更换代表店铺 →</a></div></div>` : "<p>完成探索后，从这次遇见的店铺里选一家。</p>"}</section>
      </div>`;
    open(params, context);
  }
  function open(params, context, embedded = false) {
    const { content, geo, complete } = context;
    const records = read();
    const archive = embedded ? "../album/index.html#impressions" : "#impressions";
    const map = (id, mode) => "../riddles/index.html?" + new URLSearchParams({ from: "album", view: "map", mode }) + "#" + id;
    const id = params.get("shop") || params.get("discover");
    if (!Object.hasOwn(geo.routes, id) || !complete(id)) return;
    const mode = modeOf(params.get("mode"));
    const recordKey = id + ":" + mode;
    const record = records[recordKey];
    const chooseShop = params.has("shop") && record;
    const dialog = document.createElement("dialog");
    dialog.className = "impression-dialog";
    dialog.setAttribute("aria-labelledby", "impression-dialog-title");
    dialog.innerHTML = `<form><div class="studio-top"><a href="${archive}">← 返回气质收藏</a>${embedded ? '<button class="studio-text-button" type="button" data-return-map>返回我的字图</button>' : `<a href="${map(id, mode)}">返回我的字图</a>`}</div>
      <h2 id="impression-dialog-title">${chooseShop ? "哪家店最能代表你的长沙？" : "这次，你发现了什么？"}</h2>
      <p class="album-hint">${modeName(mode)} · ${e(geo.routes[id].title)}</p>
      ${chooseShop ? `<fieldset><legend>从这次路线中选择一家店铺</legend><div class="impression-shops">${shops(id, context).map(shop => `<label><input type="radio" name="shop" value="${shop.tileKey}" required ${record.shop === shop.tileKey ? "checked" : ""}><img src="${asset(shop.photoImage)}" alt=""><span>${e(shopName(shop))}</span></label>`).join("")}</div></fieldset>
        <label class="studio-field">为什么选择它？（选填）<textarea name="reason" maxlength="600">${e(record.reason)}</textarea></label>`
      : `<fieldset><legend>这条路，让你感受到怎样的城市？</legend><div class="impression-qualities">${qualities.map(quality => `<label><input type="radio" name="quality" value="${quality}" required ${record?.quality === quality ? "checked" : ""}>${quality}</label>`).join("")}</div></fieldset>
        <label class="studio-field">写下我的新发现（选填）<textarea name="notes" maxlength="1000" placeholder="一个招牌、一段街巷，或者一个意外的发现。">${e(record?.notes)}</textarea></label>`}
      <div class="studio-actions">${embedded ? '<button class="album-button album-secondary" type="button" data-return-map>以后再说</button>' : '<a class="album-button album-secondary" href="#impressions">以后再说</a>'}<button class="album-button">${chooseShop ? "保存代表店铺" : "保存发现并选择店铺 →"}</button></div><p role="alert" class="studio-status"></p>
      </form>`;
    content.append(dialog);
    const back = () => { if (embedded) dialog.close(); else location.hash = "impressions"; };
    dialog.addEventListener("cancel", event => { event.preventDefault(); event.stopPropagation(); back(); });
    for (const button of dialog.querySelectorAll("[data-return-map]")) button.addEventListener("click", back);
    if (embedded) dialog.addEventListener("close", () => dialog.remove(), { once: true });
    dialog.querySelector("form").addEventListener("submit", event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      try {
        const latest = read();
        latest[recordKey] = { ...latest[recordKey], id, mode, ...Object.fromEntries(fields), updated: Date.now(), ...(chooseShop ? { shopUpdated: Date.now() } : {}) };
        write(latest);
        if (!embedded) location.hash = chooseShop ? archive : href("shop", id, mode);
        else if (chooseShop) location.href = archive;
        else {
          dialog.close();
          open(new URLSearchParams({ shop: id, mode }), context, true);
        }
      } catch { dialog.querySelector(".studio-status").textContent = "未能保存这次记录，请检查浏览器存储。"; }
    });
    dialog.showModal();
  }
  window.albumImpressions = { show, open };
})();
