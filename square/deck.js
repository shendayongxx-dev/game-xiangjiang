(() => {
  "use strict";

  window.riddleRoutes = {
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

  window.createRiddleDeck = function (deck) {
    const stack = deck.querySelector(".deck-stack");
    const status = deck.querySelector(".deck-status");
    const entry = deck.querySelector("a.enter-riddle");
    const unavailableEntry = deck.querySelector("button.enter-riddle");
    const deckCards = [];

    let front = 0;
    let gesture;
    let dragClick = false;
    let lastWheel = 0;
    let wheelDistance = 0;
    let wheelSwitched = false;

    function element(tag, className, content) {
      const node = document.createElement(tag);
      node.className = className;
      if (content) node.textContent = content;
      return node;
    }

    function logo() {
      const image = element("img", "deck-logo");
      image.src = "../opening/assets/logo-light.png";
      image.alt = "";
      return image;
    }

    function buildDeck(district, href) {
      const route = window.riddleRoutes[district];
      entry.href = href;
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

    return buildDeck;
  };
})();
