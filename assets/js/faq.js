export function initFaq({ reduceMotion, signal }) {
  const faq = document.getElementById("faqAccordion");
  const items = [...faq.querySelectorAll("details")];
  const animations = new Set();
  const timing = { duration: 360, easing: "cubic-bezier(.22, 1, .36, 1)" };

  function sync() {
    items.forEach((item) => item.querySelector("summary").setAttribute("aria-expanded", item.open));
  }

  function animate(item, frames, options) {
    const animation = item.animate(frames, { ...timing, ...options });
    animations.add(animation);
    const cleanup = () => animations.delete(animation);
    animation.finished.then(cleanup, cleanup);
  }

  sync();
  items.forEach((item) => item.addEventListener("toggle", sync, { signal }));
  if (reduceMotion || !Element.prototype.animate) return;

  faq.addEventListener("click", (event) => {
    const summary = event.target.closest("summary");
    if (!summary) return;
    event.preventDefault();

    const positions = items.map((item) => item.getBoundingClientRect());
    animations.forEach((animation) => animation.cancel());
    const item = summary.parentElement;
    item.open = !item.open;
    sync();

    items.forEach((panel, index) => {
      const before = positions[index];
      const after = panel.getBoundingClientRect();
      const delta = before.top - after.top;
      if (Math.abs(delta) > 1) animate(panel, [{ transform: `translateY(${delta}px)` }, { transform: "none" }]);
      if (Math.abs(before.height - after.height) > 1) {
        animate(panel, [{ transform: `scaleY(${before.height / after.height})` }, { transform: "none" }], { pseudoElement: "::before" });
      }
    });
    if (item.open) {
      const answer = item.querySelector(".accordion-body");
      animate(answer, [{ opacity: 0, transform: "translateY(-.35rem) scaleY(.8)" }, { opacity: 1, transform: "none" }]);
    }
  }, { signal });

  signal.addEventListener("abort", () => animations.forEach((animation) => animation.cancel()), { once: true });
}
