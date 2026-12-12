const SESSION_KEY = "candy-intro-seen";

export async function showPreloader(reduceMotion) {
  const overlay = document.getElementById("preloader");
  if (reduceMotion || location.hash || !overlay || !HTMLElement.prototype.hasOwnProperty("inert")) return;

  try {
    if (sessionStorage.getItem(SESSION_KEY)) return;
    sessionStorage.setItem(SESSION_KEY, "1");
  } catch {
    // The intro is optional in environments that block session storage.
    return;
  }

  const page = document.querySelectorAll("body > nav, body > main, body > footer, body > a");
  const skip = overlay.querySelector("button");
  const count = overlay.querySelector(".preloader__count");
  const root = document.documentElement;
  overlay.hidden = false;
  root.classList.add("is-loading");
  page.forEach((element) => { element.inert = true; });

  let completed = 0;
  let timeout;
  let skipped = false;
  const images = [...document.querySelectorAll(".header__logo img, .hero__img")];
  const criticalAssets = [
    ...images.map((image) => image.decode()),
    document.fonts.load("600 1em Fredoka"),
    document.fonts.load('400 1em "Plus Jakarta Sans"'),
  ];

  function showProgress() {
    if (skipped || overlay.hidden) return;
    completed += 1;
    const fraction = completed / criticalAssets.length;
    count.textContent = `${Math.floor(fraction * 100)}%`;
    overlay.style.setProperty("--progress", fraction);
  }

  await Promise.race([
    Promise.all(criticalAssets.map((asset) => asset.then(showProgress, showProgress))),
    new Promise((resolve) => { timeout = setTimeout(resolve, 1350); }),
    new Promise((resolve) => {
      skip.onclick = () => { skipped = true; resolve(); };
    }),
  ]);
  clearTimeout(timeout);
  if (!skipped) {
    overlay.classList.add("is-exiting");
    await Promise.race([
      new Promise((resolve) => overlay.addEventListener("transitionend", (event) => {
        if (event.target === overlay) resolve();
      })),
      new Promise((resolve) => setTimeout(resolve, 525)),
      new Promise((resolve) => {
        skip.onclick = () => { skipped = true; resolve(); };
      }),
    ]);
  }

  overlay.hidden = true;
  skip.onclick = null;
  root.classList.remove("is-loading");
  page.forEach((element) => { element.inert = false; });
  if (skipped) document.querySelector(".skip-link").focus();
}
