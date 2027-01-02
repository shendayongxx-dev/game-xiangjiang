(() => {
  "use strict";

  window.createRiddleGeoMap = function (found, exitLink) {
    const geo = window.riddleGeoData;
    const dialog = document.querySelector(".geo-dialog");
    const canvas = dialog.querySelector(".geo-canvas");
    const list = dialog.querySelector(".geo-list");
    const detail = dialog.querySelector(".geo-detail");
    const landingCard = dialog.querySelector(".geo-landing-card");
    const cover = dialog.querySelector(".geo-poster img");
    const stamp = dialog.querySelector(".geo-stamp");
    const confetti = dialog.querySelector(".geo-confetti");
    const fullButton = dialog.querySelector("[data-geo-full]");
    const brand = dialog.querySelector(".geo-brand");
    const peek = brand.querySelector("button");
    const dot = brand.querySelector(".geo-brand-dot");
    const mapError = dialog.querySelector(".geo-map-error");
    const mapExit = dialog.querySelector(".geo-exit");
    const completeActions = dialog.querySelector(".geo-complete-actions");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const markers = new Map();
    const tileUrl = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
    const world = 256 * 2 ** 18;
    const basemap = svgGroup();
    let restoreFocus, restoreDetail, viewport, initial, drag, landing, anchor;
    const peekAt = () => { if (!reduced.matches) dot.dataset.peeking = ""; };
    for (const event of ["pointerenter", "click"]) peek.addEventListener(event, peekAt);
    dot.addEventListener("animationend", () => delete dot.dataset.peeking);
    stamp.addEventListener("animationend", () => delete dialog.dataset.justCompleted);
    confetti.addEventListener("animationend", event => event.target.remove());

    function setFullMap(enabled, focus = true) {
      dialog.toggleAttribute("data-full-map", enabled);
      delete dialog.dataset.fullDetail;
      fullButton.textContent = enabled ? "退出全屏" : "全屏地图";
      fullButton.setAttribute("aria-pressed", String(enabled));
      setView();
      if (focus) fullButton.focus({ preventScroll: true });
    }

    function celebrateCompletion() {
      if (reduced.matches) return;
      dialog.dataset.justCompleted = "";
      const colors = ["#b33826", "#e75b47", "#eeaa37", "#eacb77", "#fff5df", "#343434"];
      for (let i = 0; i < 20; i++) {
        const ribbon = node("span");
        const angle = (i / 20) * Math.PI * 2;
        ribbon.style.setProperty("--x", Math.cos(angle) * (55 + (i % 4) * 24) + "px");
        ribbon.style.setProperty("--y", Math.sin(angle) * (42 + (i % 5) * 16) + "px");
        ribbon.style.setProperty("--spin", (i % 2 ? 1 : -1) * (166 + i * 17) + "deg");
        ribbon.style.setProperty("--color", colors[i % colors.length]);
        confetti.append(ribbon);
      }
    }

    function svgGroup() {
      return document.createElementNS("http://www.w3.org/2000/svg", "g");
    }

    const node = (tag, label) => {
      const element = document.createElement(tag);
      if (label) element.textContent = label;
      return element;
    };
    const svg = (tag, attributes) => {
      const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
      for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
      return element;
    };
    const button = (label, callback) => {
      const element = node("button", label);
      element.type = "button";
      element.addEventListener("click", callback);
      return element;
    };
    const count = id => {
      const tiles = window.riddleData[id].tiles;
      const collected = tiles.filter(tile => found.has(tile.key));
      const mapped = collected.map(tile => geo.tiles[tile.key]).filter(record =>
        record?.routeId === id && record.locationStatus === "verified" &&
        Number.isFinite(record.lng) && Number.isFinite(record.lat) &&
        Math.abs(record.lng) <= 180 && Math.abs(record.lat) <= 90);
      return { tiles, collected, mapped, complete: collected.length === tiles.length };
    };
    const coordinatesLabel = record => `${record.lat.toFixed(6)}°N, ${record.lng.toFixed(6)}°E`;
    function mercator(lng, lat) {
      const sine = Math.sin(lat * Math.PI / 180);
      return [world * (lng + 180) / 360, world * (.5 - Math.log((1 + sine) / (1 - sine)) / (4 * Math.PI))];
    }
    function glyph(record, fallback) {
      if (!record?.tileImage) return node("strong", fallback);
      const image = node("img");
      image.src = record.tileImage;
      image.alt = `原字片：${fallback}`;
      image.addEventListener("error", () => image.replaceWith(node("strong", fallback)), { once: true });
      return image;
    }
    function pointLabel(record) {
      return record?.sign || record?.street || "来源位置待校对";
    }

    function dismissDetail() {
      delete dialog.dataset.fullDetail;
      detail.hidden = true;
      detail.replaceChildren();
      list.querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed", "false");
      canvas.querySelector(".geo-point[data-selected]")?.removeAttribute("data-selected");
      restoreDetail?.focus({ preventScroll: true });
    }

    function showDetail(tile, focus = true) {
      if (!found.has(tile.key)) return;
      if (dialog.hasAttribute("data-full-map")) dialog.dataset.fullDetail = "";
      const record = geo.tiles[tile.key];
      restoreDetail = document.activeElement;
      for (const item of list.querySelectorAll("[data-key]")) {
        item.setAttribute("aria-pressed", String(item.dataset.key === tile.key));
      }
      canvas.querySelector(".geo-point[data-selected]")?.removeAttribute("data-selected");
      markers.get(tile.key)?.setAttribute("data-selected", "");
      const heading = node("div");
      heading.className = "geo-detail-heading";
      const identity = node("div");
      identity.append(node("h3", pointLabel(record)));
      heading.append(glyph(record, tile.c), identity);
      const back = button("收起线索", dismissDetail);
      back.className = "geo-detail-dismiss";
      detail.replaceChildren(back, heading);
      if (record?.locationStatus === "verified") {
        const pointLink = node("a", `采集坐标：${coordinatesLabel(record)}`);
        pointLink.href = `https://www.openstreetmap.org/?mlat=${record.lat}&mlon=${record.lng}#map=19/${record.lat}/${record.lng}`;
        pointLink.target = "_blank";
        pointLink.rel = "noopener";
        identity.append(pointLink);
        const photos = node("div");
        photos.className = "geo-detail-photos";
        detail.append(photos);
        for (const [src, name] of [[record.photoImage, "原始街头照片"], [record.cropImage, "来源招牌切片"]]) {
          if (!src) {
            photos.append(node("p", `${name}暂缺`));
            continue;
          }
          const image = node("img");
          image.src = src;
          image.alt = name;
          image.addEventListener("error", () => image.replaceWith(node("p", `${name}暂无法加载`)), { once: true });
          photos.append(image);
        }
      } else detail.append(node("p", "位置待校对"));
      if (tile.h) detail.append(node("p", `你找到的线索：${tile.h}`));
      detail.hidden = false;
      if (focus) back.focus({ preventScroll: true });
      if (focus && matchMedia("(max-width: 700px)").matches) detail.scrollIntoView({ block: "nearest" });
    }

    function setView() {
      if (!dialog.open || !viewport) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const aspect = rect.width / rect.height;
      const width = viewport.width * Math.max(1, aspect);
      const height = viewport.height * Math.max(1, 1 / aspect);
      const x = viewport.x + (viewport.width - width) / 2;
      const y = viewport.y + (viewport.height - height) / 2;
      canvas.setAttribute("viewBox", [x, y, width, height].join(" "));
      const pixelsPerUnit = rect.width / width;
      const markerWidth = Math.min(60, Math.max(36, 49 / Math.sqrt(pixelsPerUnit)));
      canvas.style.setProperty("--geo-point-scale", markerWidth / (pixelsPerUnit * 54));

      const z = Math.max(12, Math.min(19, Math.round(18 + Math.log2(rect.width / width))));
      const size = world / 2 ** z;
      const left = Math.floor((anchor[0] + x) / size);
      const right = Math.ceil((anchor[0] + x + width) / size);
      const top = Math.floor((anchor[1] + y) / size);
      const bottom = Math.ceil((anchor[1] + y + height) / size);
      const remaining = new Map([...basemap.children].map(image => [image.dataset.key, image]));
      for (let row = top; row < bottom; row++) for (let column = left; column < right; column++) {
        const key = `${z}/${column}/${row}`;
        if (remaining.delete(key)) continue;
        const image = svg("image", {
          x: column * size - anchor[0], y: row * size - anchor[1], width: size + .01, height: size + .01
        });
        image.dataset.key = key;
        image.addEventListener("load", () => {
          image.dataset.loaded = "";
          mapError.hidden = true;
        }, { once: true });
        image.addEventListener("error", () => {
          if (image.isConnected && !basemap.querySelector("[data-loaded]")) mapError.hidden = false;
        }, { once: true });
        image.setAttribute("href", tileUrl.replace("{z}", z).replace("{x}", column).replace("{y}", row));
        basemap.append(image);
      }
      for (const image of remaining.values()) image.remove();
    }

    function renderMap(id, mapped, tiles, complete) {
      const points = Object.values(geo.tiles).filter(record => record.routeId === id &&
        record.locationStatus === "verified" && Number.isFinite(record.lng) && Number.isFinite(record.lat));
      anchor = points.length ? mercator(points[0].lng, points[0].lat) : mercator(112.969, 28.205);
      const project = (lng, lat) => mercator(lng, lat).map((value, i) => value - anchor[i]);
      const coordinates = points.length ? points.map(record => project(record.lng, record.lat)) : [[0, 0]];
      const xs = coordinates.map(point => point[0]), ys = coordinates.map(point => point[1]);
      const span = Math.max(300, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * 1.35;
      initial = { x: (Math.min(...xs) + Math.max(...xs) - span) / 2,
        y: (Math.min(...ys) + Math.max(...ys) - span) / 2, width: span, height: span };
      viewport = { ...initial };
      basemap.replaceChildren();
      basemap.setAttribute("aria-hidden", "true");
      mapError.hidden = true;
      canvas.replaceChildren(basemap);
      markers.clear();
      const groups = new Map();
      for (const record of mapped) {
        const key = `${record.lng},${record.lat}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(record);
      }
      if (complete && groups.size > 1) {
        const points = [...groups.values()].map(([record]) => project(record.lng, record.lat));
        points.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
        const trail = [points.shift()];
        while (points.length) {
          const [x, y] = trail.at(-1);
          let nearest = 0;
          let distance = Infinity;
          points.forEach(([px, py], index) => {
            const nextDistance = (x - px) ** 2 + (y - py) ** 2;
            if (nextDistance < distance) {
              distance = nextDistance;
              nearest = index;
            }
          });
          trail.push(points.splice(nearest, 1)[0]);
        }
        canvas.append(svg("polyline", { points: trail.map(point => point.join(",")).join(" "), class: "geo-completion-trail", "aria-label": "已收集字点连线" }));
      }
      for (const group of groups.values()) {
        const [first] = group;
        const [x, y] = project(first.lng, first.lat);
        const label = group.length === 1 ? `查看「${first.text}」来源` : `展开该采集位置的 ${group.length} 个字`;
        const marker = svg("g", { class: "geo-point", transform: `translate(${x} ${y})`, tabindex: "0", role: "button", "aria-label": label });
        const magnitude = svg("g", { class: "geo-pin-size" });
        const box = svg("foreignObject", { x: -27, y: -32, width: 58, height: 62 });
        const art = node("div");
        art.className = "geo-pin-art";
        const clueCard = node("span");
        clueCard.className = "geo-pin-clue";
        const logo = node("img");
        logo.src = "../opening/assets/logo-red.png";
        logo.alt = "";
        const tileFor = record => tiles.find(tile => tile.key === record.tileKey);
        clueCard.append(logo, node("span", tileFor(first).h));
        const front = node("span");
        front.className = "geo-pin-front";
        front.append(glyph(first, first.text));
        art.append(clueCard, front);
        if (group.length > 1) {
          const number = node("span", String(group.length));
          number.className = "geo-pin-count";
          art.append(number);
        }
        box.append(art);
        magnitude.append(box);
        marker.append(magnitude);
        const activate = () => {
          if (group.length === 1) {
            showDetail(tileFor(first));
            return;
          }
          restoreDetail = marker;
          if (dialog.hasAttribute("data-full-map")) dialog.dataset.fullDetail = "";
          const back = button("返回地图", dismissDetail);
          detail.replaceChildren(back, node("h3", "同一采集位置"));
          for (const record of group) {
            detail.append(button(`「${record.text}」的来源`, () => {
              showDetail(tileFor(record));
              restoreDetail = marker;
            }));
          }
          detail.hidden = false;
          back.focus();
        };
        marker.addEventListener("click", activate);
        marker.addEventListener("keydown", event => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            activate();
          }
        });
        for (const record of group) markers.set(record.tileKey, marker);
        canvas.append(marker);
      }
      setView();
    }

    function open(id, mode, tile, focus = document.activeElement) {
      const route = geo.routes[id];
      if (!route) return;
      const { tiles, collected, mapped, complete } = count(id);
      const actualMode = mode === "collection" && complete ? "complete" : mode;
      dialog.dataset.mode = actualMode;
      dialog.querySelector("#geo-title").textContent = route.title;
      cover.src = "../album/assets/" + id + ".jpg";
      stamp.hidden = actualMode !== "complete";
      dialog.querySelector(".geo-mode").textContent = {
        collection: "我的字图", complete: "我的字图", landing: "文字归位"
      }[actualMode];
      const pending = collected.length - mapped.length;
      dialog.querySelector(".geo-progress").textContent = `已收集 ${collected.length}/${tiles.length}${pending ? ` · 待校对 ${pending}` : ""}`;
      dialog.querySelector(".geo-guide").textContent = mode === "landing"
        ? (mapped.some(record => record.tileKey === tile.key) ? `「${tile.c}」已收集 · 已归位` : `「${tile.c}」已收集，位置待校对`)
        : (collected.length ? "" : "找到第一个字，它就会回到地图上的真实位置。");
      fullButton.hidden = mode === "landing";
      landingCard.replaceChildren();
      landingCard.hidden = true;
      detail.hidden = true;
      detail.replaceChildren();
      list.replaceChildren();
      list.style.setProperty("--geo-glyph-count", collected.length || 1);
      const mappedKeys = new Set(mapped.map(record => record.tileKey));
      if (mode !== "landing") for (const item of collected) {
        const row = node("li");
        const record = geo.tiles[item.key];
        const control = button("", () => showDetail(item));
        control.append(glyph(record, item.c));
        control.dataset.key = item.key;
        control.setAttribute("aria-label", `「${item.c}」· ${pointLabel(record)}`);
        control.setAttribute("aria-pressed", "false");
        if (!mappedKeys.has(item.key)) control.append(node("small", "位置待校对"));
        row.append(control);
        list.append(row);
      }
      const page = new URLSearchParams(location.search);
      mapExit.hidden = actualMode === "complete" || page.get("from") !== "album";
      completeActions.hidden = actualMode !== "complete";
      if (actualMode === "complete") {
        const modes = ["similarity", "contrast", "unknown"];
        const modeKey = "xiangjiang2035.completion-mode." + id;
        let exploration = page.get("mode");
        try {
          if (page.get("from") === "explore" && modes.includes(exploration)) localStorage.setItem(modeKey, exploration);
          if (!exploration && page.get("from") === "album") exploration = localStorage.getItem(modeKey);
        } catch { /* The exploration mode may still be available in the URL. */ }
        const archive = new URLSearchParams({ discover: id, mode: modes.includes(exploration) ? exploration : "free" });
        const discover = completeActions.querySelector(".geo-discover");
        discover.href = "../album/index.html#" + archive;
        discover.onclick = event => {
          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          window.albumImpressions.open(archive, { content: document.body, geo, found, complete: routeId => count(routeId).complete }, true);
        };
      }
      mapExit.href = exitLink.href;
      mapExit.textContent = exitLink.textContent;
      renderMap(id, mapped, tiles, actualMode === "complete");
      if (!dialog.open) {
        restoreFocus = focus;
        dialog.showModal();
      }
      setView();
      if (mode !== "landing" && (tile || collected.length)) {
        const marker = tile && markers.get(tile.key);
        if (marker && (actualMode !== "complete" || new URLSearchParams(location.search).has("tile"))) {
          const point = marker.transform.baseVal.getItem(0).matrix;
          zoom(.64, point.e, point.f);
          viewport.x = point.e - viewport.width / 2;
          viewport.y = point.f - viewport.height / 2;
          setView();
        }
        showDetail(tile || collected[0], Boolean(tile));
      }
    }

    function close() {
      if (landing) {
        for (const animation of landing.animations) animation.cancel();
        landing.flight?.remove();
        landing = null;
      }
      if (!dialog.open) return;
      dialog.close();
      setFullMap(false, false);
      delete dialog.dataset.justCompleted;
      confetti.replaceChildren();
      restoreFocus?.focus({ preventScroll: true });
    }

    async function onTileCollected(id, tile, origin, focus) {
      if (!geo.routes[id]) return;
      open(id, "landing", tile, focus);
      const run = { animations: [] };
      landing = run;
      const play = (element, frames, duration) => {
        const motion = element.animate(frames, { duration, fill: "both", easing: "ease-in-out" });
        run.animations.push(motion);
        return motion.finished.catch(() => {});
      };
      await play(dialog, { opacity: [0, 1] }, reduced.matches ? 1 : 310);
      if (landing !== run) return;
      const target = markers.get(tile.key);
      const record = geo.tiles[tile.key];
      if (target && origin && record.tileImage && !reduced.matches) {
        const end = target.getBoundingClientRect();
        const image = node("img");
        image.className = "geo-flight";
        image.src = record.tileImage;
        image.alt = "";
        Object.assign(image.style, { left: origin.left + "px", top: origin.top + "px", width: origin.width + "px", height: origin.height + "px", transformOrigin: "top left" });
        run.flight = image;
        dialog.append(image);
        target.style.opacity = "0";
        await play(image, { transform: ["none", `translate(${end.left - origin.left}px,${end.top - origin.top}px) scale(${end.width / origin.width},${end.height / origin.height})`] }, 820);
        image.remove();
        target.style.opacity = "";
        if (landing !== run) return;
        await play(target, { opacity: [.45, 1] }, 380);
      }
      if (landing !== run) return;
      landingCard.append(glyph(record, tile.c), node("strong", pointLabel(record)));
      if (target) landingCard.append(node("small", `采集坐标 ${coordinatesLabel(record)}`));
      landingCard.hidden = false;
      const complete = count(id).complete;
      if (!complete) await play(dialog, { opacity: [1, 1, 1, 1, 0] }, reduced.matches ? 1250 : 1900);
      if (landing !== run) return;
      for (const animation of run.animations) animation.cancel();
      landing = null;
      if (complete) {
        open(id, "complete", tile);
        celebrateCompletion();
      }
      else close();
    }

    function zoom(factor, x = viewport.x + viewport.width / 2, y = viewport.y + viewport.height / 2) {
      const width = Math.max(initial.width / 8, Math.min(initial.width * 3, viewport.width * factor));
      const ratio = width / viewport.width;
      viewport = { x: x - (x - viewport.x) * ratio, y: y - (y - viewport.y) * ratio, width, height: width };
      setView();
    }
    function pan(x, y) {
      viewport.x += x;
      viewport.y += y;
      setView();
    }
    for (const control of dialog.querySelectorAll("[data-geo-close]")) control.addEventListener("click", close);
    fullButton.addEventListener("click", () => setFullMap(!dialog.hasAttribute("data-full-map")));
    function back() {
      if (dialog.hasAttribute("data-full-map")) {
        if (dialog.hasAttribute("data-full-detail")) dismissDetail();
        else setFullMap(false);
      } else if (!detail.hidden) dismissDetail();
      else close();
    }
    dialog.addEventListener("keydown", event => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      back();
    });
    dialog.addEventListener("cancel", event => {
      event.preventDefault();
      back();
    });
    new ResizeObserver(setView).observe(canvas);
    dialog.querySelector("[data-geo-reset]").addEventListener("click", () => { viewport = { ...initial }; setView(); });
    for (const control of dialog.querySelectorAll("[data-geo-zoom]")) {
      control.addEventListener("click", () => zoom(control.dataset.geoZoom === "1" ? .8 : 1.25));
    }
    canvas.addEventListener("wheel", event => {
      event.preventDefault();
      const matrix = canvas.getScreenCTM();
      const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
      zoom(event.deltaY < 0 ? .84 : 1.19, point.x, point.y);
    }, { passive: false });
    canvas.addEventListener("pointerdown", event => {
      if (event.button !== 0 || event.target.closest(".geo-point")) return;
      drag = { x: event.clientX, y: event.clientY, id: event.pointerId, moved: false };
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove", event => {
      if (drag?.id !== event.pointerId) return;
      if (!drag.moved && Math.hypot(drag.x - event.clientX, drag.y - event.clientY) < 6) return;
      drag.moved = true;
      const scale = canvas.getScreenCTM().a;
      pan((drag.x - event.clientX) / scale, (drag.y - event.clientY) / scale);
      Object.assign(drag, { x: event.clientX, y: event.clientY });
    });
    canvas.addEventListener("pointerup", event => {
      if (drag?.id !== event.pointerId || drag.moved || fullButton.hidden || dialog.hasAttribute("data-full-map")) return;
      setFullMap(true);
    });
    canvas.addEventListener("lostpointercapture", () => { drag = null; });
    canvas.addEventListener("keydown", event => {
      if (event.target !== canvas) return;
      if (event.key === "Enter" && !fullButton.hidden) {
        event.preventDefault();
        fullButton.click();
        return;
      }
      const step = viewport.width / 8;
      const offsets = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (Object.hasOwn(offsets, event.key)) pan(...offsets[event.key]);
      else if (event.key === "+" || event.key === "=") zoom(.8);
      else if (event.key === "-") zoom(1.25);
      else return;
      event.preventDefault();
    });
    return { open, close, count, onTileCollected, get active() { return dialog.open; } };
  };
})();
