(() => {
  "use strict";
  const clues = window.openingClues;
  const carousel = document.querySelector("#carousel");
  const ring = document.querySelector("#ring");
  const reader = document.querySelector("#reader");
  const flight = document.querySelector("#flight");
  const closeButton = document.querySelector("#close");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const easing = "cubic-bezier(.68,0,.25,1)";
  const stepAngle = .48;
  const count = clues.length;
  let position = reduced.matches ? 0 : -2.4;
  let target = 0;
  let animationFrame = 0;
  let selected;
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
    button.setAttribute("aria-label", `翻开提示卡 ${index + 1}`);
    button.append(makeCard(clue));
    button.addEventListener("click", () => {
      if (!skipClick && !selected) open(index);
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
    if (selected) return;
    target += amount;
    if (!animationFrame) animationFrame = requestAnimationFrame(frame);
  }

  function travel(from, to, angleFrom, angleTo) {
    const stack = flight.querySelector(".card-stack");
    const box = flight.getBoundingClientRect();
    const transform = rect => {
      const x = rect.left + rect.width / 2 - box.left - box.width / 2;
      const y = rect.top + rect.height / 2 - box.top - box.height / 2;
      return `translate(${x}px, ${y}px) scale(${rect.width / box.width}, ${rect.height / box.height})`;
    };
    const options = { duration: reduced.matches ? 1 : 440, easing, fill: "both" };
    const mover = flight.animate({
      transform: [from, to].map(rect => `translate(-50%, -50%) ${transform(rect)}`),
    }, options);
    const flipper = stack.animate({
      transform: [angleFrom, angleTo].map(angle => `rotateY(${angle}deg)`),
    }, options);
    return { mover, finished: Promise.allSettled([mover.finished, flipper.finished]) };
  }

  async function open(index) {
    const card = cards[index];
    const bounds = card.getBoundingClientRect();
    const angle = angleFor(index) * 180 / Math.PI;
    cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    lastFrame = undefined;
    target = position;
    selected = { card, angle, closing: false };
    card.style.visibility = "hidden";
    flight.replaceChildren(makeCard(clues[index]));
    reader.showModal();
    reader.dataset.open = "";
    closeButton.focus({ preventScroll: true });
    const animation = travel(bounds, flight.getBoundingClientRect(), angle, 180);
    await animation.finished;
    animation.mover.cancel();
  }

  async function close() {
    if (!selected || selected.closing) return;
    selected.closing = true;
    const { card, angle } = selected;
    // Stop the opening flight at its current rendered pose if the reader was closed early.
    const from = flight.getBoundingClientRect();
    const stack = flight.querySelector(".card-stack");
    const pose = getComputedStyle(stack).transform;
    const matrix = new DOMMatrix(pose === "none" ? undefined : pose);
    const currentAngle = Math.atan2(matrix.m31, matrix.m11) * 180 / Math.PI;
    for (const animation of [...flight.getAnimations(), ...stack.getAnimations()]) animation.cancel();
    delete reader.dataset.open;
    await travel(from, card.getBoundingClientRect(), currentAngle, angle).finished;
    for (const animation of flight.getAnimations()) animation.cancel();
    reader.close();
    flight.replaceChildren();
    card.style.visibility = "";
    selected = undefined;
    pointerX = undefined;
    card.focus({ preventScroll: true });
  }

  carousel.addEventListener("pointermove", event => {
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
    if (event.pointerType === "touch") touch = { id: event.pointerId, x: event.clientX, start: event.clientX };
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
    if (selected || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    move(event.key === "ArrowLeft" ? -1 : 1);
  });
  closeButton.addEventListener("click", close);
  reader.addEventListener("click", event => { if (event.target === reader) close(); });
  reader.addEventListener("cancel", event => { event.preventDefault(); close(); });
  new ResizeObserver(() => {
    cardWidth = cards.find(card => !card.hidden)?.offsetWidth || 1;
    draw();
  }).observe(carousel);
  cardWidth = cards[0].offsetWidth;
  draw();
  move(0);
})();
