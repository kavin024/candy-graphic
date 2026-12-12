export function initMagnetism({ gsap, reduceMotion, signal }) {
  if (!gsap || reduceMotion || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;

  for (const element of document.querySelectorAll(".magnetic")) {
    const moveX = gsap.quickTo(element, "x", { duration: .5, ease: "power3.out" });
    const moveY = gsap.quickTo(element, "y", { duration: .5, ease: "power3.out" });
    let bounds;
    element.addEventListener("pointerenter", () => { bounds = element.getBoundingClientRect(); }, { signal });
    element.addEventListener("pointermove", (event) => {
      if (!bounds || event.pointerType !== "mouse") return;
      moveX((event.clientX - bounds.left - bounds.width / 2) * .17);
      moveY((event.clientY - bounds.top - bounds.height / 2) * .23);
    }, { signal });
    element.addEventListener("pointerleave", () => { moveX(0); moveY(0); }, { signal });
    signal.addEventListener("abort", () => {
      moveX.tween.kill();
      moveY.tween.kill();
    }, { once: true });
  }
}

export function initCursor({ gsap, reduceMotion, signal }) {
  const pointer = matchMedia("(hover: hover) and (pointer: fine)");
  if (!gsap || reduceMotion || !pointer.matches) return;
  const cursor = document.querySelector(".site-cursor");
  const x = gsap.quickTo(cursor, "x", { duration: .24, ease: "power3.out" });
  const y = gsap.quickTo(cursor, "y", { duration: .24, ease: "power3.out" });

  function hide() {
    cursor.hidden = true;
    x.tween.pause();
    y.tween.pause();
  }

  document.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || !pointer.matches) return hide();
    if (cursor.hidden) {
      x(event.clientX, event.clientX);
      y(event.clientY, event.clientY);
      cursor.hidden = false;
    } else {
      x(event.clientX);
      y(event.clientY);
    }
    cursor.toggleAttribute("data-interactive", Boolean(event.target.closest("a, button, summary, input, select, textarea")));
  }, { passive: true, signal });
  document.documentElement.addEventListener("pointerleave", hide, { signal });
  window.addEventListener("blur", hide, { signal });
  signal.addEventListener("abort", () => {
    x.tween.kill();
    y.tween.kill();
    cursor.hidden = true;
  }, { once: true });
}
