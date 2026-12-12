export function initExpertise({ gsap, trigger, reduceMotion, signal }) {
  const expertise = document.getElementById("expertise");
  const panels = [...expertise.querySelectorAll(".tab-pane")];
  const tabs = expertise.querySelectorAll(".expertise-tabs a");
  const gradients = expertise.querySelectorAll(".expertise__gradients span");
  let active = -1;

  function highlight(index) {
    if (index === active) return;
    if (active !== -1) {
      tabs[active].removeAttribute("aria-current");
      gradients[active].classList.remove("is-current");
    }
    active = index;
    tabs[active].setAttribute("aria-current", "location");
    gradients[active].classList.add("is-current");
  }
  highlight(0);

  const observer = new IntersectionObserver((entries) => {
    const current = entries.find((entry) => entry.isIntersecting);
    if (current) highlight(panels.indexOf(current.target));
  }, { rootMargin: "-40% 0px -59% 0px" });
  panels.forEach((panel) => observer.observe(panel));

  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[data-tab]");
    if (!link || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const panel = document.getElementById(`panel-${link.dataset.tab}`);
    if (!panel) return;
    event.preventDefault();
    if (location.hash !== `#${panel.id}`) history.pushState(null, "", `#${panel.id}`);
    panel.focus({ preventScroll: true });
    panel.scrollIntoView({ block: "start" });
    highlight(panels.indexOf(panel));
  }, { signal });

  const media = gsap && trigger && !reduceMotion ? gsap.matchMedia() : null;
  media?.add("(min-width: 861px) and (prefers-reduced-motion: no-preference)", () => {
    panels.forEach((panel) => {
      const mediaLayer = panel.querySelector(".panel__media");
      const word = panel.querySelector(".panel__word");
      const timeline = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: panel, start: "top bottom", end: "bottom top", scrub: .45 },
      });
      timeline.fromTo(mediaLayer, { y: 28, rotationY: -13, rotationZ: -2 }, { y: -28, rotationY: 12, rotationZ: 2 }, 0);
      timeline.fromTo(word, { xPercent: -12, yPercent: 16 }, { xPercent: 5, yPercent: -18 }, 0);
    });
  });

  signal.addEventListener("abort", () => {
    observer.disconnect();
    media?.revert();
  }, { once: true });
}
