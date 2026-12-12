const PHONE = "+15879362194";

export function initForms({ signal }) {
  const form = document.getElementById("contactForm");
  const status = document.getElementById("formStatus");
  const submit = form.querySelector("button[type=submit]");
  form.noValidate = true;

  function setStatus(message, type) {
    status.textContent = message;
    status.className = `alert alert-${type}`;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    form.classList.add("was-validated");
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
        setStatus("Thank you! We’ll be in touch shortly.", "success");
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
