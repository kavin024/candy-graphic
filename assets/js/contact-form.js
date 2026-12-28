/* ==========================================================================
   Candy Graphics — contact-form.js
   Validation plus delivery: POSTs to data-endpoint when configured, otherwise
   hands the composed message off to WhatsApp (the verified channel). No
   invented backend, no stored data.

   With no endpoint configured nothing is sent from the page itself: the
   button becomes "Continue to WhatsApp" and the copy says plainly that the
   message is not sent until Send is pressed inside WhatsApp.
   ========================================================================== */

const WA_NUMBER = "15879362194";
const TEL_HREF = "tel:+15879362194";
const SMS_HREF = "sms:+15879362194";
const SEND_TIMEOUT_MS = 10000;

export function initContactForm() {
  const form = document.getElementById("contactForm");
  const formStatus = document.getElementById("formStatus");
  if (!form || !formStatus) return;

  const submitBtn = form.querySelector("button[type='submit']");
  const submitLabel = submitBtn ? submitBtn.querySelector(".contact__submit-label") : null;
  const routeNote = form.querySelector("[data-form-route]");
  const endpoint = (form.dataset.endpoint || "").trim();
  const defaultLabel = endpoint ? "Send project request" : "Continue to WhatsApp";
  let isSubmitting = false;

  const prefersReduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Button copy matches what actually happens when the form is submitted. */
  if (submitLabel) submitLabel.textContent = defaultLabel;

  function setStatus(type, html) {
    formStatus.className = "alert alert--" + type + " is-visible";
    formStatus.innerHTML = html;
  }
  function clearStatus() {
    formStatus.className = "alert";
    formStatus.innerHTML = "";
  }
  function setRoute(text) {
    if (!routeNote) return;
    routeNote.textContent = text || "";
    if (text) routeNote.removeAttribute("hidden");
    else routeNote.setAttribute("hidden", "");
  }
  function fieldWrap(input) {
    return input ? input.closest(".field") : null;
  }
  function markError(input, message) {
    const wrap = fieldWrap(input);
    if (!wrap) return;
    wrap.classList.add("is-invalid");
    input.setAttribute("aria-invalid", "true");
    const fb = wrap.querySelector(".invalid-feedback");
    if (fb && message) fb.textContent = message;
  }
  function clearError(input) {
    const wrap = fieldWrap(input);
    if (!wrap) return;
    wrap.classList.remove("is-invalid");
    input.removeAttribute("aria-invalid");
  }
  function validateForm() {
    const name = form.querySelector("#name");
    const phone = form.querySelector("#phone");
    const email = form.querySelector("#email");
    const service = form.querySelector("#service");
    const message = form.querySelector("#message");
    const errors = [];

    if (!name.value.trim() || name.value.trim().length < 2) {
      markError(name, "Please enter your name.");
      errors.push(name);
    } else clearError(name);

    const digits = phone.value.replace(/\D/g, "");
    if (phone.value.trim() && digits.length < 7) {
      markError(phone, "Please enter a valid phone number.");
      errors.push(phone);
    } else clearError(phone);

    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim());
    if (!emailOk) {
      markError(email, "Please enter a valid email address.");
      errors.push(email);
    } else clearError(email);

    if (!service.value) {
      markError(service, "Please choose a service.");
      errors.push(service);
    } else clearError(service);

    if (message.value.trim().length < 10) {
      markError(message, "Please tell us a little more (10+ characters).");
      errors.push(message);
    } else clearError(message);

    return errors;
  }

  function burstConfetti(anchor) {
    if (prefersReduced() || !anchor) return;
    const rect = anchor.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const colors = ["#ff4f87", "#ffd84a", "#72e4c1", "#2342e8", "#ff6b2c", "#7b57f6", "#fff3de"];
    for (let i = 0; i < 28; i++) {
      const bit = document.createElement("i");
      const ang = Math.random() * Math.PI * 2;
      const dist = 70 + Math.random() * 160;
      bit.setAttribute("aria-hidden", "true");
      bit.style.cssText =
        "position:fixed;left:" + cx + "px;top:" + cy + "px;width:" + (5 + Math.random() * 6) + "px;height:" +
        (9 + Math.random() * 9) + "px;border-radius:" + (i % 3 === 0 ? "50%" : "2px") +
        ";background:" + colors[i % colors.length] + ";z-index:2500;pointer-events:none;border:1px solid #24151d;" +
        "--cx:" + Math.cos(ang) * dist + "px;--cy:" + (Math.sin(ang) * dist + 120) + "px;--cr:" + (Math.random() * 900 - 450) +
        "deg;animation:confetti-fall " + (0.9 + Math.random() * 0.6) + "s cubic-bezier(.2,.6,.3,1) forwards";
      document.body.appendChild(bit);
      window.setTimeout(() => bit.remove(), 1800);
    }
  }

  function setBusy(busy) {
    isSubmitting = busy;
    if (!submitBtn) return;
    submitBtn.classList.toggle("is-sending", busy);
    if (busy) {
      submitBtn.setAttribute("disabled", "");
      submitBtn.setAttribute("aria-busy", "true");
      if (submitLabel) submitLabel.textContent = endpoint ? "Sending…" : "Opening WhatsApp…";
    } else {
      submitBtn.removeAttribute("disabled");
      submitBtn.removeAttribute("aria-busy");
      if (submitLabel) submitLabel.textContent = defaultLabel;
    }
  }

  function waLinkFor(data) {
    const lines = [
      "Hi Candy Graphics, I'd like to talk about a project.",
      "",
      "Name: " + data.name,
      "Email: " + data.email,
      data.phone ? "Phone: " + data.phone : null,
      "Service: " + data.service,
      "",
      data.message
    ].filter((l) => l !== null);
    return "https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent(lines.join("\n"));
  }

  /* A real anchor click inside the submit gesture is far more reliable than
     window.open(..., "noopener"), which returns null in Chrome even when the
     new tab did open. */
  function openInNewTab(url) {
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.style.display = "none";
    document.body.appendChild(a);
    let clicked = false;
    try {
      a.click();
      clicked = true;
    } catch (err) {
      clicked = false;
    }
    window.setTimeout(() => a.remove(), 1500);
    return clicked;
  }

  form.querySelectorAll(".form-control").forEach((input) => {
    const evt = input.tagName === "SELECT" ? "change" : "input";
    input.addEventListener(evt, () => clearError(input));
    input.addEventListener("blur", () => {
      if (input.hasAttribute("required") && input.value.trim()) clearError(input);
    });
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    clearStatus();
    setRoute("");
    const errors = validateForm();
    if (errors.length) {
      setStatus("error", "Almost there — please check the highlighted fields above and try again.");
      errors[0].focus();
      return;
    }

    const data = {
      name: form.querySelector("#name").value.trim(),
      phone: form.querySelector("#phone").value.trim(),
      email: form.querySelector("#email").value.trim(),
      service: form.querySelector("#service").value,
      message: form.querySelector("#message").value.trim()
    };
    const first = escapeHtml(data.name.split(" ")[0] || "there");
    const waUrl = waLinkFor(data);
    const waFallback = '<a href="' + escapeHtml(waUrl) + '" target="_blank" rel="noopener">open WhatsApp with this message</a>';

    /* ------------------------------------------------------------------
       Configured endpoint: POST the request and report the real outcome.
       ------------------------------------------------------------------ */
    if (endpoint) {
      setBusy(true);
      const controller = typeof AbortController === "function" ? new AbortController() : null;
      let timedOut = false;
      const timeoutId = window.setTimeout(() => {
        timedOut = true;
        if (controller) controller.abort();
      }, SEND_TIMEOUT_MS);

      fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(data),
        signal: controller ? controller.signal : undefined
      })
        .then((res) => {
          if (!res.ok) throw new Error("Request failed: " + res.status);
          return res;
        })
        .then(() => {
          window.clearTimeout(timeoutId);
          setBusy(false);
          setStatus(
            "success",
            "Thanks, " + first + "! Your project request was sent. Prefer to talk now? Call <a href=\"" + TEL_HREF + "\">(587) 936-2194</a>."
          );
          burstConfetti(submitBtn);
          form.reset();
        })
        .catch(() => {
          window.clearTimeout(timeoutId);
          setBusy(false);
          setStatus(
            "error",
            (timedOut
              ? "That took too long to send, so your request may not have gone through. "
              : "We couldn’t send that just now. ") +
              "Please try again, call <a href=\"" + TEL_HREF + "\">(587) 936-2194</a>, or " + waFallback + "."
          );
        });
      return;
    }

    /* ------------------------------------------------------------------
       No endpoint configured: hand off to WhatsApp with the message
       pre-filled. The page itself sends nothing; the visitor reviews and
       presses Send inside WhatsApp. The form keeps its data so they can
       retry if the tab did not open.
       ------------------------------------------------------------------ */
    setBusy(true);
    const clicked = openInNewTab(waUrl);
    setRoute("Nothing has been sent yet. Your message opens in WhatsApp for you to review and press send.");
    setStatus(
      "success",
      clicked
        ? "One more step, " + first + " — WhatsApp should now be open in a new tab with your message ready to send. If it didn’t open, " + waFallback + ", or call <a href=\"" + TEL_HREF + "\">(587) 936-2194</a>."
        : "Your message is ready, " + first + " — " + waFallback + ", or call <a href=\"" + TEL_HREF + "\">(587) 936-2194</a>. Nothing has been sent yet."
    );
    burstConfetti(submitBtn);
    // Release the lock on the next frame so a quick double-click cannot fire twice.
    window.requestAnimationFrame(() => setBusy(false));
  });
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case "&": return "&amp;";
      case "<": return "&lt;";
      case ">": return "&gt;";
      case '"': return "&quot;";
      default: return "&#39;";
    }
  });
}
