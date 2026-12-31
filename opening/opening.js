(() => {
  "use strict";
  const clues = window.openingClues;
  const carousel = document.querySelector("#carousel");
  const ring = document.querySelector("#ring");
  const backdrop = document.querySelector(".street-backdrop");
  const slides = [...backdrop.querySelectorAll(".street-slide")];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const stepAngle = .35;
  const entranceStart = -15;
  const slideDuration = 840;
  const backdropLead = slideDuration * slides.length;
  const dealDuration = 1150;
  const spinDuration = 2600;
  const count = clues.length;
  let position = reduced.matches ? 0 : entranceStart;
  let target = 0;
  let animationFrame = 0;
  let selected;
  let introducing = !reduced.matches;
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

  function startIntro() {
    let activeSlide = slides.findIndex(slide => slide.hasAttribute("data-visible"));
    const showSlide = index => {
      if (index === activeSlide) return;
      const slide = slides[index];
      if (!slide) return;
      slides[activeSlide]?.removeAttribute("data-visible");
      slide.dataset.visible = "";
      activeSlide = index;
    };
    if (!introducing) {
      showSlide(slides.length - 1);
      backdrop.removeAttribute("data-slideshow");
      return;
    }
    showSlide(0);
    let start;
    const run = now => {
      start ??= now;
      const sinceStart = Math.max(0, now - start);
      const elapsed = sinceStart - backdropLead;
      showSlide(reduced.matches ? slides.length - 1 : Math.min(slides.length - 1, Math.floor(sinceStart / slideDuration)));
      backdrop.toggleAttribute("data-slideshow", elapsed < 0 && !reduced.matches);
      const dealing = elapsed < dealDuration && !reduced.matches;
      dealTime = dealing ? Math.max(0, elapsed) : null;
      const progress = reduced.matches ? 1 : Math.min(1, Math.max(0, (elapsed - dealDuration) / spinDuration));
      position = entranceStart * (1 - progress) ** 3;
      if (progress === 1) {
        introducing = false;
      }
      draw();
      if (progress < 1) requestAnimationFrame(run);
    };
    requestAnimationFrame(run);
  }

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
