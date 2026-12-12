export function initProcess({ gsap, trigger, reduceMotion, signal }) {
  if (!gsap || !trigger || reduceMotion) return;
  const media = gsap.matchMedia();
  const story = document.querySelector(".about__story");
  const visual = story.querySelector(".about__visual");
  const pillars = [...story.querySelectorAll(".pillar")];
  const process = document.querySelector(".process-map");
  const nodes = [...process.querySelectorAll(".process__step")];

  media.add("(min-width: 861px) and (min-height: 650px) and (prefers-reduced-motion: no-preference)", () => {
    story.dataset.storyMotion = "";
    function showPhase(pillar) {
      visual.dataset.phase = pillar.dataset.phase;
      pillars.forEach((item) => item.toggleAttribute("data-current", item === pillar));
    }
    showPhase(pillars[0]);

    const phases = pillars.map((pillar, index) => trigger.create({
      trigger: pillar,
      start: "top 57%",
      onEnter: () => showPhase(pillar),
      onLeaveBack: () => showPhase(pillars[Math.max(0, index - 1)]),
    }));

    return () => {
      phases.forEach((phase) => phase.kill());
      delete story.dataset.storyMotion;
      delete visual.dataset.phase;
      pillars.forEach((pillar) => pillar.removeAttribute("data-current"));
    };
  });

  media.add("(prefers-reduced-motion: no-preference)", () => {
    const fills = gsap.timeline({
      defaults: { ease: "none", duration: 1 },
      scrollTrigger: {
        trigger: process,
        start: "top 92%",
        end: "bottom 53%",
        scrub: true,
        onUpdate: ({ progress }) => {
          nodes.forEach((node, index) => node.toggleAttribute("data-lit", progress >= (index + .15) / nodes.length));
        },
      },
    });
    fills.fromTo(".process-map__fill-x", { scaleX: 0, transformOrigin: "left" }, { scaleX: 1 }, 0);
    fills.fromTo(".process-map__fill-y", { scaleY: 0, transformOrigin: "top" }, { scaleY: 1 }, 0);
    process.dataset.drawing = "";
    return () => {
      delete process.dataset.drawing;
      nodes.forEach((node) => node.removeAttribute("data-lit"));
    };
  });

  signal.addEventListener("abort", () => media.revert(), { once: true });
}
