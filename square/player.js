(() => {
  const { escape: e, poster, list } = window.streetProjects;
  const main = document.querySelector("main");
  function play(project) {
    const progressKey = "xiangjiang2035.player-found." + project.id;
    let saved = [];
    try {
      const record = JSON.parse(localStorage.getItem(progressKey));
      if (Array.isArray(record)) saved = record;
    } catch {}
    const found = new Set(project.tiles.filter(tile => saved.includes(tile.id)).map(tile => tile.id));
    const progress = () => `<p role="status">已找到 ${found.size} / ${project.tiles.length}</p>`;
    main.innerHTML = `<a href="#">← 返回玩家谜底</a><h1>${e(project.title)}</h1><p>${e(project.district)} · ${e(project.description)}</p>
      <div class="studio-preview">${poster(project, true)}<section class="impression-favorite"><h2>寻字提示</h2><p>点击字片查看对应线索。</p>${progress()}</section></div>`;
    const detail = main.querySelector(".impression-favorite");
    const pieces = main.querySelectorAll("[data-piece]");
    function show(tile) {
      for (const piece of pieces) {
        piece.setAttribute("aria-pressed", String(piece.dataset.piece === tile.id));
        piece.toggleAttribute("data-found", found.has(piece.dataset.piece));
      }
      const complete = found.size === project.tiles.length;
      detail.innerHTML = `<h2>「${e(tile.glyph)}」的寻字提示</h2><p>${e(tile.hint)}</p>${progress()}
        ${!found.has(tile.id) ? '<button type="button" class="album-button">已找到这个字</button>' : ""}
        ${complete ? `<details><summary>查看字片来源</summary>${tile.source.original ? `<img class="studio-source-photo" src="${e(tile.source.original)}" alt="原始招牌照片">` : ""}<p>${e(tile.source.name)}</p><p>${tile.source.lat.toFixed(6)}, ${tile.source.lng.toFixed(6)}</p>
        <a href="https://www.openstreetmap.org/?mlat=${tile.source.lat}&amp;mlon=${tile.source.lng}#map=18/${tile.source.lat}/${tile.source.lng}" target="_blank" rel="noopener">在地图中查看 →</a></details>` : ""}`;
      detail.querySelector("button")?.addEventListener("click", () => {
        found.add(tile.id);
        try { localStorage.setItem(progressKey, JSON.stringify([...found])); } catch {}
        show(tile);
      });
    }
    for (const piece of pieces) {
      piece.toggleAttribute("data-found", found.has(piece.dataset.piece));
      piece.addEventListener("click", () => show(project.tiles.find(tile => tile.id === piece.dataset.piece)));
    }
  }
  async function render() {
    try {
      const projects = (await list()).filter(project => project.status === "published").sort((a, b) => b.updated - a.updated);
      const project = projects.find(item => item.id === location.hash.slice(1));
      if (project) { play(project); return; }
      main.innerHTML = `<h1>玩家谜底。</h1><p class="album-hint">在此浏览器发布的街头字谜。</p>
        <div class="studio-projects">${projects.map(item => `<article>${poster(item)}<h2>${e(item.title)}</h2><p>${e(item.district)}</p><a href="#${item.id}">进入谜底 →</a></article>`).join("") || '<p>这里还没有发布的谜底。</p>'}</div>`;
    } catch { main.textContent = "暂时无法读取玩家谜底。"; }
  }
  window.addEventListener("hashchange", render);
  window.addEventListener("pageshow", event => { if (event.persisted) render(); });
  render();
})();
