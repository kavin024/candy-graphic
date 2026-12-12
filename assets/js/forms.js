const PHONE = "+15879362194";

export function initForms({ reduceMotion, signal }) {
  const form = document.getElementById("contactForm");
  const status = document.getElementById("formStatus");
  const submit = form.querySelector("button[type=submit]");
  const inputs = [...form.querySelectorAll("[required]")];
  submit.disabled = false;
  form.noValidate = true;

  function describeErrors() {
    inputs.forEach((input) => {
      const feedback = input.parentElement.querySelector(".invalid-feedback");
      if (!input.validity.valid && form.classList.contains("was-validated")) {
        feedback.id = `${input.id}Error`;
        input.setAttribute("aria-invalid", "true");
        input.setAttribute("aria-describedby", feedback.id);
      } else {
        input.removeAttribute("aria-invalid");
        input.removeAttribute("aria-describedby");
      }
    });
  }

  function setStatus(message, type) {
    status.textContent = message;
    status.className = `alert alert-${type}`;
  }

  form.addEventListener("input", describeErrors, { signal });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    form.classList.add("was-validated");
    describeErrors();
    if (!form.checkValidity()) {
      setStatus("Please fill in the highlighted fields.", "danger");
      form.querySelector(":invalid")?.focus();
      return;
    }

    const data = Object.fromEntries(new FormData(form));
    const endpoint = form.dataset.endpoint;
    if (endpoint) {
      submit.disabled = true;
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(data),
          signal,
        });
        if (!response.ok) throw new Error(response.statusText);
        form.reset();
        form.classList.remove("was-validated");
        describeErrors();
        setStatus("Thank you! We’ll be in touch shortly.", "success");
        if (!reduceMotion) celebrate(submit, signal);
      } catch {
        if (!signal.aborted) setStatus("Something went wrong. Please call us at (587) 936-2194.", "danger");
      } finally {
        submit.disabled = false;
      }
      return;
    }

    const body = `Hi Candy Graphics, I'm ${data.name} (${data.email}${data.phone ? ", " + data.phone : ""}). ` +
      `Interested in: ${data.service}. ${data.message}`;
    window.location.href = `sms:${PHONE}?&body=${encodeURIComponent(body)}`;
    setStatus("Opening your messages app — or call us at (587) 936-2194.", "success");
  }, { signal });
}

function celebrate(button, signal) {
  const colors = ["var(--pink)", "var(--yellow)", "var(--aqua)", "var(--violet)", "var(--coral)"];
  const bounds = button.getBoundingClientRect();
  const burst = document.createElement("span");
  burst.className = "confetti";
  burst.setAttribute("aria-hidden", "true");
  burst.style.left = `${bounds.left + bounds.width / 2}px`;
  burst.style.top = `${bounds.top + bounds.height / 2}px`;
  document.body.append(burst);

  const particles = Array.from({ length: 18 }, (_, index) => {
    const particle = document.createElement("i");
    particle.style.background = colors[index % colors.length];
    burst.append(particle);
    const angle = (index / 18) * Math.PI * 2;
    const x = Math.cos(angle) * (60 + Math.random() * 75);
    const y = Math.sin(angle) * (35 + Math.random() * 90) - 25;
    return particle.animate([
      { transform: "translate(0, 0) rotate(0)", opacity: 1 },
      { transform: `translate(${x}px, ${y}px) rotate(${155 + index * 13}deg)`, opacity: 0 },
    ], { duration: 760, easing: "cubic-bezier(.22, 1, .36, 1)" });
  });

  const stop = () => {
    particles.forEach((particle) => particle.cancel());
    burst.remove();
  };
  signal.addEventListener("abort", stop, { once: true });
  Promise.allSettled(particles.map((particle) => particle.finished)).then(() => {
    burst.remove();
    signal.removeEventListener("abort", stop);
  });
}
