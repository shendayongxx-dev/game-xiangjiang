(() => {
  const TILE = 256;
  const tiles = "https://tile.openstreetmap.org/";
  const limit = (value, min, max) => Math.max(min, Math.min(max, value));
  function project(lat, lng, zoom) {
    const size = TILE * 2 ** zoom;
    const radians = limit(lat, -85, 85) * Math.PI / 180;
    return { x: (lng + 180) / 360 * size, y: (1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2 * size };
  }
  function unproject(x, y, zoom) {
    const size = TILE * 2 ** zoom;
    return { lng: ((x / size * 360 % 360) + 360) % 360 - 180, lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * y / size))) * 180 / Math.PI };
  }
  function pick(lat, lng, accept) {
    const dialog = document.createElement("dialog");
    dialog.className = "impression-dialog studio-map-dialog";
    dialog.setAttribute("aria-labelledby", "studio-map-heading");
    dialog.innerHTML = `<h2 id="studio-map-heading">确认照片的位置</h2><p>拖动浏览地图，点击放置标记。也可以用方向键移动，按回车选取中心点。</p>
      <div class="studio-pin-map" tabindex="0" aria-label="照片位置地图"><div class="studio-pin-tiles"></div><span class="studio-pin-marker" aria-hidden="true">●</span><span class="studio-map-center" aria-hidden="true">＋</span></div>
      <div class="studio-top"><div><button type="button" data-zoom="1" aria-label="放大">＋</button> <button type="button" data-zoom="-1" aria-label="缩小">－</button> <output></output></div><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a></div>
      <div class="studio-actions"><button type="button" class="album-button album-secondary" data-cancel>取消</button><button type="button" class="album-button" data-confirm>确认位置</button></div>`;
    document.body.append(dialog);
    const frame = dialog.querySelector(".studio-pin-map");
    const layer = frame.querySelector(".studio-pin-tiles");
    const marker = frame.querySelector(".studio-pin-marker");
    const coordinates = dialog.querySelector("output");
    let selected = { lat, lng }, zoom = 17, center = project(lat, lng, zoom), origin;
    const visible = new Map();
    function paint() {
      const width = frame.clientWidth, height = frame.clientHeight;
      const left = center.x - width / 2, top = center.y - height / 2;
      const count = 2 ** zoom;
      const next = new Set();
      for (let x = Math.floor(left / TILE); x <= Math.floor((left + width) / TILE); x++) {
        for (let y = Math.max(0, Math.floor(top / TILE)); y <= Math.min(count - 1, Math.floor((top + height) / TILE)); y++) {
          const key = zoom + "/" + x + "/" + y;
          next.add(key);
          let tile = visible.get(key);
          if (!tile) {
            tile = new Image();
            tile.alt = "";
            tile.draggable = false;
            tile.src = tiles + zoom + "/" + ((x % count + count) % count) + "/" + y + ".png";
            visible.set(key, tile);
            layer.append(tile);
          }
          tile.style.transform = `translate(${Math.round(x * TILE - left)}px, ${Math.round(y * TILE - top)}px)`;
        }
      }
      for (const [key, tile] of visible) if (!next.has(key)) { tile.remove(); visible.delete(key); }
      const point = project(selected.lat, selected.lng, zoom);
      const world = count * TILE;
      const delta = ((point.x - center.x + world * 1.5) % world) - world / 2;
      marker.style.left = width / 2 + delta + "px";
      marker.style.top = point.y - top + "px";
      coordinates.value = selected.lat.toFixed(6) + ", " + selected.lng.toFixed(6);
    }
    function pan(x, y) {
      const world = TILE * 2 ** zoom;
      center = { x: (center.x + x + world) % world, y: limit(center.y + y, 0, world) };
      paint();
    }
    frame.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      origin = { pointer: event.pointerId, x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY, moved: false };
      frame.setPointerCapture(event.pointerId);
    });
    frame.addEventListener("pointermove", event => {
      if (origin?.pointer !== event.pointerId) return;
      if (Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 5) origin.moved = true;
      if (!origin.moved) return;
      pan(origin.lastX - event.clientX, origin.lastY - event.clientY);
      origin.lastX = event.clientX;
      origin.lastY = event.clientY;
    });
    frame.addEventListener("pointerup", event => {
      if (origin?.pointer !== event.pointerId || origin.moved) return;
      const rect = frame.getBoundingClientRect();
      selected = unproject(center.x + event.clientX - rect.left - rect.width / 2, center.y + event.clientY - rect.top - rect.height / 2, zoom);
      paint();
    });
    frame.addEventListener("lostpointercapture", () => { origin = null; });
    frame.addEventListener("keydown", event => {
      const arrows = { ArrowUp: [0, -64], ArrowDown: [0, 64], ArrowLeft: [-64, 0], ArrowRight: [64, 0] };
      if (Object.hasOwn(arrows, event.key)) { event.preventDefault(); pan(...arrows[event.key]); }
      if (event.key === "Enter") { selected = unproject(center.x, center.y, zoom); paint(); }
    });
    dialog.querySelectorAll("[data-zoom]").forEach(control => control.addEventListener("click", () => {
      const point = unproject(center.x, center.y, zoom);
      zoom = limit(zoom + Number(control.dataset.zoom), 3, 19);
      center = project(point.lat, point.lng, zoom);
      paint();
    }));
    const resize = new ResizeObserver(paint);
    dialog.addEventListener("close", () => { resize.disconnect(); dialog.remove(); });
    dialog.querySelector("[data-cancel]").addEventListener("click", () => dialog.close());
    dialog.querySelector("[data-confirm]").addEventListener("click", () => { accept(selected.lat, selected.lng); dialog.close(); });
    dialog.showModal();
    resize.observe(frame);
  }
  window.studioMap = { pick };
})();
