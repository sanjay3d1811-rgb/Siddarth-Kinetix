(() => {
  "use strict";

  const STUDIO_EMAIL = "siddarthkinetix@gmail.com";
  const STUDIO_NAME = "SIDDARTH KINETIX";
  const WHATSAPP_NUMBER = "917339339919";

  const modal = document.getElementById("booking-modal");
  if (!modal) return;

  const closeBtn = document.getElementById("booking-close");
  const doneBtn = document.getElementById("booking-done-btn");
  const form = document.getElementById("booking-form");
  const packBadge = document.getElementById("booking-pack-badge");
  const packSelect = document.getElementById("booking-pack");
  const serviceSelect = document.getElementById("booking-service");
  const nameInput = document.getElementById("booking-name");
  const waInput = document.getElementById("booking-whatsapp");
  const emailInput = document.getElementById("booking-email");
  const briefInput = document.getElementById("booking-brief");
  const errorEl = document.getElementById("booking-error");
  const submitBtn = document.getElementById("booking-submit");
  const confirmBox = document.getElementById("booking-confirm");
  const confirmNote = document.getElementById("booking-confirm-note");
  const waBackup = document.getElementById("booking-wa-backup");
  const mailBackup = document.getElementById("booking-mail-backup");

  function syncPackBadge() {
    if (!packBadge || !packSelect) return;
    packBadge.textContent = packSelect.value || "Project Request";
  }

  function openModal(packValue, serviceValue) {
    if (errorEl) errorEl.textContent = "";
    if (form) {
      form.hidden = false;
      form.reset();
    }
    if (confirmBox) confirmBox.hidden = true;

    if (packSelect) {
      if (packValue) {
        const matched = Array.from(packSelect.options).find(
          (opt) => opt.value === packValue || opt.textContent.trim() === packValue
        );
        if (matched) {
          packSelect.value = matched.value;
        } else {
          const customOpt = document.createElement("option");
          customOpt.value = packValue;
          customOpt.textContent = packValue;
          packSelect.appendChild(customOpt);
          packSelect.value = packValue;
        }
      }
      syncPackBadge();
    }

    if (serviceSelect && serviceValue) {
      const matchedSvc = Array.from(serviceSelect.options).find(
        (opt) => opt.value === serviceValue
      );
      if (matchedSvc) serviceSelect.value = matchedSvc.value;
    }

    modal.hidden = false;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => modal.classList.add("is-open"));
    if (nameInput) setTimeout(() => nameInput.focus(), 60);
  }

  function closeModal() {
    modal.classList.remove("is-open");
    document.body.style.overflow = "";
    setTimeout(() => {
      if (!modal.classList.contains("is-open")) modal.hidden = true;
    }, 200);
  }

  function buildBackupLinks(payload) {
    const text = [
      `Hi ${STUDIO_NAME}, I submitted a project booking request.`,
      `Package: ${payload.pack}`,
      `Service: ${payload.service}`,
      `Name: ${payload.name}`,
      `WhatsApp: ${payload.whatsapp}`,
      `Email: ${payload.email}`,
      `Brief: ${payload.brief}`,
    ].join("\n");

    const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
    const subject = `Project Request — ${payload.pack} (${payload.name})`;
    const mailUrl = `mailto:${STUDIO_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
    return { waUrl, mailUrl };
  }

  document.addEventListener("click", (e) => {
    const trigger = e.target.closest("[data-open-booking]");
    if (!trigger) return;
    e.preventDefault();
    openModal(trigger.dataset.pack || "", trigger.dataset.service || "");
  });

  if (packSelect) packSelect.addEventListener("change", syncPackBadge);
  if (closeBtn) closeBtn.addEventListener("click", closeModal);
  if (doneBtn) doneBtn.addEventListener("click", closeModal);

  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.hidden) closeModal();
  });

  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (errorEl) errorEl.textContent = "";

      const payload = {
        name: nameInput ? nameInput.value.trim() : "",
        whatsapp: waInput ? waInput.value.trim() : "",
        email: emailInput ? emailInput.value.trim() : "",
        service: serviceSelect ? serviceSelect.value : "AI Product Animation Videos",
        pack: packSelect ? packSelect.value : "General Inquiry",
        brief: briefInput ? briefInput.value.trim() : "",
      };

      if (!payload.name) {
        if (errorEl) errorEl.textContent = "Please enter your name.";
        return;
      }
      if (!payload.whatsapp) {
        if (errorEl) errorEl.textContent = "Please enter your WhatsApp number.";
        return;
      }
      if (!payload.email || !payload.email.includes("@")) {
        if (errorEl) errorEl.textContent = "Please enter a valid email address.";
        return;
      }
      if (!payload.brief) {
        if (errorEl) errorEl.textContent = "Please enter a short brief about your project.";
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = "Submitting request…";

      let saved = false;
      try {
        const res = await fetch("/api/inquiries", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          if (errorEl) errorEl.textContent = data.error || "Could not submit your request. Please try again.";
          submitBtn.disabled = false;
          submitBtn.textContent = "Submit Project Request";
          return;
        }
        saved = true;
      } catch {
        saved = false;
      }

      const { waUrl, mailUrl } = buildBackupLinks(payload);
      if (waBackup) waBackup.href = waUrl;
      if (mailBackup) mailBackup.href = mailUrl;

      if (confirmNote) {
        confirmNote.textContent = saved
          ? `Your request for ${payload.pack} is now pending owner review. Once approved by ${STUDIO_NAME}, we will reach out on WhatsApp (${payload.whatsapp}) or email (${payload.email}).`
          : `Could not reach the local server to save automatically. Tap WhatsApp or Email below to send your pre-filled request directly to ${STUDIO_NAME}.`;
      }

      form.hidden = true;
      if (confirmBox) confirmBox.hidden = false;
      submitBtn.disabled = false;
      submitBtn.textContent = "Submit Project Request";
    });
  }

  window.svOpenBookingModal = openModal;
})();
