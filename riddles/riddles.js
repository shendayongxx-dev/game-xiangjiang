(() => {
  "use strict";

  const W = 1806;
  const H = 1016;
  const paper = { x: 675, y: 267, w: 474, h: 430 };
  const center = { x: paper.x + paper.w / 2, y: paper.y + paper.h / 2 };
  const labels = {
    "006": "潮宗街 · 寿星街—连升街",
    "007": "潮宗街 · 历史文化街区",
    "008": "油脂厂1936",
    "009": "北辰荟 · 紫凤路",
  };
  const data = window.riddleData;
  const papers = data["981"].layers;
  const stage = document.querySelector("#stage");
  const viewport = document.querySelector("#viewport");
  const poster = document.querySelector("#poster");
  const targets = document.querySelector("#tiles");
  const backgrounds = document.querySelector("#backgrounds");
  const foregrounds = document.querySelector("#foregrounds");
  const dim = document.querySelector("#dim");
  const motion = document.querySelector("#motion");
  const status = document.querySelector("#status");
  const squareExit = document.querySelector("#square-exit");
  const progress = document.querySelector("#progress");
  const ribbons = document.querySelector("#ribbons");
  const storageKey = "xiangjiang2035.collected.v1";
  const validKeys = new Set(Object.values(data).flatMap(page => (page.tiles ?? []).map(tile => tile.key)));
  const found = new Set();
  const storageWarning = "本次收集仍可继续，刷新后可能无法保留。";
  let storageUnavailable = false;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    if (Array.isArray(saved)) for (const key of saved) if (validKeys.has(key)) found.add(key);
  } catch {
    storageUnavailable = true;
  }
  const images = new Map();
  const geoEntries = document.querySelector(".geo-entries");
  const geoMap = window.riddleGeoData && window.createRiddleGeoMap?.(found, squareExit);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const supportsHover = matchMedia("(hover: hover)");
  const ease = "cubic-bezier(.22,.61,.36,1)";
  let current;
  let presented;
  let scene;
  let roll;
  let active;
  let hovered;
  let generation = 0;
  let initialMap = new URLSearchParams(location.search).get("view") === "map";
  let deferredPoster;

  function showProgress(page, flashKey) {
    const tiles = [...data[page].tiles].sort((a, b) => a.key.localeCompare(b.key));
    const total = tiles.length;
    const leftCount = page === "008" ? 9 : Math.ceil(total / 2);
    const groups = [tiles.slice(0, leftCount), tiles.slice(leftCount)];
    let lit = 0;
    const dots = groups.flatMap((group, side) => group.map((tile, index) => {
      const dot = document.createElement("span");
      dot.className = "progress-dot";
      dot.dataset.tileProgress = tile.key;
      dot.setAttribute("aria-hidden", "true");
      const firstY = page === "008" ? (side ? 417 : 356) : (H - 22 - 36 * (group.length - 1)) / 2;
      setBox(dot, side ? 1730 : 40, firstY + 36 * index, 22, 22);
      if (found.has(tile.key)) {
        dot.dataset.found = "";
        lit++;
      }
      return dot;
    }));
    progress.replaceChildren(...dots);
    progress.setAttribute("aria-valuemax", total);
    progress.setAttribute("aria-valuenow", lit);
    progress.setAttribute("aria-valuetext", lit === total ? `已完成，收集 ${total} 个字` : `已收集 ${lit} / ${total} 个字`);
    geoEntries.querySelector('[data-geo-open="collection"]').textContent =
      `我的字图 ${lit}/${total}`;
    const flash = dots.find(dot => dot.dataset.tileProgress === flashKey);
    if (flash) animate(flash, { opacity: [.45, 1], transform: ["scale(.78)", "scale(1)"] }, 330);
  }

  function imageFor(src) {
    if (!images.has(src)) {
      const image = new Image();
      const ready = new Promise((resolve, reject) => {
        image.addEventListener("load", () => resolve(image), { once: true });
        image.addEventListener("error", () => reject(new Error(src)), { once: true });
      });
      image.src = src;
      images.set(src, { image, ready });
    }
    return images.get(src);
  }

  function setBox(node, x, y, w, h) {
    Object.assign(node.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" });
  }

  function matrix(layer, dx = 0, dy = 0) {
    const [[a, c, e], [b, d, f]] = layer.m;
    return [a, b, c, d, e + dx, f + dy];
  }

  function color([r, g, b, a]) {
    return `rgba(${r * 255}, ${g * 255}, ${b * 255}, ${a})`;
  }

  function drawLayer(context, layer) {
    if (layer.asset) {
      context.drawImage(images.get(layer.asset).image, ...layer.box);
    } else if (layer.paint) {
      context.save();
      context.transform(...matrix(layer));
      context.fillStyle = color(layer.paint);
      context.fillRect(0, 0, layer.w, layer.h);
      context.restore();
    }
  }

  function drawForeground(view, tile) {
    const hidden = new Set(tile?.layers.map(layer => layer.id));
    view.context.clearRect(0, 0, W, H);
    for (const layer of view.layers) {
      if (!hidden.has(layer.id)) drawLayer(view.context, layer);
    }
  }

  function createScene(page) {
    const [texture, ...layers] = data[page].layers;
    const backdrop = document.createElement("div");
    backdrop.className = "backdrop";
    const image = document.createElement("img");
    image.alt = "";
    image.src = texture.asset;
    const light = document.createElement("div");
    light.className = "scan-light";
    backdrop.append(image, light);
    const front = document.createElement("canvas");
    front.className = "foreground";
    front.width = W;
    front.height = H;
    const view = { page, backdrop, texture: images.get(texture.asset).image, front, layers, context: front.getContext("2d") };
    drawForeground(view);
    return view;
  }

  function finishRoll(transition) {
    if (roll !== transition) return;
    roll = null;
    cancelAnimationFrame(transition.frame);
    transition.canvas.remove();
    transition.previous.backdrop.remove();
    transition.previous.front.remove();
    transition.next.front.hidden = false;
    transition.resolve();
  }

  function renderGlobe(transition, t) {
    const { context, canvas, previous, next, direction } = transition;
    const { width, height } = canvas;
    // Undo the photographed strips' vertical bow before mapping them to the visible globe.
    const bow = x => 1 - .32 * x * x;
    const lens = x => Math.asin(.98 * x) / Math.asin(.98);
    const unbend = x => Math.sin(x * Math.asin(.98)) / .98;
    const turn = t * t * (3 - 2 * t);
    const edgeCrop = Math.sin(Math.PI * turn) * .43;
    const slice = 3;
    const drawStrip = (image, u, x, targetHeight, opacity) => {
      const sourceX = unbend(Math.max(-1, Math.min(1, 2 * u - 1)) * (1 - edgeCrop));
      const sourceHeight = image.naturalHeight * bow(sourceX);
      const column = (sourceX + 1) * .5 * (image.naturalWidth - 6);
      context.globalAlpha = opacity;
      context.drawImage(image, column, (image.naturalHeight - sourceHeight) / 2, 6, sourceHeight,
        x, (height - targetHeight) / 2, slice, targetHeight);
    };

    context.fillStyle = "#000";
    context.fillRect(0, 0, width, height);
    for (let x = 0; x < width; x += slice) {
      const nx = 2 * (x + slice / 2) / width - 1;
      const longitude = (lens(nx) + 1) / 2 + direction * turn;
      const join = direction > 0 ? 1 : 0;
      const fromJoin = (longitude - join) * direction;
      const targetHeight = height * bow(nx);
      const blend = Math.min(1, Math.max(0, (fromJoin + .026) / .052));
      if (blend < 1) drawStrip(previous.texture, longitude, x, targetHeight, 1);
      if (blend > 0) drawStrip(next.texture, longitude - direction, x, targetHeight, blend);
    }
    context.globalAlpha = 1;
    context.fillStyle = transition.edgeShade;
    context.fillRect(0, 0, width, height);
  }

  async function presentScene(next) {
    if (roll) finishRoll(roll);
    const previous = scene;
    scene = next;
    backgrounds.append(next.backdrop);
    foregrounds.append(next.front);
    poster.hidden = true;
    if (!previous || reducedMotion.matches) {
      previous?.backdrop.remove();
      previous?.front.remove();
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 675;
    canvas.className = "globe-roll";
    const context = canvas.getContext("2d", { alpha: false });
    const edgeShade = context.createLinearGradient(0, 0, canvas.width, 0);
    for (const [offset, alpha] of [[0, .7], [.12, .22], [.28, 0], [.72, 0], [.88, .22], [1, .7]]) {
      edgeShade.addColorStop(offset, `rgba(0, 0, 0, ${alpha})`);
    }
    next.front.hidden = true;
    backgrounds.append(canvas);
    await new Promise(resolve => {
      const transition = {
        previous, next, canvas, context, edgeShade, direction: next.page > previous.page ? 1 : -1, resolve,
      };
      roll = transition;
      const start = performance.now();
      const draw = now => {
        const t = Math.min(1, (now - start) / 1150);
        if (t >= 1) {
          finishRoll(transition);
          return;
        }
        if (t >= .5) {
          previous.front.hidden = true;
          next.front.hidden = false;
        }
        renderGlobe(transition, t);
        transition.frame = requestAnimationFrame(draw);
      };
      renderGlobe(transition, 0);
      transition.frame = requestAnimationFrame(draw);
    });
  }

  function layerImage(layer, parent, dx, dy) {
    const img = document.createElement("img");
    img.src = layer.asset;
    img.alt = "";
    img.draggable = false;
    const [x, y, w, h] = layer.box;
    setBox(img, x + dx, y + dy, w, h);
    parent.append(img);
    return img;
  }

  function drawBack(back, clue) {
    for (const layer of papers.slice(1)) {
      if (layer.asset) {
        layerImage(layer, back, -paper.x, -paper.y).className = "clue-logo";
        continue;
      }
      const isClue = !layer.paint;
      const element = document.createElement(isClue ? "p" : "div");
      setBox(element, 0, 0, layer.w, layer.h);
      element.style.transform = `matrix(${matrix(layer, -paper.x, -paper.y - (isClue && clue.length > 52 ? 12 : 0))})`;
      if (isClue) {
        element.className = "clue";
        element.id = "current-clue";
        element.textContent = clue;
      } else {
        element.className = "paper-art";
        element.style.setProperty("--paper", color(layer.paint));
        element.setAttribute("aria-hidden", "true");
        const clickShield = document.createElement("div");
        clickShield.className = "card-target";
        setBox(clickShield, 0, 0, layer.w, layer.h);
        clickShield.style.transform = element.style.transform;
        back.append(clickShield);
      }
      back.append(element);
    }
  }

  function createSheet(tile, includeBack) {
    const sheet = document.createElement("div");
    const turn = document.createElement("div");
    const front = document.createElement("div");
    sheet.className = "sheet";
    turn.className = "turn";
    front.className = "face front";
    setBox(sheet, center.x - paper.w / 2, center.y - paper.h / 2, paper.w, paper.h);
    for (const layer of tile.layers) {
      layerImage(layer, front, paper.w / 2 - tile.x, paper.h / 2 - tile.y);
    }
    front.setAttribute("aria-hidden", "true");
    turn.append(front);
    sheet.append(turn);
    let back;
    if (includeBack) {
      back = document.createElement("div");
      back.className = "face back";
      back.setAttribute("aria-label", `${tile.c}的提示`);
      back.setAttribute("aria-describedby", "current-clue");
      back.tabIndex = -1;
      drawBack(back, tile.h);
      const logo = document.createElement("img");
      logo.src = "layers/collection-logo.png";
      logo.alt = "字造长沙 · 湘江2035";
      logo.hidden = true;
      logo.className = "result-logo";
      setBox(logo, 757 - paper.x, 336 - paper.y, 306, 306);
      back.append(logo);
      turn.append(back);
    }
    return { sheet, turn, front, back };
  }

  function origin(tile) {
    return `translate(${tile.x - center.x}px, ${tile.y - center.y}px)`;
  }

  function animate(node, keys, duration, easing = ease) {
    return node.animate(keys, { duration: reducedMotion.matches ? 1 : duration, easing, fill: "both" });
  }

  function actionButton(label, asset) {
    const button = document.createElement("button");
    button.type = "button";
    const icon = document.createElement("span");
    icon.className = "action-icon";
    const image = document.createElement("img");
    image.src = `layers/${asset}`;
    image.alt = "";
    icon.append(image);
    button.append(icon, document.createTextNode(label));
    return button;
  }

  function attachActions(opening) {
    const actions = document.createElement("div");
    actions.className = "collect-actions";
    const collected = found.has(opening.tile.key);
    const camera = actionButton(collected ? "已收集" : "拍照收集", "camera-icon.png");
    camera.disabled = collected;
    camera.dataset.action = "collect";
    camera.addEventListener("click", () => collect(opening));
    const notes = actionButton("查看留言", "message-icon.png");
    notes.dataset.action = "messages";
    notes.setAttribute("aria-expanded", "false");
    notes.setAttribute("aria-controls", "card-messages");
    const messages = document.createElement("section");
    messages.id = "card-messages";
    messages.className = "card-messages";
    messages.setAttribute("aria-label", `「${opening.tile.c}」的留言`);
    messages.hidden = true;
    const empty = document.createElement("p");
    empty.textContent = "暂无留言";
    messages.append(empty);
    notes.addEventListener("click", () => {
      messages.hidden = !messages.hidden;
      notes.setAttribute("aria-expanded", String(!messages.hidden));
    });
    actions.append(camera, notes);
    if (collected && geoMap) {
      const source = actionButton("查看来源", "camera-icon.png");
      source.addEventListener("click", () => geoMap.open(current, "collection", opening.tile));
      actions.append(source);
    }
    motion.append(actions, messages);
    Object.assign(opening, { actions, messages, notes });
    animate(actions, { transform: ["translateX(200px)", "translateX(0)"], opacity: [0, 1] }, 340);
  }

  function celebrate() {
    if (reducedMotion.matches) return Promise.resolve();
    const colors = ["#ef526c", "#f9d349", "#43beb5", "#976ce3", "#ff9048", "#9adc5d", "#fff4da"];
    const pieces = Array.from({ length: 96 }, (_, i) => {
      const piece = document.createElement("span");
      piece.className = "ribbon";
      const streamer = i % 3 !== 0;
      piece.classList.toggle("ribbon-streamer", streamer);
      piece.style.setProperty("--ribbon-color", colors[i % colors.length]);
      piece.style.width = `${5 + Math.random() * (streamer ? 7 : 11)}px`;
      piece.style.height = `${streamer ? 26 + Math.random() * 46 : 8 + Math.random() * 16}px`;
      ribbons.append(piece);
      const side = i % 2 ? 1 : -1;
      const x = side * (155 + Math.random() * 520);
      const y = 180 + Math.random() * 370;
      const drift = (Math.random() - .5) * 105;
      const spin = side * (200 + Math.random() * 500);
      const origin = side * (50 + Math.random() * 105);
      const landing = 160 + Math.random() * 250;
      const stops = [0, .18, .38, .57, .76, 1];
      return piece.animate(stops.map(offset => {
        const across = origin + x * (1 - Math.pow(1 - offset, 2)) + drift * Math.sin(offset * 11);
        const height = -y * 4 * offset * (1 - offset) + landing * Math.pow(offset, 3);
        return {
          offset,
          transform: `translate(${across}px, ${height}px) rotateZ(${spin * offset}deg) rotateX(${720 * offset + i * 19}deg)`,
          opacity: offset === 1 ? 0 : 1,
        };
      }), {
        delay: Math.floor(i / 32) * 190 + Math.random() * 180,
        duration: 1660 + Math.random() * 660,
        fill: "forwards",
      }).finished;
    });
    return Promise.allSettled(pieces);
  }

  async function collect(opening) {
    if (active !== opening || opening.closing || opening.collecting || found.has(opening.tile.key)) return;
    opening.collecting = true;
    opening.actions.inert = true;
    opening.messages.hidden = true;
    found.add(opening.tile.key);
    try { localStorage.setItem(storageKey, JSON.stringify([...found])); } catch {
      storageUnavailable = true;
      status.textContent = storageWarning;
    }
    showProgress(current, opening.tile.key);
    await celebrate();
    if (active !== opening) return;
    ribbons.replaceChildren();
    const underside = document.createElement("div");
    underside.className = "paper-underside";
    underside.setAttribute("aria-hidden", "true");
    const reversePapers = [...opening.back.querySelectorAll(".paper-art")].reverse();
    underside.append(...reversePapers.map(paper => paper.cloneNode(false)));
    opening.back.parentElement.append(underside);
    opening.sheet.dataset.spinning = "";
    const spin = (from, to, duration, easing) => animate(opening.sheet, {
      transform: [from, to].map(angle => `perspective(1700px) rotateY(${angle}deg)`),
    }, duration, easing).finished.catch(() => {});
    await spin(0, 90, 310, "ease-in");
    if (active !== opening) return;
    opening.back.dataset.collected = "";
    opening.back.querySelector(".result-logo").hidden = false;
    opening.back.removeAttribute("aria-describedby");
    opening.back.setAttribute("aria-label", "收集成功");
    await spin(90, 360, 850, "cubic-bezier(.25,.3,.7,1)");
    if (active !== opening) return;
    underside.remove();
    delete opening.sheet.dataset.spinning;
    if (!geoMap) {
      opening.collecting = false;
      close(opening.tile.key);
      return;
    }
    const origin = opening.back.getBoundingClientRect();
    const tile = opening.tile;
    clearCard();
    const page = current;
    try {
      await geoMap.onTileCollected(page, tile, origin, opening.button);
    } catch {
      if (page === current) {
        geoMap.close();
        status.textContent = "字卡已收集，字图暂未载入。" + (storageUnavailable ? storageWarning : "");
      }
    }
  }

  function removeHover() {
    if (!hovered) return;
    hovered.scale.cancel();
    hovered.view.sheet.remove();
    hovered = null;
    drawForeground(scene);
  }

  function showHover(tile) {
    if (active || presented !== current) return;
    if (hovered?.tile === tile) {
      if (hovered.leaving) {
        const currentScale = getComputedStyle(hovered.view.front).transform;
        hovered.scale.cancel();
        hovered.scale = animate(hovered.view.front, { transform: [currentScale, "scale(1.13)"] }, 145);
        hovered.leaving = false;
      }
      return;
    }
    removeHover();
    const view = createSheet(tile, false);
    view.sheet.style.transform = origin(tile);
    drawForeground(scene, tile);
    motion.append(view.sheet);
    const scale = animate(view.front, { transform: ["scale(1)", "scale(1.13)"] }, 145);
    hovered = { tile, view, scale, leaving: false };
  }

  function leaveHover(tile) {
    if (active || hovered?.tile !== tile || hovered.leaving) return;
    const leaving = hovered;
    const currentScale = getComputedStyle(leaving.view.front).transform;
    leaving.scale.cancel();
    leaving.leaving = true;
    const settle = animate(leaving.view.front, { transform: [currentScale, "scale(1)"] }, 130);
    leaving.scale = settle;
    settle.finished.then(() => {
      if (hovered === leaving && leaving.scale === settle) removeHover();
    }).catch(() => {});
  }

  function open(tile, button) {
    if (active || presented !== current) return;
    const startingScale = hovered?.tile === tile ? getComputedStyle(hovered.view.front).transform : "scale(1)";
    removeHover();
    const { sheet, turn, front, back } = createSheet(tile, true);
    motion.append(sheet);
    drawForeground(scene, tile);
    stage.dataset.active = "";
    targets.inert = true;
    squareExit.inert = true;
    geoEntries.inert = true;
    const curves = [
      animate(sheet, { transform: [origin(tile), "translate(0px, 0px)"] }, 560),
      animate(turn, { transform: ["rotateY(0deg)", "rotateY(180deg)"] }, 560, "ease-in-out"),
      animate(front, { transform: [startingScale, "scale(1.38)"] }, 560),
      animate(back, { transform: ["rotateY(180deg) scale(.58)", "rotateY(180deg) scale(1)"] }, 560),
      animate(dim, { opacity: [0, 1] }, 560),
    ];
    const opening = { tile, sheet, front, back, button, curves, closing: false };
    active = opening;
    motion.setAttribute("role", "dialog");
    motion.setAttribute("aria-modal", "true");
    motion.setAttribute("aria-label", `「${tile.c}」字卡`);
    Promise.all(curves.map(animation => animation.finished)).then(() => {
      if (active === opening && !opening.closing) {
        sheet.dataset.settled = "";
        attachActions(opening);
      }
    }).catch(() => {});
    back.focus({ preventScroll: true });
  }

  function close(flashKey) {
    if (!active || active.closing || active.collecting) return;
    const closing = active;
    closing.closing = true;
    closing.actions?.remove();
    closing.messages?.remove();
    for (const animation of closing.sheet.getAnimations()) {
      if (!closing.curves.includes(animation)) animation.cancel();
    }
    delete closing.sheet.dataset.settled;
    for (const animation of closing.curves) animation.reverse();
    Promise.all(closing.curves.map(animation => animation.finished)).then(async () => {
      if (active !== closing) return;
      const scale = getComputedStyle(closing.front).transform;
      if (scale !== "matrix(1, 0, 0, 1, 0, 0)") {
        await animate(closing.front, { transform: [scale, "scale(1)"] }, 95).finished;
      }
      if (active !== closing) return;
      clearCard();
      if (typeof flashKey === "string") showProgress(current, flashKey);
      closing.button.focus({ preventScroll: true });
    }).catch(() => {});
  }

  function clearCard() {
    removeHover();
    if (active) {
      active.actions?.remove();
      active.messages?.remove();
      for (const animation of active.sheet.getAnimations()) animation.cancel();
      for (const animation of active.curves) animation.cancel();
      active.sheet.remove();
      active = null;
    }
    delete stage.dataset.active;
    motion.removeAttribute("role");
    motion.removeAttribute("aria-modal");
    motion.removeAttribute("aria-label");
    ribbons.replaceChildren();
    targets.inert = false;
    squareExit.inert = false;
    geoEntries.inert = false;
    if (scene) drawForeground(scene);
  }

  function polygons(layer) {
    const [a, b, c, d, x, y] = matrix(layer);
    const [left, top] = layer.box;
    return [[0, 0], [layer.w, 0], [layer.w, layer.h], [0, layer.h]].map(([u, v]) =>
      `${x + a * u + c * v - left}px ${y + b * u + d * v - top}px`).join(", ");
  }

  function installCards(page) {
    const source = data[page];
    const stack = source.layers;
    const fragment = document.createDocumentFragment();
    const ordered = [...source.tiles].sort((a, b) =>
      stack.findIndex(layer => layer.id === a.id) - stack.findIndex(layer => layer.id === b.id));
    for (const clue of ordered) {
      const primary = stack.find(layer => layer.id === clue.id);
      const selected = new Set([clue.id, ...(clue.extra || [])]);
      const [a, b, c, d, x, y] = matrix(primary);
      const tile = {
        ...clue,
        layers: stack.filter(layer => selected.has(layer.id)),
        x: x + (a * primary.w + c * primary.h) / 2,
        y: y + (b * primary.w + d * primary.h) / 2,
      };
      // Only the primary rectangle accepts input. Its decorative duplicates move with it.
      const button = document.createElement("button");
      button.type = "button";
      button.className = "tile";
      button.dataset.tile = clue.key;
      button.setAttribute("aria-label", `翻开「${clue.c}」`);
      button.setAttribute("aria-haspopup", "dialog");
      setBox(button, ...primary.box);
      button.style.clipPath = `polygon(${polygons(primary)})`;
      button.addEventListener("pointerenter", event => {
        if (supportsHover.matches && event.pointerType !== "touch") showHover(tile);
      });
      button.addEventListener("pointerleave", () => leaveHover(tile));
      button.addEventListener("click", () => open(tile, button));
      fragment.append(button);
    }
    targets.replaceChildren(fragment);
  }

  async function showPage(page) {
    if (!labels[page] || page === current) return;
    geoMap?.close();
    clearCard();
    current = page;
    presented = null;
    targets.inert = true;
    progress.hidden = true;
    geoEntries.hidden = true;
    const request = ++generation;
    const artwork = data[page].layers.concat(papers).filter(layer => layer.asset);
    try {
      poster.alt = labels[page];
      status.textContent = storageUnavailable ? storageWarning : "";
      if (!scene) poster.src = page + ".jpg";
      await Promise.all(artwork.map(layer => imageFor(layer.asset).ready));
      if (request !== generation) return;
      if (scene?.page !== page) await presentScene(createScene(page));
      else if (roll) finishRoll(roll);
      if (request !== generation) return;
      installCards(page);
      showProgress(page);
      progress.hidden = false;
      geoEntries.hidden = !geoMap;
      presented = page;
      targets.inert = false;
      viewport.setAttribute("aria-label", labels[page]);
    } catch {
      if (request === generation) status.textContent = "有字卡素材未能载入。请保留完整网页文件夹后重开。";
    }
  }

  function fitStage() {
    const scale = Math.min(viewport.clientWidth / W, viewport.clientHeight / H);
    stage.style.setProperty("--stage-scale", scale);
    stage.style.margin = `${(H * scale - H) / 2}px ${(W * scale - W) / 2}px`;
  }

  dim.addEventListener("click", close);
  for (const entry of geoEntries.querySelectorAll("[data-geo-open]")) {
    entry.addEventListener("click", () => {
      if (current === presented && !active) geoMap?.open(current, entry.dataset.geoOpen);
    });
  }
  viewport.addEventListener("click", event => {
    if (event.target === viewport) close();
  });
  document.addEventListener("keydown", event => {
    if (geoMap?.active) return;
    if (event.key === "Escape" && active) {
      event.preventDefault();
      if (active.messages && !active.messages.hidden) active.notes.click();
      else close();
      return;
    }
    if (event.key === "Tab" && active) {
      event.preventDefault();
      const items = active.collecting ? [] : [...(active.actions?.querySelectorAll("button:not(:disabled)") ?? [])];
      if (items.length) {
        const step = event.shiftKey ? -1 : 1;
        const index = items.indexOf(document.activeElement);
        items[(index < 0 ? (step < 0 ? items.length - 1 : 0) : (index + step + items.length) % items.length)].focus();
      }
    }
  });
  function readLocation() {
    const hash = location.hash.slice(1);
    const page = Object.hasOwn(labels, hash) ? hash : "006";
    const params = new URLSearchParams(location.search);
    if (params.get("from") === "explore") {
      const returnTo = new URLSearchParams({
        persona: params.get("persona") ?? "",
        mode: params.get("mode") ?? "",
        map: page
      });
      squareExit.href = `../personality/explore.html?${returnTo}`;
      squareExit.textContent = "← 返回探索谜底";
    } else if (params.get("from") === "album") {
      const state = new URLSearchParams();
      const filter = params.get("filter");
      if (params.get("albumView") === "glyphs") {
        state.set("glyphs", "");
        if (Object.hasOwn(labels, filter)) state.set("filter", filter);
      } else if (Object.hasOwn(labels, params.get("district"))) {
        state.set("district", params.get("district"));
      }
      squareExit.href = "../album/index.html" + (state.size ? "#" + state : "");
      squareExit.textContent = "← 返回我的图鉴";
    } else {
      squareExit.href = `../square/index.html#${page}`;
    }
    if (initialMap && geoMap) {
      initialMap = false;
      deferredPoster = page;
      const key = params.get("tile");
      const tile = data[page].tiles.find(item => item.key === key && found.has(key));
      geoMap.open(page, "collection", tile, squareExit);
      return;
    }
    initialMap = false;
    deferredPoster = null;
    delete document.documentElement.dataset.directGeo;
    showPage(page);
  }
  document.querySelector(".geo-dialog").addEventListener("close", () => {
    if (!deferredPoster) return;
    const page = deferredPoster;
    deferredPoster = null;
    delete document.documentElement.dataset.directGeo;
    showPage(page);
    squareExit.focus({ preventScroll: true });
  });
  window.addEventListener("hashchange", readLocation);
  new ResizeObserver(fitStage).observe(viewport);
  fitStage();
  readLocation();
})();
