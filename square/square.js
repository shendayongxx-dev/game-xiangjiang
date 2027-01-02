(() => {
  "use strict";

  const routes = window.riddleRoutes;
  const square = document.querySelector(".square");
  const districts = document.querySelector(".districts");
  const toggle = districts.querySelector(".district-toggle");
  const roller = districts.querySelector(".district-roller");
  const list = document.querySelector("#district-list");
  const descriptions = districts.querySelector(".district-descriptions");
  const selected = document.querySelector(".district-current");
  const selectedPlace = document.querySelector("#district-selected");
  const deck = document.querySelector(".deck");
  const buildDeck = window.createRiddleDeck(deck);
  const touch = matchMedia("(hover: none)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let district;
  let activeDistrict;
  let axisFrame = 0;

  function element(tag, className, content) {
    const node = document.createElement(tag);
    node.className = className;
    if (content) node.textContent = content;
    return node;
  }

  function placeLabel(route) {
    const label = element("span", "place-label");
    label.append(element("span", "coordinates", route.east), element("span", "coordinates", route.north),
      element("strong", "place-name", route.name));
    if (route.detail) label.append(element("span", "place-detail", route.detail));
    return label;
  }

  function showAxis() {
    if (!roller.hidden) return;
    roller.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    centerRow(list.querySelector("[data-district]").parentElement, "instant");
    drawAxis();
  }

  function centerRow(row, behavior = reduced.matches ? "instant" : "smooth") {
    list.scrollTo({ top: row.offsetTop + (row.offsetHeight - list.clientHeight) / 2, behavior });
  }

  function drawAxis() {
    axisFrame = 0;
    if (!list.clientHeight) return;
    const center = list.scrollTop + list.clientHeight / 2;
    let closest;
    let nearest = Infinity;
    for (const row of list.children) {
      const distance = (row.offsetTop + row.offsetHeight / 2 - center) / row.offsetHeight;
      const depth = Math.min(3, Math.abs(distance));
      row.style.setProperty("--axis-x", `${-(depth ** 1.6) * 5}px`);
      row.style.setProperty("--axis-turn", `${Math.max(-3, Math.min(3, distance)) * 8}deg`);
      row.style.setProperty("--axis-lean", `${Math.max(-3, Math.min(3, distance)) * 4}deg`);
      row.style.setProperty("--axis-scale", 1.08 - depth * .105);
      row.style.setProperty("--axis-blur", `${depth ** 1.4 * 1.05}px`);
      row.style.setProperty("--axis-opacity", 1 - depth * .23);
      if (depth < nearest) {
        nearest = depth;
        closest = row;
      }
    }
    if (closest !== activeDistrict) preview(closest);
  }

  function scheduleAxis() {
    if (!axisFrame) axisFrame = requestAnimationFrame(drawAxis);
  }

  function preview(row) {
    activeDistrict = row;
    const id = row?.querySelector("[data-district]")?.dataset.district;
    for (const item of list.children) {
      const active = item === row;
      item.toggleAttribute("data-preview", active);
      const button = item.firstElementChild;
      button.tabIndex = active ? 0 : -1;
      if (button.hasAttribute("aria-controls")) button.setAttribute("aria-expanded", String(active));
    }
    for (const detail of descriptions.children) detail.hidden = detail.id !== `description-${id}`;
  }

  function addComingSoon() {
    const row = element("div", "district-row district-placeholder");
    const button = element("button", "district-option place-name", "敬请期待");
    button.type = "button";
    button.tabIndex = -1;
    button.addEventListener("click", () => centerRow(row));
    row.append(button);
    list.append(row);
  }

  addComingSoon();
  addComingSoon();
  for (const id of ["008", "009", "006", "007"]) {
    const route = routes[id];
    const row = element("div", "district-row");
    const button = element("button", "district-option");
    button.type = "button";
    button.tabIndex = -1;
    button.dataset.district = id;
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-controls", `description-${id}`);
    button.append(placeLabel(route));
    const detail = element("div", "district-description");
    detail.id = `description-${id}`;
    detail.hidden = true;
    detail.append(element("p", "", route.description));
    const choose = element("a", "district-choose", "查看谜底");
    choose.href = `#${id}`;
    detail.append(choose);
    button.addEventListener("click", () => {
      if (row === activeDistrict) location.hash = id;
      else centerRow(row);
    });
    row.append(button);
    list.append(row);
    descriptions.append(detail);
  }
  addComingSoon();
  addComingSoon();
  list.addEventListener("scroll", scheduleAxis, { passive: true });
  list.addEventListener("keydown", event => {
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (step && activeDistrict) {
      event.preventDefault();
      const next = step < 0 ? activeDistrict.previousElementSibling : activeDistrict.nextElementSibling;
      if (next) centerRow(next);
    } else if (event.key === "Enter" && event.target === list) {
      activeDistrict?.firstElementChild.click();
    }
  });
  window.addEventListener("resize", () => {
    if (activeDistrict && list.clientHeight) centerRow(activeDistrict, "instant");
    scheduleAxis();
  });
  districts.addEventListener("pointerenter", event => {
    if (event.pointerType !== "touch") showAxis();
  });
  toggle.addEventListener("click", () => {
    showAxis();
    list.focus({ preventScroll: true });
  });
  if (touch.matches) showAxis();

  selected.querySelector(".district-return").addEventListener("click", event => {
    event.preventDefault();
    location.hash = "";
  });

  function renderLocation() {
    const id = location.hash.slice(1);
    const route = Object.hasOwn(routes, id) ? routes[id] : null;
    const wasInDeck = district !== null && district !== undefined;
    district = route ? id : null;
    square.dataset.view = route ? "deck" : "districts";
    districts.hidden = Boolean(route);
    deck.hidden = !route;
    selected.hidden = !route;
    if (route) {
      selectedPlace.replaceChildren(placeLabel(route));
      buildDeck(district, `../riddles/index.html?from=square#${district}`);
      deck.focus({ preventScroll: true });
    } else {
      if (wasInDeck) showAxis();
      scheduleAxis();
    }
  }
  window.addEventListener("hashchange", renderLocation);
  renderLocation();

  const dot = document.querySelector(".title-dot");
  const peek = document.querySelector(".title-peek");
  const startPeek = () => {
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) dot.dataset.peeking = "";
  };
  peek.addEventListener("pointerenter", startPeek);
  peek.addEventListener("click", startPeek);
  dot.addEventListener("animationend", () => delete dot.dataset.peeking);
})();
