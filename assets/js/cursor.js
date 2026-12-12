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
