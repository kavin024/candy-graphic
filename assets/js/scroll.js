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
  const consultation = document.getElementById("consultFab");
  const hero = document.getElementById("top");
  const contact = document.getElementById("contact");
  let frame = 0;
  const update = () => {
    frame = 0;
    const max = document.documentElement.scrollHeight - innerHeight;
    const belowHero = hero.getBoundingClientRect().bottom < innerHeight * .68;
    bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
    consultation.hidden = !belowHero || contact.getBoundingClientRect().top < innerHeight - 50;
  };
  const requestUpdate = () => { if (!frame) frame = requestAnimationFrame(update); };
  window.addEventListener("scroll", requestUpdate, { passive: true, signal });
  window.addEventListener("resize", requestUpdate, { passive: true, signal });
  update();

  const navLinks = [...document.querySelectorAll("#navLinks a")];
  const sections = new Map(navLinks.map((link) => [document.querySelector(link.hash), link]));
  const currentSection = new IntersectionObserver((entries) => {
    const entry = entries.find(({ isIntersecting }) => isIntersecting);
    navLinks.forEach((link) => link.removeAttribute("aria-current"));
    if (entry) sections.get(entry.target).setAttribute("aria-current", "location");
  }, { rootMargin: "-30% 0px -68% 0px" });
  sections.forEach((_link, section) => currentSection.observe(section));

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
    currentSection.disconnect();
    cancelAnimationFrame(frame);
    if (lenis) {
      gsap.ticker.remove(advance);
      lenis.destroy();
    }
  }, { once: true });
  return { gsap, trigger, lenis };
}
