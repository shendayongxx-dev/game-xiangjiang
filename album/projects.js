(() => {
  const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
  const asset = path => "../riddles/" + path;
  let database;
  function connect() {
    if (!database) database = new Promise((resolve, reject) => {
      const request = indexedDB.open("xiangjiang2035-studio", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("projects", { keyPath: "id" });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }).catch(error => { database = null; throw error; });
    return database;
  }
  async function run(mode, action) {
    const db = await connect();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("projects", mode);
      const request = action(tx.objectStore("projects"));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  }
  function poster(project, interactive = false) {
    const c = project.corners;
    const corner = (key, label, body) => interactive === "editor"
      ? `<button type="button" class="studio-corner studio-${key}" data-corner="${key}" aria-label="编辑${label}">${body}</button>`
      : `<div class="studio-corner studio-${key}">${body}</div>`;
    return `<div class="studio-poster${interactive ? " studio-editable" : ""}">
      ${corner("city", "城市", escape(c.city))}${corner("east", "经度范围", escape(c.east))}
      ${corner("district", "街区", `<small>${escape(c.street)}</small><span>${escape(c.district)}</span>`)}
      ${corner("north", "纬度范围", escape(c.north))}
      ${project.tiles.map(tile => `<${interactive ? "button type=\"button\"" : "span"} class="studio-piece" data-piece="${tile.id}" style="--x:${tile.x}%;--y:${tile.y}%;--size:${tile.size}%;--rotation:${tile.rotate}deg" ${interactive ? `aria-label="选择字片 ${escape(tile.glyph)}"` : ""}><img src="${escape(tile.image)}" alt="${escape(tile.glyph)}" draggable="false"></${interactive ? "button" : "span"}>`).join("")}
    </div>`;
  }
  window.streetProjects = {
    escape, asset, poster,
    list: () => run("readonly", store => store.getAll()),
    get: id => run("readonly", store => store.get(id)),
    save: project => run("readwrite", store => store.put(project)),
    remove: id => run("readwrite", store => store.delete(id))
  };
})();
