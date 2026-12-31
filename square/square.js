(() => {
  "use strict";

  const routes = {
    "008": {
      name: "油脂厂1936", east: "112.9631–112.9649°E", north: "28.1818–28.1827°N",
      description: "旧厂房里能喝咖啡，曾经装油的罐子里还藏着一间小书店。这里保留着老工厂的粗犷，也有能坐下来翻几页书的角落。适合对旧东西的新用法总有点好奇的人。",
      clue: "从“快乐入口”找火塘边的夜话和油罐里的小书店，猜这些字主要来自哪个园区。"
    },
    "009": {
      name: "北辰荟", east: "112.9739–112.9759°E", north: "28.2365–28.2398°N",
      description: "这条街就在北辰荟旁边。沿路有诊所、煲仔饭和一排亮着灯的店招，吃饭、见朋友、办点小事都顺路。如果你逛街喜欢有个目的地，也愿意在路上临时加一站，这里刚好。",
      clue: "从北辰诊所找到煲仔饭和 E3 停车牌，猜这是北辰三角洲的哪条路。"
    },
    "006": {
      name: "潮宗街", detail: "寿星街—连升街", east: "112.9678–112.9690°E", north: "28.2049–28.2084°N",
      description: "老巷里有咖啡香，也有长沙人顺路嗦粉的小店。走慢一点，木门边的小招牌、玻璃上贴的手写字，都值得多看一眼。适合喜欢拐进小巷、一路看细节的人。",
      clue: "从有小诗人的店走到连升街的咖啡香，再顺着唆粉和水饺的招牌，猜这是潮宗街哪一段。"
    },
    "007": {
      name: "潮宗街", detail: "历史文化街区", east: "112.9685–112.9701°E", north: "28.2041–28.2065°N",
      description: "臭豆腐、炭火烤肉、香辣鱼，沿街招牌一家比一家显眼。天一暗，老街的灯就亮起来了。适合喜欢往热闹里走、还没决定吃什么就已经被香味带跑的人。",
      clue: "从街区牌出发，沿着臭豆腐、炭火烤肉和香辣鱼的招牌，猜这段老街的位置。"
    }
  };
  const square = document.querySelector(".square");
  const districts = document.querySelector(".districts");
  const toggle = districts.querySelector(".district-toggle");
  const roller = districts.querySelector(".district-roller");
  const list = document.querySelector("#district-list");
  const descriptions = districts.querySelector(".district-descriptions");
  const selected = document.querySelector(".district-current");
  const selectedPlace = document.querySelector("#district-selected");
  const deck = document.querySelector(".deck");
  const stack = deck.querySelector(".deck-stack");
  const status = deck.querySelector(".deck-status");
  const entry = deck.querySelector("a.enter-riddle");
  const unavailableEntry = deck.querySelector("button.enter-riddle");
  const deckCards = [];
  const touch = matchMedia("(hover: none)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let district;
  let front = 0;
  let gesture;
  let dragClick = false;
  let lastWheel = 0;
  let wheelDistance = 0;
  let wheelSwitched = false;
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

  function logo() {
    const image = element("img", "deck-logo");
    image.src = "../opening/assets/logo-light.png";
    image.alt = "";
    return image;
  }

  function buildDeck(route) {
    entry.href = `../riddles/index.html?from=square#${district}`;
    deckCards.length = 0;
    stack.replaceChildren();
    for (let index = 0; index < 3; index++) {
      const card = element("button", "deck-card");
      card.type = "button";
      const faces = element("span", "deck-faces");
      const face = element("span", "deck-face");
      const type = index === 2 ? "用户上传谜底" : "官方谜底";
      face.append(logo(), element("span", "deck-type", type));
      if (index === 0) {
        const count = window.riddleData[district].tiles.length;
        const clue = element("span", "deck-clue", route.clue);
        clue.id = "official-clue";
        card.setAttribute("aria-describedby", clue.id);
        face.append(element("span", "deck-title", "谜底一"), clue);
        const dots = element("span", "deck-dots");
        dots.setAttribute("role", "img");
        dots.setAttribute("aria-label", `共 ${count} 个字`);
        for (let dot = 0; dot < count; dot++) dots.append(document.createElement("span"));
        face.append(dots);
        const reverse = element("span", "deck-face deck-reverse");
        const poster = element("img", "deck-poster");
        poster.src = `../riddles/${district}.jpg`;
        poster.alt = `${route.name}${route.detail ? " · " + route.detail : ""}谜底地图拼贴`;
        poster.draggable = false;
        reverse.append(poster);
        faces.append(face, reverse);
      } else {
        face.classList.add("deck-placeholder");
        face.append(element("span", "deck-clue", "敬请期待"));
        faces.append(face);
      }
      card.append(faces);
      card.addEventListener("click", event => {
        if (dragClick && event.detail) return;
        if (front !== index) {
          chooseCard(index);
        } else if (index === 0) {
          const flipped = card.toggleAttribute("data-flipped");
          card.setAttribute("aria-label", flipped ? "翻回谜面提示" : "官方谜底一，翻开地图");
        }
      });
      stack.append(card);
      deckCards.push(card);
    }
    chooseCard(0);
  }

  function chooseCard(index) {
    front = (index + deckCards.length) % deckCards.length;
    deckCards.forEach((card, position) => {
      const depth = (position - front + deckCards.length) % deckCards.length;
      card.dataset.depth = depth;
      card.tabIndex = depth === 0 ? 0 : -1;
      card.querySelector(".deck-faces").setAttribute("aria-hidden", String(depth !== 0));
      card.setAttribute("aria-label", [
        card.hasAttribute("data-flipped") ? "翻回谜面提示" : "官方谜底一，翻开地图",
        "官方谜底，敬请期待", "用户上传谜底，敬请期待"
      ][position]);
    });
    entry.hidden = front !== 0;
    unavailableEntry.hidden = front === 0;
    status.textContent = `${front + 1} / ${deckCards.length}`;
  }

  deck.addEventListener("click", event => {
    const step = event.target.closest("[data-step]");
    if (step) chooseCard(front + Number(step.dataset.step));
  });
  deck.addEventListener("keydown", event => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    chooseCard(front + (event.key === "ArrowRight" ? 1 : -1));
    deckCards[front].focus({ preventScroll: true });
  });
  stack.addEventListener("wheel", event => {
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (!delta) return;
    event.preventDefault();
    const now = performance.now();
    if (now - lastWheel > 170) {
      wheelDistance = 0;
      wheelSwitched = false;
    }
    lastWheel = now;
    wheelDistance += delta;
    if (!wheelSwitched && Math.abs(wheelDistance) >= 24) {
      chooseCard(front + Math.sign(wheelDistance));
      wheelSwitched = true;
    }
  }, { passive: false });
  stack.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    dragClick = false;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  window.addEventListener("pointerup", event => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const distance = gesture.x - event.clientX;
    if (Math.abs(distance) > Math.max(34, Math.abs(gesture.y - event.clientY))) {
      dragClick = true;
      chooseCard(front + Math.sign(distance));
    }
    gesture = undefined;
  });
  window.addEventListener("pointercancel", () => { gesture = undefined; });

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
      buildDeck(route);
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
