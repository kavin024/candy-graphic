(() => {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Header, scroll progress, call button ---------- */
  const header = document.getElementById("header");
  const progress = document.querySelector("#scrollProgress span");
  const callFab = document.getElementById("callFab");
  const contact = document.getElementById("contact");
  const navEl = document.getElementById("mainNav");

  const onScroll = () => {
    header.classList.toggle("is-scrolled", window.scrollY > 30);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`;
    const pastHero = window.scrollY > window.innerHeight * 0.55;
    const contactVisible = contact.getBoundingClientRect().top < window.innerHeight - 120;
    const menuOpen = navEl.classList.contains("show");
    callFab.classList.toggle("is-visible", pastHero && !contactVisible && !menuOpen);
  };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
  navEl.addEventListener("show.bs.offcanvas", () => callFab.classList.remove("is-visible"));
  navEl.addEventListener("hidden.bs.offcanvas", onScroll);

  /* ---------- Active nav link (Bootstrap ScrollSpy) ---------- */
  // Sections are taller than the detection band, so a 0 threshold is required for entries to register.
  new bootstrap.ScrollSpy(document.body, { target: "#navLinks", rootMargin: "-45% 0px -50% 0px", threshold: [0] });

  /* ---------- Offcanvas menu: close, then scroll to the section ---------- */
  const offcanvas = bootstrap.Offcanvas.getOrCreateInstance(navEl);
  navEl.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (e) => {
      if (!navEl.classList.contains("show")) return;
      e.preventDefault();
      const target = document.querySelector(link.getAttribute("href"));
      navEl.addEventListener("hidden.bs.offcanvas", () => target?.scrollIntoView(), { once: true });
      offcanvas.hide();
    });
  });

  /* ---------- Reveal on scroll ---------- */
  const revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduceMotion) {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      }),
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("is-visible"));
  }

  /* ---------- Links that open a specific expertise tab ---------- */
  document.querySelectorAll("[data-tab]").forEach((link) => {
    link.addEventListener("click", () => {
      const tab = document.getElementById(`tab-${link.dataset.tab}`);
      if (tab) bootstrap.Tab.getOrCreateInstance(tab).show();
    });
  });

  /* ---------- Card spotlight ---------- */
  document.querySelectorAll(".service-card").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    });
  });

  /* ---------- Magnetic buttons & hero parallax ---------- */
  if (!reduceMotion && window.matchMedia("(hover: hover)").matches) {
    document.querySelectorAll(".magnetic").forEach((btn) => {
      btn.addEventListener("pointermove", (e) => {
        const r = btn.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) * 0.18;
        const y = (e.clientY - r.top - r.height / 2) * 0.3;
        btn.style.transform = `translate(${x}px, ${y}px)`;
      });
      btn.addEventListener("pointerleave", () => { btn.style.transform = ""; });
    });

    const visual = document.querySelector(".hero__visual");
    const hero = document.querySelector(".hero");
    if (visual && hero) {
      hero.addEventListener("pointermove", (e) => {
        const x = (e.clientX / window.innerWidth - 0.5) * 16;
        const y = (e.clientY / window.innerHeight - 0.5) * 16;
        visual.style.transform = `translate(${x}px, ${y}px)`;
      });
      hero.addEventListener("pointerleave", () => { visual.style.transform = ""; });
    }
  }

  /* ---------- Contact form (Bootstrap validation) ---------- */
  const form = document.getElementById("contactForm");
  const status = document.getElementById("formStatus");
  const PHONE = "+15879362194";

  const setStatus = (msg, type) => {
    status.textContent = msg;
    status.className = `alert alert-${type} mt-3 mb-0`;
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    form.classList.add("was-validated");
    if (!form.checkValidity()) {
      setStatus("Please fill in the highlighted fields.", "danger");
      form.querySelector(":invalid")?.focus();
      return;
    }
    const data = Object.fromEntries(new FormData(form));
    const endpoint = form.dataset.endpoint;

    if (endpoint) {
      const btn = form.querySelector("button[type=submit]");
      btn.disabled = true;
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error(res.statusText);
        form.reset();
        form.classList.remove("was-validated");
        setStatus("Thank you! We’ll be in touch shortly.", "success");
      } catch {
        setStatus("Something went wrong. Please call us at (587) 936-2194.", "danger");
      } finally {
        btn.disabled = false;
      }
      return;
    }

    // No form backend configured: hand the enquiry off as a text message to the agency.
    const body = `Hi Candy Graphics, I'm ${data.name} (${data.email}${data.phone ? ", " + data.phone : ""}). ` +
      `Interested in: ${data.service}. ${data.message}`;
    window.location.href = `sms:${PHONE}?&body=${encodeURIComponent(body)}`;
    setStatus("Opening your messages app — or call us at (587) 936-2194.", "success");
  });

  /* ---------- Stat count-up ---------- */
  const countUp = (el) => {
    const target = Number(el.dataset.count);
    const suffix = el.dataset.suffix || "";
    if (reduceMotion || !Number.isFinite(target)) {
      el.textContent = `${target}${suffix}`;
      return;
    }
    const start = performance.now();
    const duration = 1100;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = `${Math.round(target * eased)}${suffix}`;
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  document.querySelectorAll("[data-count]").forEach((el) => {
    if (!("IntersectionObserver" in window)) { countUp(el); return; }
    const counter = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      countUp(el);
      counter.disconnect();
    }, { threshold: 0.6 });
    counter.observe(el);
  });

  /* ---------- Year ---------- */
  document.getElementById("year").textContent = new Date().getFullYear();
})();
