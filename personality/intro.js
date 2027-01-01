(() => {
  "use strict";

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const dot = document.querySelector(".title-dot");
  const peek = document.querySelector(".title-peek");
  function startPeek() {
    if (!reduced.matches) dot.dataset.peeking = "";
  }
  peek.addEventListener("pointerenter", startPeek);
  peek.addEventListener("click", startPeek);
  dot.addEventListener("animationend", () => delete dot.dataset.peeking);

  document.querySelector(".test-start").addEventListener("click", () => {
    document.querySelector(".test-status").textContent = "测试题目准备中";
  });
})();
