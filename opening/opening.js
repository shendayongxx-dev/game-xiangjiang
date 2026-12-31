(() => {
  "use strict";
  const clues = window.openingClues;
  const opening = document.querySelector(".opening");
  const carousel = document.querySelector("#carousel");
  const ring = document.querySelector("#ring");
  const backdrop = document.querySelector(".street-backdrop");
  const streetTiles = backdrop.querySelector(".street-tiles");
  const stripTrack = document.querySelector(".card-strip-track");
  const title = document.querySelector(".street-title");
  const titleDot = title.querySelector(".title-dot");
  const titlePeek = title.querySelector(".title-peek");
  const mapButton = document.querySelector(".map-link");
  const homeEntries = document.querySelector(".home-entries");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const startAtHome = new URLSearchParams(location.search).get("view") === "home";
  const stepAngle = .35;
  const entranceStart = -15;
  const backdropLead = 2750;
  const dealDuration = 1150;
  const spinDuration = 2600;
  const count = clues.length;
  let position = reduced.matches || startAtHome ? 0 : entranceStart;
  let target = 0;
  let animationFrame = 0;
  let selected;
  let introducing = !reduced.matches && !startAtHome;
  let gesture;
  let momentum = 0;
  let skipClick = false;
  let cardWidth = 1;
  let lastFrame;
  let centerIndex = -1;
  let dealTime = introducing ? 0 : null;

  function face(side, image, clue) {
    const panel = document.createElement("span");
    panel.className = `card-face ${side}`;
    const logo = document.createElement("img");
    logo.src = image;
    logo.alt = "";
    logo.draggable = false;
    panel.append(logo);
    if (clue) {
      const text = document.createElement("span");
      text.className = "card-copy";
      text.textContent = clue;
      panel.append(text);
    }
    return panel;
  }

  function makeCard(clue) {
    const card = document.createElement("span");
    card.className = "card-stack";
    card.append(face("cover", "assets/logo-red.png"), face("hint", "assets/logo-light.png", clue));
    return card;
  }

  const cards = clues.map((clue, index) => {
    const button = document.createElement("button");
    button.className = "orbit";
    button.type = "button";
    button.tabIndex = -1;
    button.dataset.card = index;
    button.setAttribute("aria-label", `提示卡 ${index + 1}`);
    button.setAttribute("aria-pressed", "false");
    button.append(makeCard(clue));
    button.querySelector(".card-copy").id = `clue-${index}`;
    button.addEventListener("click", event => {
      if ((!skipClick || event.detail === 0) && !introducing) toggleCard(button);
    });
    ring.append(button);
    return button;
  });

  function wrap(value) {
    return ((value % count) + count) % count;
  }

  function angleFor(index) {
    return (wrap(index - position + count / 2) - count / 2) * stepAngle;
  }

  function draw() {
    const closest = wrap(Math.round(position));
    if (closest !== centerIndex) {
      if (centerIndex >= 0) cards[centerIndex].tabIndex = -1;
      cards[closest].tabIndex = 0;
      centerIndex = closest;
    }
    const radius = cardWidth * 3.65;
    const dealHeight = dealTime === null ? 0 : carousel.clientHeight * .49;
    for (const [index, card] of cards.entries()) {
      const angle = angleFor(index);
      const shown = Math.abs(angle) <= Math.PI;
      card.hidden = !shown;
      if (!shown) continue;
      const depth = Math.cos(angle);
      const order = Math.round(Math.abs(angle) / stepAngle) * 2 + Number(angle > 0);
      const deal = dealTime === null ? 1 : Math.max(0, Math.min(1, (dealTime - order * 38) / 420));
      const flight = 1 - (1 - deal) ** 3;
      const x = Math.sin(angle) * radius * flight;
      const y = -(1 - flight) * dealHeight - Math.sin(deal * Math.PI) * 54;
      const z = (depth - 1) * radius * flight - (1 - flight) * 220;
      const yaw = angle * flight + (1 - flight) * -.6;
      card.style.transform = `translate(-50%, -50%) translate3d(${x}px, ${y}px, ${z}px) rotateY(${yaw}rad)`;
      card.style.opacity = Math.min(1, deal * 5);
      card.style.zIndex = Math.round((depth + 1) * 1000);
      card.style.pointerEvents = !introducing && depth > .11 ? "" : "none";
      card.toggleAttribute("data-rear", depth < 0);
    }
  }

  function frame(now) {
    const delta = Math.min(40, now - (lastFrame ?? now - 16));
    lastFrame = now;
    if (Math.abs(momentum) >= .0001 && !reduced.matches) {
      const friction = Math.exp(-delta / 280);
      target += momentum * 280 * (1 - friction);
      momentum *= friction;
    } else {
      momentum = 0;
    }
    const remaining = target - position;
    const settled = Math.abs(remaining) < .002 && !momentum;
    const response = gesture?.dragging ? 45 : 95;
    position = settled || reduced.matches ? target : position + remaining * (1 - Math.exp(-delta / response));
    draw();
    if (settled || reduced.matches) {
      animationFrame = 0;
      lastFrame = undefined;
    } else animationFrame = requestAnimationFrame(frame);
  }

  function move(amount) {
    if (introducing) return;
    target += amount;
    if (!animationFrame) animationFrame = requestAnimationFrame(frame);
  }

  function stopRing() {
    cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    lastFrame = undefined;
    target = position;
    momentum = 0;
  }

  function toggleCard(card) {
    const wasOpen = selected === card;
    stopRing();
    closeCard();
    if (!wasOpen) {
      selected = card;
      card.setAttribute("aria-pressed", "true");
      card.setAttribute("aria-describedby", `clue-${card.dataset.card}`);
    }
  }

  function closeCard() {
    selected?.setAttribute("aria-pressed", "false");
    selected?.removeAttribute("aria-describedby");
    selected = undefined;
  }

  function assembleBackdrop() {
    const rowEdges = [0, 12.3, 21, 29.3, 37.5, 45.7, 54, 62.3, 70.5, 78.8, 87, 100];
    const fragments = document.createDocumentFragment();
    for (let row = 0; row < rowEdges.length - 1; row++) {
      const top = rowEdges[row];
      const height = rowEdges[row + 1] - top;
      const reverse = row % 2 === 1;
      const cuts = [0, 9, 19, 30, 42, 53, 65, 76, 88, 100];
      for (let col = 0; col < cuts.length - 1; col++) {
        const left = cuts[col];
        const width = cuts[col + 1] - left;
        const wave = reverse ? cuts.length - 2 - col : col;
        const variation = (row * 17 + col * 31) % 87;
        const tile = document.createElement("span");
        tile.className = "street-tile";
        tile.style.left = `${left}%`;
        tile.style.top = `${top}%`;
        tile.style.width = `${width}%`;
        tile.style.height = `${height}%`;
        tile.style.backgroundSize = `${10000 / width}% ${10000 / height}%`;
        tile.style.backgroundPosition = `${100 * left / (100 - width)}% ${100 * top / (100 - height)}%`;
        tile.style.setProperty("--tile-delay", `${70 + row * 86 + wave * 105 + variation}ms`);
        tile.style.setProperty("--tile-duration", `${580 + variation * 2}ms`);
        tile.style.setProperty("--tile-x", `${reverse ? 11 : -11}%`);
        tile.style.setProperty("--tile-y", `${variation % 2 ? -15 : 13}%`);
        tile.style.setProperty("--tile-angle", `${(variation % 9) - 4}deg`);
        tile.style.setProperty("--tile-origin", reverse ? "right" : "left");
        fragments.append(tile);
      }
    }
    streetTiles.append(fragments);
    backdrop.dataset.assembling = "";
  }

  function startIntro() {
    if (!introducing) {
      mapButton.disabled = false;
      return;
    }
    assembleBackdrop();
    let start;
    const run = now => {
      start ??= now;
      const sinceStart = Math.max(0, now - start);
      const elapsed = sinceStart - backdropLead;
      if (backdrop.hasAttribute("data-assembling") && (elapsed >= 0 || reduced.matches)) {
        backdrop.removeAttribute("data-assembling");
        streetTiles.replaceChildren();
      }
      if (elapsed < 0 && !reduced.matches) {
        requestAnimationFrame(run);
        return;
      }
      const dealing = elapsed < dealDuration && !reduced.matches;
      dealTime = dealing ? Math.max(0, elapsed) : null;
      const progress = reduced.matches ? 1 : Math.min(1, Math.max(0, (elapsed - dealDuration) / spinDuration));
      position = entranceStart * (1 - progress) ** 3;
      if (progress === 1) {
        introducing = false;
        mapButton.disabled = false;
      }
      draw();
      if (progress < 1) requestAnimationFrame(run);
    };
    requestAnimationFrame(run);
  }

  function revealTitle() {
    stopRing();
    const center = wrap(Math.round(position));
    const gap = parseFloat(getComputedStyle(stripTrack).columnGap);
    const pitch = cardWidth + gap;
    const visibleCount = Math.ceil(opening.clientWidth / pitch) + 2;
    const halfRow = Math.floor(visibleCount / 2);
    const cycle = count * (count % 2 ? 2 : 1);
    const row = document.createDocumentFragment();
    const arrivals = [];

    stripTrack.style.setProperty("--strip-count", cycle);
    stripTrack.style.setProperty("--strip-duration", `${cycle * pitch / 43}s`);
    stripTrack.style.setProperty("--strip-inset", `calc(50% - ${halfRow * pitch + cardWidth / 2}px)`);
    for (let index = 0; index < cycle + visibleCount; index++) {
      const card = cards[wrap(center + index - halfRow)];
      const tile = document.createElement("div");
      tile.className = "strip-card";
      tile.toggleAttribute("data-hint", index % 2 === 1);
      const stack = card.firstElementChild.cloneNode(true);
      stack.querySelector(".card-copy").removeAttribute("id");
      tile.append(stack);
      row.append(tile);
      if (index < visibleCount) {
        const origin = card.hidden ? carousel : card;
        arrivals.push({ tile, origin: origin.getBoundingClientRect(), angle: card.hidden ? 0 : angleFor(Number(card.dataset.card)) });
      }
    }
    stripTrack.append(row);
    carousel.inert = true;
    title.removeAttribute("aria-hidden");
    opening.dataset.phase = "reveal";

    if (reduced.matches) return;
    window.setTimeout(() => {
      if (opening.dataset.phase === "reveal") peek();
    }, 1250);
    const animations = arrivals.map(({ tile, origin, angle }) => {
      const destination = tile.getBoundingClientRect();
      const x = origin.left + origin.width / 2 - destination.left - destination.width / 2;
      const y = origin.top + origin.height / 2 - destination.top - destination.height / 2;
      const scale = Math.min(1, origin.height / destination.height);
      return tile.animate([
        { transform: `translate(${x}px, ${y}px) perspective(900px) rotateY(${angle}rad) scale(${scale})`, opacity: .78 },
        { transform: "translate(0, 0) perspective(900px) rotateY(0) scale(1)", opacity: 1 }
      ], { duration: 790, easing: "cubic-bezier(.18,.7,.3,1)" }).finished;
    });
    Promise.all(animations).then(() => {
      if (opening.dataset.phase === "reveal") stripTrack.dataset.scrolling = "";
    });
  }

  function peek() {
    if (!reduced.matches) titleDot.dataset.peeking = "";
  }
  titleDot.addEventListener("animationend", () => delete titleDot.dataset.peeking);
  titlePeek.addEventListener("pointerenter", peek);
  titlePeek.addEventListener("click", peek);

  function enterHome() {
    opening.dataset.phase = "home";
    carousel.inert = true;
    title.removeAttribute("aria-hidden");
    homeEntries.hidden = false;
    title.querySelector("h1").focus({ preventScroll: true });
  }

  mapButton.addEventListener("click", () => {
    if (opening.dataset.phase === "ring") {
      revealTitle();
    } else if (opening.dataset.phase === "reveal") {
      mapButton.disabled = true;
      delete titleDot.dataset.peeking;
      if (reduced.matches) {
        enterHome();
      } else {
        opening.dataset.phase = "dispersing";
        window.setTimeout(enterHome, 980);
      }
    }
  });

  carousel.addEventListener("pointermove", event => {
    if (introducing || !gesture || event.pointerId !== gesture.id) return;
    if (!gesture.dragging && Math.abs(event.clientX - gesture.start) > 8) {
      gesture.dragging = true;
      skipClick = true;
      carousel.dataset.dragging = "";
      carousel.setPointerCapture(event.pointerId);
    }
    if (gesture.dragging) {
      const amount = -(event.clientX - gesture.x) / (cardWidth * .92);
      const delta = Math.max(8, event.timeStamp - gesture.time);
      const speed = Math.max(-.022, Math.min(.022, amount / delta));
      gesture.speed = gesture.speed * .34 + speed * .66;
      move(amount);
    }
    gesture.x = event.clientX;
    gesture.time = event.timeStamp;
  });
  carousel.addEventListener("pointerdown", event => {
    skipClick = false;
    if (introducing || event.button !== 0) return;
    stopRing();
    gesture = { id: event.pointerId, x: event.clientX, start: event.clientX, time: event.timeStamp, speed: 0, dragging: false };
  });
  function release(event) {
    if (gesture?.id !== event.pointerId) return;
    const idle = Math.max(0, event.timeStamp - gesture.time);
    if (gesture.dragging && event.type === "pointerup" && idle < 145 && !reduced.matches) {
      momentum = gesture.speed * Math.exp(-idle / 78);
      if (!animationFrame) animationFrame = requestAnimationFrame(frame);
    }
    gesture = undefined;
    delete carousel.dataset.dragging;
  }
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);
  document.addEventListener("keydown", event => {
    if (opening.dataset.phase !== "ring") return;
    if (event.key === "Escape") {
      closeCard();
      return;
    }
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    move(event.key === "ArrowLeft" ? -1 : 1);
  });
  new ResizeObserver(() => {
    cardWidth = cards.find(card => !card.hidden)?.offsetWidth || 1;
    draw();
  }).observe(carousel);
  cardWidth = cards[0].offsetWidth;
  draw();
  if (startAtHome) enterHome();
  else startIntro();
})();
