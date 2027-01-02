(() => {
  "use strict";

  window.createRiddleGeoMap = function (found, exitLink) {
    const geo = window.riddleGeoData;
    const dialog = document.querySelector(".geo-dialog");
    const canvas = dialog.querySelector(".geo-canvas");
    const closeButton = dialog.querySelector("[data-geo-close]");
    const list = dialog.querySelector(".geo-list");
    const detail = dialog.querySelector(".geo-detail");
    const landingCard = dialog.querySelector(".geo-landing-card");
    const mapError = dialog.querySelector(".geo-map-error");
    const mapExit = dialog.querySelector(".geo-exit");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const markers = new Map();
    const tileUrl = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
    const world = 256 * 2 ** 18;
    const basemap = svgGroup();
    let restoreFocus, restoreDetail, viewport, initial, drag, landing, anchor;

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
      detail.hidden = true;
      detail.replaceChildren();
      restoreDetail?.focus({ preventScroll: true });
    }

    function showDetail(tile) {
      if (!found.has(tile.key)) return;
      const record = geo.tiles[tile.key];
      restoreDetail = document.activeElement;
      const back = button("返回地图", dismissDetail);
      detail.replaceChildren(back, node("h3", `「${tile.c}」 · 已收集`));
      if (record?.locationStatus === "verified") {
        detail.append(glyph(record, tile.c), node("h3", pointLabel(record)));
        detail.append(node("p", `采集坐标 ${coordinatesLabel(record)}`));
        const pointLink = node("a", "在 OpenStreetMap 查看采集点 ↗");
        pointLink.href = `https://www.openstreetmap.org/?mlat=${record.lat}&mlon=${record.lng}#map=19/${record.lat}/${record.lng}`;
        pointLink.target = "_blank";
        pointLink.rel = "noopener";
        detail.append(pointLink);
        if (record.coordinateSource) detail.append(node("p", record.coordinateSource));
        for (const [src, name] of [[record.photoImage, "原始街头照片"], [record.cropImage, "来源招牌切片"]]) {
          if (!src) {
            detail.append(node("p", `${name}暂缺`));
            continue;
          }
          const image = node("img");
          image.src = src;
          image.alt = name;
          image.addEventListener("error", () => image.replaceWith(node("p", `${name}暂无法加载`)), { once: true });
          detail.append(image);
        }
      } else detail.append(node("p", "位置待校对"));
      if (tile.h) detail.append(node("p", `你找到的线索 · ${tile.h}`));
      detail.hidden = false;
      back.focus();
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

    function renderMap(id, mapped, tiles) {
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
      const size = span / 19;
      for (const group of groups.values()) {
        const [first] = group;
        const [x, y] = project(first.lng, first.lat);
        const label = group.length === 1 ? `查看「${first.text}」来源` : `展开该采集位置的 ${group.length} 个字`;
        const marker = svg("g", { class: "geo-point", transform: `translate(${x} ${y})`, tabindex: "0", role: "button", "aria-label": label });
        marker.append(svg("circle", { r: size / 7 }));
        const face = { x: -size / 2, y: -size / 2, width: size, height: size };
        marker.append(svg("rect", { ...face, rx: size / 6 }));
        if (group.length === 1 && first.tileImage) {
          const image = svg("image", { ...face, href: first.tileImage });
          marker.append(image);
          image.addEventListener("error", () => {
            image.remove();
            const fallback = svg("text", { "font-size": size * .55 });
            fallback.textContent = first.text;
            marker.append(fallback);
          }, { once: true });
        } else {
          const text = svg("text", { "font-size": size * .55 });
          text.textContent = group.length === 1 ? first.text : group.length;
          marker.append(text);
        }
        const activate = () => {
          const tileFor = record => tiles.find(tile => tile.key === record.tileKey);
          if (group.length === 1) {
            showDetail(tileFor(first));
            return;
          }
          restoreDetail = marker;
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
      dialog.querySelector(".geo-mode").textContent = {
        route: "街区地图", collection: "我的字图", complete: "完成本次街区探索", landing: "文字归位"
      }[actualMode];
      const pending = collected.length - mapped.length;
      dialog.querySelector(".geo-progress").textContent = `已收集 ${collected.length}/${tiles.length} · 已归位 ${mapped.length}/${tiles.length}${pending ? ` · 待校对 ${pending}` : ""}`;
      dialog.querySelector(".geo-guide").textContent = mode === "landing"
        ? (mapped.some(record => record.tileKey === tile.key) ? `「${tile.c}」已收集 · 已归位` : `「${tile.c}」已收集，位置待校对`)
        : (collected.length ? "点选已收集的字，查看它在街头的来源。" : "找到第一个字，它就会回到地图上的真实位置。");
      landingCard.replaceChildren();
      landingCard.hidden = true;
      detail.hidden = true;
      detail.replaceChildren();
      list.replaceChildren();
      const mappedKeys = new Set(mapped.map(record => record.tileKey));
      if (mode !== "landing") for (const item of collected) {
        const row = node("li");
        const record = geo.tiles[item.key];
        const control = button("", () => showDetail(item));
        control.append(glyph(record, item.c), node("span", pointLabel(record)));
        if (!mappedKeys.has(item.key)) control.append(node("small", "位置待校对"));
        row.append(control);
        list.append(row);
      }
      mapExit.hidden = actualMode !== "complete";
      mapExit.href = exitLink.href;
      mapExit.textContent = exitLink.textContent;
      renderMap(id, mapped, tiles);
      if (!dialog.open) {
        restoreFocus = focus;
        dialog.showModal();
      }
      setView();
      if (tile && mode !== "landing") {
        const marker = markers.get(tile.key);
        if (marker) {
          const point = marker.transform.baseVal.getItem(0).matrix;
          zoom(.64, point.e, point.f);
        }
        showDetail(tile);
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
      if (complete) open(id, "complete", tile);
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
    closeButton.addEventListener("click", close);
    dialog.addEventListener("keydown", event => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      if (!detail.hidden) dismissDetail();
      else close();
    });
    dialog.addEventListener("cancel", event => {
      event.preventDefault();
      if (!detail.hidden) dismissDetail();
      else close();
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
      drag = { x: event.clientX, y: event.clientY, id: event.pointerId };
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove", event => {
      if (drag?.id !== event.pointerId) return;
      const scale = canvas.getScreenCTM().a;
      pan((drag.x - event.clientX) / scale, (drag.y - event.clientY) / scale);
      Object.assign(drag, { x: event.clientX, y: event.clientY });
    });
    canvas.addEventListener("lostpointercapture", () => { drag = null; });
    canvas.addEventListener("keydown", event => {
      if (event.target !== canvas) return;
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
