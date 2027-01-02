(() => {
  "use strict";

  const params = new URLSearchParams(location.search);
  const persona = window.personalityQuestions.personas.find(item => item.id === params.get("persona"));
  const modeId = params.get("mode");
  const mode = Object.hasOwn(window.explorationModes, modeId) && window.explorationModes[modeId];
  if (!persona || !mode) {
    document.querySelector(".explore-empty").hidden = false;
    return;
  }

  const candidates = window.explorationRoutes[persona.id][modeId];
  const previous = params.get("map");
  const map = candidates.includes(previous) ? previous : candidates[Math.floor(Math.random() * candidates.length)];
  if (previous !== map) {
    params.set("map", map);
    history.replaceState(null, "", "?" + params);
  }

  const heading = document.querySelector(".explore-heading");
  heading.dataset.persona = persona.id;
  const title = document.createElement("img");
  title.src = `assets/result/title-${persona.id.toLowerCase()}.svg`;
  title.alt = persona.name;
  heading.querySelector("h1").append(title);
  heading.querySelector(".explore-mode").textContent = mode.label;
  document.title = `${persona.name} · ${mode.label} · 字造长沙`;
  heading.hidden = false;

  const deck = document.querySelector(".deck");
  const mapParams = new URLSearchParams({ from: "explore", persona: persona.id, mode: modeId });
  window.createRiddleDeck(deck)(map, `../riddles/index.html?${mapParams}#${map}`);
  deck.hidden = false;
})();
