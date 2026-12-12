export function initCarousel({ signal }) {
  const carousel = document.querySelector(".service-carousel");
  const deck = carousel.querySelector(".service-grid");
  const cards = [...deck.querySelectorAll(".service-card")];
  const controls = carousel.querySelector(".carousel-controls");
  const status = carousel.querySelector(".carousel-status");
  const middle = Math.floor(cards.length / 2);
  let active = 0;
  let swipe = null;
  let lastDrag = -Infinity;

  function show(index, focus = false) {
    active = (index + cards.length) % cards.length;
    cards.forEach((card, position) => {
      const offset = (position - active + middle + cards.length) % cards.length - middle;
      const distance = Math.abs(offset);
      const slide = card.parentElement;
      slide.style.setProperty("--offset", offset);
      slide.style.setProperty("--distance", distance);
      slide.style.setProperty("--opacity", [1, .74, .36][distance] ?? 0);
      slide.toggleAttribute("data-outside-arc", distance > 2);
      if (distance === 0) card.setAttribute("aria-current", "true");
      else card.removeAttribute("aria-current");
    });
    const current = cards[active];
    deck.dataset.accent = current.dataset.accent;
    status.textContent = `${active + 1} / ${cards.length} · ${current.querySelector("h3").textContent}`;
    if (focus) current.focus({ preventScroll: true });
  }

  carousel.dataset.carouselReady = "";
  carousel.setAttribute("role", "region");
  carousel.setAttribute("aria-roledescription", "carousel");
  carousel.setAttribute("aria-labelledby", "servicesTitle");
  controls.hidden = false;
  show(0);

  deck.addEventListener("focusin", ({ target }) => {
    const index = cards.indexOf(target);
    if (index !== -1 && active !== index) show(index);
  }, { signal });

  controls.addEventListener("click", ({ target }) => {
    const arrow = target.closest("[data-step]");
    if (arrow) show(active + Number(arrow.dataset.step));
  }, { signal });

  carousel.addEventListener("keydown", (event) => {
    const indices = { ArrowLeft: active - 1, ArrowRight: active + 1, Home: 0, End: cards.length - 1 };
    if (!(event.key in indices) || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    show(indices[event.key], cards.includes(event.target));
  }, { signal });

  deck.addEventListener("dragstart", (event) => event.preventDefault(), { signal });
  deck.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    swipe = { id: event.pointerId, x: event.clientX, y: event.clientY, delta: 0, dragging: false };
    lastDrag = -Infinity;
  }, { signal });

  deck.addEventListener("pointermove", (event) => {
    if (!swipe || event.pointerId !== swipe.id) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    if (!swipe.dragging) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
        swipe = null;
        return;
      }
      if (Math.abs(dx) < 10) return;
      swipe.dragging = true;
      deck.setPointerCapture(event.pointerId);
      deck.dataset.dragging = "";
    }
    swipe.delta = dx;
    deck.style.setProperty("--drag", `${Math.max(-105, Math.min(105, dx))}px`);
  }, { signal });

  function release(event) {
    if (!swipe || event.pointerId !== swipe.id) return;
    const { dragging, delta } = swipe;
    swipe = null;
    if (!dragging) return;
    lastDrag = performance.now();
    delete deck.dataset.dragging;
    deck.style.removeProperty("--drag");
    if (event.type === "pointerup" && Math.abs(delta) > 37) show(active - Math.sign(delta));
  }

  deck.addEventListener("pointerup", release, { signal });
  deck.addEventListener("pointercancel", release, { signal });
  deck.addEventListener("lostpointercapture", (event) => {
    if (event.target === deck) release(event);
  }, { signal });
  deck.addEventListener("click", (event) => {
    if (event.detail && performance.now() - lastDrag < 400) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, { capture: true, signal });
}

export function initMarquee({ gsap, trigger, reduceMotion, signal }) {
  if (!gsap || !trigger || reduceMotion) return;

  const marquee = document.getElementById("marquee");
  const track = marquee.querySelector(".marquee__track");
  const group = track.firstElementChild;
  const move = gsap.quickSetter(track, "x", "px");
  let distance = group.getBoundingClientRect().width;
  let offset = 0;
  let speed = -24;
  let scrollSpeed = 0;
  let lastScroll = 0;
  let inView = false;

  function tick(_time, delta) {
    const seconds = Math.min(50, delta) / 1000;
    const momentum = performance.now() - lastScroll < 160 ? scrollSpeed : 0;
    speed += (-24 - momentum - speed) * Math.min(1, seconds * 7);
    if (distance > 0) offset = ((offset + speed * seconds) % distance - distance) % distance;
    move(offset);
  }

  const velocity = trigger.create({
    trigger: marquee,
    start: "top bottom",
    end: "bottom top",
    onUpdate: (instance) => {
      scrollSpeed = gsap.utils.clamp(-210, 210, instance.getVelocity() * .16);
      lastScroll = performance.now();
    },
  });
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting === inView) return;
    inView = entry.isIntersecting;
    if (inView) gsap.ticker.add(tick);
    else gsap.ticker.remove(tick);
  });
  observer.observe(marquee);
  const resize = new ResizeObserver(() => { distance = group.getBoundingClientRect().width; });
  resize.observe(group);
  signal.addEventListener("abort", () => {
    observer.disconnect();
    resize.disconnect();
    gsap.ticker.remove(tick);
    velocity.kill();
  }, { once: true });
}
