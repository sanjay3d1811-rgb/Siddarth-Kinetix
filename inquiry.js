(() => {
  "use strict";

  const EMAIL_SERVICE_URL = "https://formsubmit.co/ajax/siddarthkinetix@gmail.com";
  const STUDIO_EMAIL = "siddarthkinetix@gmail.com";
  const STUDIO_NAME = "Siddarth Kinetix";
  const WHATSAPP_NUMBER = "917339339919";

  const form = document.getElementById("inquiry-form");
  if (!form) return;

  const nameInput = document.getElementById("inq-name");
  const contactInput = document.getElementById("inq-contact");
  const serviceSelect = document.getElementById("inq-service");
  const packSelect = document.getElementById("inq-pack");
  const messageInput = document.getElementById("inq-message");
  const errorEl = document.getElementById("inq-error");
  const submitBtn = document.getElementById("inq-submit");
  const confirmBox = document.getElementById("inq-confirm");
  const waBackupLink = document.getElementById("inq-wa-backup");
  const mailBackupLink = document.getElementById("inq-mail-backup");
  const resetBtn = document.getElementById("inq-reset");

  function buildLinks(data) {
    const text = [
      `Hi ${STUDIO_NAME}, I'd like to start a project.`,
      `Name: ${data.name}`,
      `Contact: ${data.contact}`,
      `Service: ${data.service}`,
      `Pack: ${data.pack}`,
      `Brief: ${data.message}`,
    ].join("\n");

    const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
    const subject = `Project Inquiry — ${data.pack} (${data.name})`;
    const mailUrl = `mailto:${STUDIO_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
    return { waUrl, mailUrl };
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorEl.textContent = "";

    const payload = {
      name: nameInput.value.trim(),
      contact: contactInput.value.trim(),
      service: serviceSelect.value,
      pack: packSelect.value,
      message: messageInput.value.trim(),
    };

    if (!payload.name || !payload.contact || !payload.message) {
      errorEl.textContent = "Please fill in your name, email/WhatsApp, and a short project brief.";
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Sending inquiry…";

    let savedLocally = false;
    try {
      const localRes = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (localRes.ok) savedLocally = true;
    } catch {}

    try {
      await fetch(EMAIL_SERVICE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          _subject: `New Inquiry for ${STUDIO_NAME}: ${payload.pack} — ${payload.name}`,
          _from_name: STUDIO_NAME,
          ...payload,
        }),
      });
    } catch {}

    const { waUrl, mailUrl } = buildLinks(payload);
    if (waBackupLink) waBackupLink.href = waUrl;
    if (mailBackupLink) mailBackupLink.href = mailUrl;

    const noteEl = document.getElementById("inq-confirm-note");
    if (noteEl) {
      noteEl.textContent = savedLocally
        ? `Your inquiry was sent to ${STUDIO_NAME} (${STUDIO_EMAIL}). For the fastest reply, tap WhatsApp below with your brief pre-filled.`
        : `Tap WhatsApp or Email below to send your pre-filled brief directly to ${STUDIO_NAME} (${STUDIO_EMAIL}).`;
    }

    form.hidden = true;
    confirmBox.hidden = false;
    submitBtn.disabled = false;
    submitBtn.textContent = "Send Inquiry";
  });

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      form.reset();
      form.hidden = false;
      confirmBox.hidden = true;
    });
  }
})();
