export function initProduction({ gsap, trigger, lenis, reduceMotion, signal }) {
  const viewport = document.querySelector(".production__viewport");
  const track = viewport.querySelector(".production-grid");
  const cards = [...track.querySelectorAll("article")];
  cards.forEach((card) => setUpPreview(card, reduceMotion, signal));
  if (!gsap || !trigger || reduceMotion) return;

  const media = gsap.matchMedia();
  media.add("(min-width: 861px) and (min-height: 650px) and (prefers-reduced-motion: no-preference)", () => {
    const events = new AbortController();
    viewport.dataset.horizontal = "";
    const distance = () => track.scrollWidth - viewport.clientWidth;
    const slides = gsap.to(track, {
      x: () => -distance(),
      ease: "none",
      scrollTrigger: {
        trigger: viewport,
        start: () => `top ${document.getElementById("header").offsetHeight + 25}px`,
        end: () => `+=${distance()}`,
        pin: true,
        scrub: true,
        invalidateOnRefresh: true,
      },
    });

    for (const card of cards) card.tabIndex = 0;
    viewport.addEventListener("focusin", (event) => {
      const card = event.target.closest("article");
      if (!card || distance() <= 0) return;
      const viewportRect = viewport.getBoundingClientRect();
      const cardRect = card.getBoundingClientRect();
      if (cardRect.left >= viewportRect.left && cardRect.right <= viewportRect.right) return;
      const offset = card.parentElement.offsetLeft - track.firstElementChild.offsetLeft;
      const target = slides.scrollTrigger.start + gsap.utils.clamp(0, distance(), offset);
      if (lenis) lenis.scrollTo(target, { immediate: true, force: true });
      else window.scrollTo(0, target);
    }, { signal: events.signal });

    viewport.addEventListener("keydown", (event) => {
      const index = cards.indexOf(event.target);
      const keys = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: cards.length - 1 };
      if (index < 0 || !(event.key in keys)) return;
      event.preventDefault();
      cards[gsap.utils.clamp(0, cards.length - 1, keys[event.key])].focus({ preventScroll: true });
    }, { signal: events.signal });

    return () => {
      events.abort();
      delete viewport.dataset.horizontal;
      for (const card of cards) card.removeAttribute("tabindex");
    };
  });
  signal.addEventListener("abort", () => media.revert(), { once: true });
}

function setUpPreview(card, reduceMotion, signal) {
  const source = card.dataset.preview;
  if (!source) return;

  const title = card.querySelector("h3").textContent;
  const video = document.createElement("video");
  video.className = "bento__preview";
  video.muted = true;
  video.playsInline = true;
  video.loop = true;
  video.preload = "none";
  video.setAttribute("aria-hidden", "true");
  card.prepend(video);

  const button = document.createElement("button");
  button.className = "btn btn-glass bento__toggle";
  button.type = "button";
  card.append(button);
  let requested = false;
  const update = () => {
    button.textContent = requested ? "Pause preview" : "Play preview";
    button.setAttribute("aria-label", `${button.textContent} for ${title}`);
  };
  update();

  const hidePreview = () => { card.removeAttribute("data-playing"); };
  const play = () => {
    if (!video.getAttribute("src")) video.src = source;
    video.play().catch(hidePreview);
  };

  video.addEventListener("playing", () => { card.dataset.playing = ""; }, { signal });
  video.addEventListener("pause", hidePreview, { signal });
  video.addEventListener("error", () => {
    requested = false;
    hidePreview();
    button.textContent = "Preview unavailable";
    button.disabled = true;
  }, { signal });
  button.addEventListener("click", () => {
    requested = !requested;
    update();
    if (requested) play();
    else video.pause();
  }, { signal });

  if (!reduceMotion) {
    card.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") play(); }, { signal });
    card.addEventListener("pointerleave", () => { if (!requested) video.pause(); }, { signal });
  }
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) return;
    video.pause();
    requested = false;
    if (!button.disabled) update();
  });
  observer.observe(card);
  signal.addEventListener("abort", () => {
    observer.disconnect();
    video.pause();
  }, { once: true });
}

export function initPrintAndProof({ gsap, trigger, reduceMotion, signal }) {
  if (!gsap || !trigger || reduceMotion) return;
  const visual = document.querySelector(".printing__visual");
  const layers = [...visual.querySelectorAll(".print-layer")];
  const art = visual.querySelector(".printing__card");
  const lid = visual.querySelector(".delivery-box__lid");

  const timeline = gsap.timeline({
    defaults: { ease: "power2.inOut" },
    scrollTrigger: { trigger: visual, start: "top 88%", end: "bottom 55%", scrub: .35 },
  });
  layers.forEach((layer, index) => {
    const offsets = [[-115, -40, -27], [120, -24, 24], [-38, -122, 13]];
    const [xPercent, yPercent, rotation] = offsets[index];
    timeline.fromTo(layer, { xPercent: 0, yPercent: 0, rotation: 0 }, { xPercent, yPercent, rotation, duration: .48 }, index * .045);
  });
  timeline.to(art, { yPercent: -11, rotation: -6, duration: .48 }, 0);
  timeline.to([...layers, art], { xPercent: 0, yPercent: 70, rotation: 0, scale: .15, opacity: 0, duration: .55 }, .54);
  timeline.fromTo(lid, { rotateX: 65 }, { rotateX: 0, duration: .3 }, .97);

  const proof = document.getElementById("proof");
  const counters = [...proof.querySelectorAll("[data-total]")];
  const countUp = [];
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    counters.forEach((element) => {
      const total = Number(element.dataset.total);
      const suffix = element.dataset.suffix ?? "";
      const count = { value: total > 1000 ? total - 25 : 0 };
      countUp.push(gsap.to(count, {
        value: total,
        duration: .95,
        ease: "power3.out",
        onUpdate: () => { element.textContent = `${Math.round(count.value)}${suffix}`; },
      }));
    });
  }, { threshold: .35 });
  observer.observe(proof.querySelector(".proof__stats"));
  signal.addEventListener("abort", () => {
    timeline.scrollTrigger.kill();
    timeline.kill();
    observer.disconnect();
    countUp.forEach((tween) => tween.kill());
  }, { once: true });
}
