(() => {
  "use strict";

  const wall = document.querySelector("[data-card-wall]");
  const decorative = wall.getAttribute("aria-hidden") === "true";
  const groups = ["008", "009", "006", "007"].map(id => [...window.riddleData[id].tiles]
    .sort((a, b) => a.key.localeCompare(b.key)));
  const rows = [[], [], []];
  // Interleave the four places, then distribute the 45 separate clues across three tracks.
  const count = Math.max(...groups.map(group => group.length));
  let index = 0;
  for (let slot = 0; slot < count; slot++) {
    for (const group of groups) {
      const tile = group[slot];
      if (tile) rows[index++ % rows.length].push(tile);
    }
  }

  function makeCard(tile, hint) {
    const card = document.createElement(decorative ? "div" : "button");
    card.className = "catalog-card";
    card.dataset.clue = tile.key;
    if (!decorative) {
      card.type = "button";
      card.setAttribute("aria-label", `「${tile.c}」字卡，${tile.h}`);
      card.setAttribute("aria-pressed", String(hint));
      card.addEventListener("click", () => {
        card.setAttribute("aria-pressed", String(card.toggleAttribute("data-hint")));
      });
    }
    card.toggleAttribute("data-hint", hint);
    const stack = document.createElement("span");
    stack.className = "card-stack";
    for (const side of ["cover", "hint"]) {
      const face = document.createElement("span");
      face.className = `card-face ${side}`;
      face.setAttribute("aria-hidden", "true");
      const logo = document.createElement("img");
      logo.alt = "";
      logo.src = `../opening/assets/logo-${side === "cover" ? "red" : "light"}.png`;
      face.append(logo);
      if (side === "hint") {
        const clue = document.createElement("span");
        clue.className = "card-copy";
        clue.textContent = tile.h;
        face.append(clue);
      }
      stack.append(face);
    }
    card.append(stack);
    return card;
  }

  const board = document.createElement("div");
  board.className = "catalog-board";
  rows.forEach((tiles, rowIndex) => {
    const row = document.createElement("div");
    row.className = "catalog-row";
    // Two copies with opposite parity keep the covers alternating across the seam.
    const entries = decorative ? [...tiles, ...tiles] : tiles;
    entries.forEach((tile, position) => row.append(makeCard(tile, (position + rowIndex) % 2 === 1)));
    if (decorative) row.append(...[...row.children].map(card => card.cloneNode(true)));
    board.append(row);
  });
  wall.append(board);
})();
