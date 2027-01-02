(() => {
  "use strict";

  const bank = window.personalityQuestions;
  const root = document.querySelector("#quiz");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const draftKey = "xiangjiang2035.personality.draft";
  const resultKey = "xiangjiang2035.personality.result";
  const pageParams = new URLSearchParams(location.search);
  const fromAlbum = pageParams.get("from") === "album";
  if (fromAlbum) {
    const back = document.querySelector(".quiz-back");
    back.href = "../album/index.html";
    back.lastChild.textContent = "返回图鉴";
    document.body.dataset.fromAlbum = "";
  }
  const profiles = {
    HL: {
      quote: "一座城市最动人的故事，藏在普通人的日常里。",
      copy: "你总能在一座城市的旧街巷中，发现那些被时间留下来的生活痕迹。",
      modes: { similarity: "沿着熟悉的烟火气，寻找城市的旧时记忆", contrast: "暂别旧时光，去看看城市正在发生的新故事", unknown: "去一条未曾走过的街道，拾起陌生的城市记忆" }
    },
    HC: {
      quote: "旧故事从未结束，只是换了一种方式继续。",
      copy: "你喜欢穿梭于城市的过去与现在，在传统和创意的碰撞中发现新的可能。",
      modes: { similarity: "在时间的交界处，寻找新旧相遇的痕迹", contrast: "放下对设计的期待，感受未经修饰的城市日常", unknown: "走向没有预告的下一站，让城市自己讲述故事" }
    },
    LC: {
      quote: "好玩的城市，从来不只有一种走法。",
      copy: "你善于在平凡的城市生活中寻找新鲜感，让每一个不经意的转角成为惊喜。",
      modes: { similarity: "在热闹的街头，收集那些有趣的生活灵感", contrast: "试着慢一点，听听城市过去的故事", unknown: "不做攻略，让下一个转角决定你的旅程" }
    }
  };
  const cardFan = `<div class="result-fan" aria-hidden="true">${["red", "dark", "black"].map(asset =>
    `<div class="result-card"><img src="assets/result/card-logo-${asset}.png" alt=""></div>`).join("")}</div>`;

  function read(key) {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      return saved?.version === bank.version ? saved : null;
    } catch { return null; }
  }
  function save(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify({ version: bank.version, ...data }));
    } catch {
      // The active test still runs if persistent storage is unavailable.
    }
  }

  const draft = read(draftKey);
  let answers = draft?.answers ?? {};
  let step = Number.isInteger(draft?.step) && bank.questions[draft.step] ? draft.step : 0;

  function show(view, html) {
    root.dataset.view = view;
    root.innerHTML = html;
    window.scrollTo(0, 0);
    root.querySelector("h1").focus({ preventScroll: true });
  }
  function saveDraft(stage = "question") {
    save(draftKey, { answers, step, stage });
  }

  function showQuestion(candidates) {
    const tie = Boolean(candidates);
    const question = tie ? bank.tieBreak : bank.questions[step];
    const options = tie ? question.options.filter(option => candidates.includes(option.id)) : question.options;
    const title = tie ? "最后确认" : `${question.id}｜${question.stage}`;
    show(tie ? "tie" : "question", `
      <section class="question-panel">
        <p class="question-stage">${title}</p>
        <h1 id="quiz-question" class="quiz-heading" tabindex="-1">${question.prompt}</h1>
        <form>
          <div class="quiz-options ${tie ? "tie-options" : ""}" role="radiogroup" aria-labelledby="quiz-question">
            ${options.map((option, index) => `
              <label class="quiz-option">
                <input type="radio" name="choice" value="${option.id}" required ${!tie && answers[question.id] === option.id ? "checked" : ""}>
                <span class="choice-title">${String.fromCharCode(65 + index)}. ${option.label}</span>
                ${option.image ? `<span class="choice-detail">${option.subtitle}</span><img class="choice-photo" src="${option.image}" alt="">` : ""}
              </label>`).join("")}
          </div>
          <div class="quiz-actions">
            ${step || tie ? '<button type="button" class="quiz-back-step">上一题</button>' : ""}
            <button type="submit" class="quiz-button" disabled>${tie || step === bank.questions.length - 1 ? "查看结果" : "下一题"}</button>
          </div>
        </form>
      </section>`);
    const form = root.querySelector("form");
    const next = form.querySelector('[type="submit"]');
    const selected = () => new FormData(form).get("choice");
    next.disabled = !selected();
    form.addEventListener("change", () => {
      if (!tie) {
        answers = { ...answers, [question.id]: selected() };
        saveDraft();
      }
      next.disabled = !selected();
    });
    form.querySelector(".quiz-back-step")?.addEventListener("click", () => {
      if (!tie) step--;
      saveDraft();
      showQuestion();
    });
    form.addEventListener("submit", event => {
      event.preventDefault();
      const value = selected();
      if (!root.contains(form) || !options.some(option => option.id === value)) return;
      if (!tie) {
        answers = { ...answers, [question.id]: value };
        if (step < bank.questions.length - 1) {
          step++;
          saveDraft();
          showQuestion();
          return;
        }
      }
      resolveResult(tie ? value : null);
    });
  }

  function resolveResult(choice) {
    const result = evaluatePersonality(answers, bank.questions, choice);
    if (result.status === "needs_tiebreak") {
      saveDraft("tie");
      showQuestion(result.candidates);
      return;
    }
    if (result.status !== "complete") {
      step = Math.max(0, bank.questions.findIndex(q => !q.options.some(o => o.id === answers[q.id])));
      showQuestion();
      return;
    }
    saveDraft();
    show("loading", `<section class="loading-panel">${cardFan}
      <h1 class="quiz-heading" tabindex="-1" role="status">正在整理你的城市线索</h1>
      <div class="waiting-dots" aria-hidden="true"><span></span><span></span><span></span></div></section>`);
    window.setTimeout(() => {
      save(resultKey, { answers, ...result });
      saveDraft("result");
      showResult(result);
    }, reduced.matches ? 240 : 1550);
  }

  function showResult(result) {
    const persona = bank.personas.find(item => item.id === result.personaId);
    const profile = profiles[persona.id];
    show("result", `
      <section class="result-panel" data-persona="${persona.id}" style="--accent:${persona.accent}">
        <div class="result-center">
          <h1 class="result-title" tabindex="-1"><img src="assets/result/title-${persona.id.toLowerCase()}.svg" alt="${persona.name}"></h1>
          <p class="result-quote">${profile.quote}</p>
          <p class="result-description">${profile.copy}</p>
          <section class="axis-panel">
            <h2>你的城市探索倾向</h2>
            ${bank.axes.map(({ id, label }) => `
              <div class="axis-row">
                <label for="score-${id}">${label}</label>
                <span>${result.scores[id]} / 6</span>
                <meter id="score-${id}" min="0" max="6" value="${result.scores[id]}"></meter>
              </div>`).join("")}
            ${result.tieBreakChoice && persona.axes.some(axis => result.scores[axis] === 0) ? '<p class="tie-note">第二偏好由补充选择确定。</p>' : ""}
          </section>
          ${cardFan}
          <button type="button" class="quiz-back-step retake">重新测试</button>
        </div>
        <button type="button" class="open-modes" aria-controls="exploration-modes" aria-expanded="false">${fromAlbum ? "继续探索" : "开启探索"} <img src="assets/result/explore-arrow.svg" alt=""></button>
        <aside class="mode-drawer" id="exploration-modes" hidden>
          <h2 tabindex="-1">选择你的探索模式</h2>
          ${Object.entries(window.explorationModes).map(([id, mode]) => `
            <a class="mode-link" href="explore.html?persona=${persona.id}&amp;mode=${id}">
              <img class="mode-icon" src="assets/result/mode-${mode.icon}.svg" alt="">
              <span><strong>${mode.label}</strong><small>${profile.modes[id]}</small></span>
            </a>`).join("")}
        </aside>
      </section>`);
    root.querySelector(".retake").addEventListener("click", () => {
      if (pageParams.has("profile")) {
        pageParams.delete("profile");
        history.replaceState(null, "", "?" + pageParams);
      }
      answers = {};
      step = 0;
      saveDraft();
      showQuestion();
    });
    const open = root.querySelector(".open-modes");
    const drawer = root.querySelector(".mode-drawer");
    open.addEventListener("click", () => {
      drawer.hidden = !drawer.hidden;
      open.setAttribute("aria-expanded", String(!drawer.hidden));
      open.hidden = !drawer.hidden;
      if (!drawer.hidden) drawer.querySelector("h2").focus({ preventScroll: matchMedia("(min-width: 1051px)").matches });
    });
    drawer.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        drawer.hidden = true;
        open.hidden = false;
        open.setAttribute("aria-expanded", "false");
        open.focus();
      }
    });
    if (new URLSearchParams(location.search).has("modes")) open.click();
  }

  const dot = document.querySelector(".title-dot");
  const peek = document.querySelector(".title-peek");
  for (const event of ["pointerenter", "click"]) {
    peek.addEventListener(event, () => { if (!reduced.matches) dot.dataset.peeking = ""; });
  }
  dot.addEventListener("animationend", () => delete dot.dataset.peeking);

  const saved = read(resultKey);
  if ((draft?.stage === "result" || (fromAlbum && pageParams.has("profile"))) && saved) {
    const result = evaluatePersonality(saved.answers, bank.questions, saved.tieBreakChoice);
    if (result.status === "complete") {
      showResult(result);
      return;
    }
  }
  if (draft?.stage === "tie") {
    const result = evaluatePersonality(answers, bank.questions);
    if (result.status === "needs_tiebreak") {
      showQuestion(result.candidates);
      return;
    }
  }
  showQuestion();
})();
