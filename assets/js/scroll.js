export function initScroll({ reduceMotion, signal }) {
  const gsap = window.gsap;
  const trigger = window.ScrollTrigger;
  if (gsap && trigger) gsap.registerPlugin(trigger);

  const lenis = !reduceMotion && matchMedia("(pointer: fine)").matches && window.Lenis && gsap && trigger
    ? new window.Lenis({ duration: 1.05, smoothWheel: true, syncTouch: false })
    : null;
  const advance = (time) => lenis?.raf(time * 1000);
  if (lenis) {
    lenis.on("scroll", trigger.update);
    gsap.ticker.add(advance);
  }

  const bar = document.querySelector(".scroll-progress span");
  let frame = 0;
  const update = () => {
    frame = 0;
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
  };
  const requestUpdate = () => { if (!frame) frame = requestAnimationFrame(update); };
  window.addEventListener("scroll", requestUpdate, { passive: true, signal });
  window.addEventListener("resize", requestUpdate, { passive: true, signal });
  update();

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("is-entering");
      observer.unobserve(entry.target);
    }
  }, { threshold: .12 });
  if (!reduceMotion) {
    document.querySelectorAll(".reveal").forEach((element) => {
      if (element.getBoundingClientRect().top >= innerHeight) observer.observe(element);
    });
  }

  signal.addEventListener("abort", () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    if (lenis) {
      gsap.ticker.remove(advance);
      lenis.destroy();
    }
  }, { once: true });
  return { gsap, trigger, lenis };
}
