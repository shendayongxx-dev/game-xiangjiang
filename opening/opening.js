(() => {
  "use strict";
  const clues = window.openingClues;
  const carousel = document.querySelector("#carousel");
  const ring = document.querySelector("#ring");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const stepAngle = .48;
  const count = clues.length;
  let position = reduced.matches ? 0 : -15;
  let target = 0;
  let animationFrame = 0;
  let selected;
  let introducing = !reduced.matches;
  let pointerX;
  let touch;
  let skipClick = false;
  let cardWidth = 1;
  let lastFrame;
  let centerIndex = -1;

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
    button.addEventListener("click", () => {
      if (!skipClick && !introducing) toggleCard(button);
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
    const radius = cardWidth * 2.52;
    for (const [index, card] of cards.entries()) {
      const angle = angleFor(index);
      const shown = Math.abs(angle) <= Math.PI;
      card.hidden = !shown;
      if (!shown) continue;
      const depth = Math.cos(angle);
      const x = Math.sin(angle) * radius;
      const z = (depth - 1) * radius;
      card.style.transform = `translate(-50%, -50%) translate3d(${x}px, 0, ${z}px) rotateY(${angle}rad)`;
      card.style.zIndex = Math.round((depth + 1) * 1000);
      card.style.pointerEvents = depth > .11 ? "" : "none";
      card.toggleAttribute("data-rear", depth < 0);
    }
  }

  function frame(now) {
    const delta = Math.min(40, now - (lastFrame ?? now - 16));
    lastFrame = now;
    const remaining = target - position;
    const settled = Math.abs(remaining) < .002;
    position = settled || reduced.matches ? target : position + remaining * (1 - Math.exp(-delta / 88));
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

  function toggleCard(card) {
    const wasOpen = selected === card;
    cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    lastFrame = undefined;
    target = position;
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

  function startIntro() {
    if (!introducing) return;
    const initial = position;
    const start = performance.now();
    const run = now => {
      const progress = reduced.matches ? 1 : Math.min(1, (now - start) / 1520);
      position = initial * (1 - progress) ** 3;
      draw();
      if (progress < 1) requestAnimationFrame(run);
      else {
        introducing = false;
        pointerX = undefined;
      }
    };
    requestAnimationFrame(run);
  }

  carousel.addEventListener("pointermove", event => {
    if (introducing) return;
    if (event.pointerType === "touch") {
      if (!touch || event.pointerId !== touch.id) return;
      const change = event.clientX - touch.x;
      if (Math.abs(event.clientX - touch.start) > 8) skipClick = true;
      if (skipClick) move(-change / (cardWidth * .72));
      touch.x = event.clientX;
      return;
    }
    if (pointerX !== undefined) move(-(event.clientX - pointerX) / (cardWidth * .63));
    pointerX = event.clientX;
  });
  carousel.addEventListener("pointerleave", () => { pointerX = undefined; });
  carousel.addEventListener("pointerdown", event => {
    skipClick = false;
    if (!introducing && event.pointerType === "touch") touch = { id: event.pointerId, x: event.clientX, start: event.clientX };
  });
  carousel.addEventListener("pointerup", () => { touch = undefined; });
  carousel.addEventListener("pointercancel", () => { touch = undefined; });
  carousel.addEventListener("wheel", event => {
    event.preventDefault();
    move((Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY) / (cardWidth * .7));
  }, { passive: false });
  document.querySelector("#previous").addEventListener("click", () => move(-1));
  document.querySelector("#next").addEventListener("click", () => move(1));
  document.addEventListener("keydown", event => {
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
  startIntro();
})();
