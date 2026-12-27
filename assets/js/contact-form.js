/* ==========================================================================
   Candy Graphics — contact-form.js
   Validation plus delivery: POSTs to data-endpoint when configured, otherwise
   hands the composed message off to WhatsApp (the verified channel). No
   invented backend, no stored data.
   ========================================================================== */

const WA_NUMBER = "15879362194";
const TEL_HREF = "tel:+15879362194";
const SMS_HREF = "sms:+15879362194";

export function initContactForm() {
  const form = document.getElementById("contactForm");
  const formStatus = document.getElementById("formStatus");
  if (!form || !formStatus) return;

  const prefersReduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function setStatus(type, html) {
    formStatus.className = "alert alert--" + type + " is-visible";
    formStatus.innerHTML = html;
  }
  function clearStatus() {
    formStatus.className = "alert";
    formStatus.innerHTML = "";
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

  form.querySelectorAll(".form-control").forEach((input) => {
    const evt = input.tagName === "SELECT" ? "change" : "input";
    input.addEventListener(evt, () => clearError(input));
    input.addEventListener("blur", () => {
      if (input.hasAttribute("required") && input.value.trim()) clearError(input);
    });
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    clearStatus();
    const errors = validateForm();
    if (errors.length) {
      setStatus("error", "Almost there — please check the highlighted fields above and try again.");
      errors[0].focus();
      return;
    }

    const submitBtn = form.querySelector("button[type='submit']");
    const submitLabel = submitBtn ? submitBtn.querySelector(".contact__submit-label") : null;
    const data = {
      name: form.querySelector("#name").value.trim(),
      phone: form.querySelector("#phone").value.trim(),
      email: form.querySelector("#email").value.trim(),
      service: form.querySelector("#service").value,
      message: form.querySelector("#message").value.trim()
    };
    const endpoint = (form.dataset.endpoint || "").trim();
    const first = data.name.split(" ")[0] || "there";

    const finish = (ok, html) => {
      setStatus(ok ? "success" : "error", html);
      if (submitBtn) {
        submitBtn.classList.remove("is-sending");
        submitBtn.removeAttribute("disabled");
        submitBtn.removeAttribute("aria-busy");
        if (submitLabel) submitLabel.textContent = "Send message";
      }
    };

    if (submitBtn) {
      submitBtn.classList.add("is-sending");
      submitBtn.setAttribute("disabled", "");
      submitBtn.setAttribute("aria-busy", "true");
      if (submitLabel) submitLabel.textContent = "Sending…";
    }

    if (endpoint) {
      fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(data)
      })
        .then((res) => {
          if (!res.ok) throw new Error("Request failed: " + res.status);
          return res;
        })
        .then(() => {
          finish(
            true,
            "Thanks, " + escapeHtml(first) + "! Your message is on its way — we’ll get back to you within one business day. Prefer to talk now? Call <a href=\"" + TEL_HREF + "\">(587) 936-2194</a>."
          );
          burstConfetti(submitBtn);
          form.reset();
        })
        .catch(() => {
          finish(
            false,
            "We couldn’t send that just now. Please try again, call <a href=\"" + TEL_HREF + "\">(587) 936-2194</a>, or <a href=\"https://wa.me/" + WA_NUMBER + "\" target=\"_blank\" rel=\"noopener\">message us on WhatsApp</a>."
          );
        });
      return;
    }

    // No endpoint configured: hand off to WhatsApp with everything pre-filled.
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
    const waUrl = "https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent(lines.join("\n"));
    let opened = null;
    try {
      opened = window.open(waUrl, "_blank", "noopener");
    } catch (err) {
      opened = null;
    }
    window.setTimeout(() => {
      if (opened) {
        finish(
          true,
          "Thanks, " + escapeHtml(first) + "! WhatsApp should now be open with your message ready to send. If it didn’t open, <a href=\"" +
            waUrl + "\" target=\"_blank\" rel=\"noopener\">tap here</a>, text <a href=\"" + SMS_HREF + "\">(587) 936-2194</a>, or call us."
        );
        burstConfetti(submitBtn);
        form.reset();
      } else {
        finish(
          true,
          "Your message is ready — <a href=\"" + waUrl + "\" target=\"_blank\" rel=\"noopener\">send it on WhatsApp</a> or text us at <a href=\"" + SMS_HREF + "\">(587) 936-2194</a>. We’ll reply within one business day."
        );
        burstConfetti(submitBtn);
      }
    }, 120);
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
