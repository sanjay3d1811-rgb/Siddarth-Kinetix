import { auth, db, OWNER_EMAIL } from "./firebase-config.js";
import {
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const APPROVAL_MESSAGE =
  "Project approved by SIDDARTH KINETIX. Once you confirm with the project, let's start — kindly message on WhatsApp or mail.";
const CANCEL_MESSAGE =
  "Update from SIDDARTH KINETIX: Your project request could not be scheduled right now. Kindly reply on WhatsApp or mail if you'd like to reschedule.";

const BUILTIN_VIDEOS = [
  { id: "headphones", title: "Headphones — Reel", defaultPoster: "assets/posters/headphones.jpg" },
  { id: "perfume",    title: "Perfumes — Reel",   defaultPoster: "assets/posters/perfume.jpg" },
  { id: "watch",      title: "Watches — Reel",    defaultPoster: "assets/posters/watch.jpg" },
  { id: "shoe",       title: "Sneakers — Reel",   defaultPoster: "assets/posters/shoe.jpg" },
];

const DEFAULT_SUBHEADINGS = ["Headphones", "Perfumes", "Watches", "Sneakers"];

const loginGate = document.getElementById("admin-login-gate");
const workspace = document.getElementById("admin-workspace");
const loginForm = document.getElementById("admin-login-form");
const emailInput = document.getElementById("admin-email");
const passcodeInput = document.getElementById("admin-passcode");
const loginError = document.getElementById("admin-login-error");
const loginSubmit = document.getElementById("admin-login-submit");
const logoutBtn = document.getElementById("admin-logout-btn");

let subheadings = [...DEFAULT_SUBHEADINGS];
let lastNotifyMessage = "";
let editingProjectId = null;
let ui = {};

function deriveCloudinaryPoster(url) {
  const s = String(url || "");
  if (!/res\.cloudinary\.com\/.+\/video\/upload\//i.test(s)) return "";
  return s
    .replace(/\/video\/upload\//i, "/video/upload/so_0,f_jpg/")
    .replace(/\.(mp4|webm|mov|m4v)(\?.*)?$/i, ".jpg$2");
}

function isAuthorizedOwner(user) {
  return Boolean(user && user.email && user.email.toLowerCase() === OWNER_EMAIL.toLowerCase());
}

function formatWaPhone(phone) {
  const digits = String(phone || "").replace(/[^\d]/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

// Compress an image file cleanly so it fits comfortably inside a 1 MB Firestore document
function compressImageToDataURL(file, maxWidth = 1080, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / Math.max(1, img.width));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        let out = canvas.toDataURL("image/jpeg", quality);
        if (out.length > 720000) {
          out = canvas.toDataURL("image/jpeg", 0.58);
        }
        if (out.length > 820000) {
          reject(new Error("Image is too large for Firestore. Please paste a direct image URL or choose a smaller image."));
          return;
        }
        resolve(out);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function getWorkspaceMarkup() {
  return `
<p class="page-eyebrow">OWNER STUDIO MANAGER · FIREBASE</p>
<h1 class="page-title">Upload Projects &amp; Video Thumbnails</h1>
<p class="page-lead">
  Manage Images, AI Videos (with custom thumbnails), AI Realistic Ads, and approve or cancel client project requests live from Firebase.
</p>

<div class="admin-grid">
  <section class="admin-card">
    <h2 class="admin-card-title">Publish New Project</h2>
    <form id="upload-form">
      <div class="form-group">
        <label for="project-title">Project Title</label>
        <input type="text" id="project-title" class="form-input" placeholder="e.g., Chronograph Rose Watch" required />
      </div>

      <div class="form-row-2">
        <div class="form-group">
          <label for="project-category">Main Section</label>
          <select id="project-category" class="form-input" required>
            <option value="images">Images (AI Product Animation Images)</option>
            <option value="videos">Videos (AI Product Animation Videos)</option>
            <option value="ads">Ads (AI Realistic Ads)</option>
          </select>
        </div>

        <div class="form-group">
          <label for="project-subheading">Sub-Heading</label>
          <select id="project-subheading" class="form-input" required></select>
        </div>
      </div>

      <div class="form-group">
        <label for="new-subheading-input">Add New Sub-Heading (Optional)</label>
        <div class="inline-add-row">
          <input type="text" id="new-subheading-input" class="form-input" placeholder="e.g., Earbuds, Jewellery, Coffee..." maxlength="40" />
          <button type="button" id="add-subheading-btn" class="owner-btn owner-btn--primary">+ Add</button>
        </div>
        <span id="subheading-status" class="form-hint"></span>
      </div>

      <div class="form-group">
        <label for="project-url">Cloudinary Image / Video URL</label>
        <input type="url" id="project-url" class="form-input" placeholder="https://res.cloudinary.com/... (image or MP4/WebM video)" />
        <span class="form-hint">Cloudinary video URLs automatically generate a poster thumbnail if left blank.</span>
      </div>

      <div class="form-group">
        <label for="project-file">Or Upload Small Image File</label>
        <input type="file" id="project-file" class="form-input" accept="image/jpeg,image/png,image/webp" />
        <span class="form-hint">For videos or large HD images, paste the Cloudinary URL above.</span>
      </div>

      <div id="thumb-group" class="form-group" hidden>
        <label for="project-thumb">AI Video Thumbnail (Poster Image)</label>
        <input type="url" id="project-thumb-url" class="form-input" placeholder="https://res.cloudinary.com/... (optional thumbnail URL)" style="margin-bottom:8px;" />
        <input type="file" id="project-thumb" class="form-input" accept="image/jpeg,image/png,image/webp" />
        <span class="form-hint">JPG / PNG / WebP shown before the video plays</span>
      </div>

      <div id="upload-error" class="form-error" aria-live="polite"></div>
      <div id="upload-success" class="form-success" aria-live="polite"></div>
      <div class="inline-add-row">
        <button type="submit" id="upload-submit" class="submit-btn">Publish to Gallery</button>
        <button type="button" id="upload-cancel-edit" class="owner-btn" hidden>Cancel Edit</button>
      </div>
    </form>
  </section>

  <div>
    <section class="admin-card">
      <div class="admin-list-header">
        <h2 class="admin-card-title">Gallery Video Thumbnails</h2>
        <a href="gallery.html#section-videos" class="meta-pill">View Videos →</a>
      </div>
      <div id="builtin-videos-list" class="admin-projects-list"></div>
    </section>

    <section class="admin-card admin-card--spaced">
      <div class="admin-list-header">
        <h2 class="admin-card-title">Published Uploads</h2>
        <a href="gallery.html" class="meta-pill">View Gallery →</a>
      </div>
      <div id="admin-projects-list" class="admin-projects-list">
        <p class="form-hint">Loading uploaded projects…</p>
      </div>
    </section>

    <section class="admin-card admin-card--spaced">
      <div class="admin-list-header">
        <h2 class="admin-card-title">Client Inquiries</h2>
        <span id="inquiry-count" class="meta-pill">0</span>
      </div>
      <div id="admin-inquiries-list" class="admin-projects-list">
        <p class="form-hint">Loading inquiries…</p>
      </div>
    </section>
  </div>
</div>

<div id="notify-modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="notify-title" hidden>
  <div class="modal-card">
    <button type="button" id="notify-close" class="modal-close" aria-label="Close notification dialog">&times;</button>
    <span id="notify-status-badge" class="status-badge is-approved">APPROVED</span>
    <h2 id="notify-title" class="modal-title" style="margin-top: 8px;">Send Message to Client</h2>
    <p id="notify-subtitle" class="modal-subtitle">WhatsApp/Email compose opens pre-filled so you can confirm and send in one tap.</p>
    <div id="notify-msg-preview" class="approval-msg-preview"></div>
    <div class="inq-confirm-actions">
      <a id="notify-wa-link" href="#" target="_blank" rel="noopener noreferrer" class="cta-pill cta-pill--dark">Send via WhatsApp</a>
      <a id="notify-mail-link" href="#" class="cta-pill cta-pill--white">Send via Email</a>
      <button type="button" id="notify-copy-btn" class="owner-btn">Copy Message</button>
      <button type="button" id="notify-done-btn" class="owner-btn">Close</button>
    </div>
    <span id="notify-copy-status" class="form-success" style="display:block; margin-top: 8px;"></span>
  </div>
</div>`;
}

function showLocked(errText = "") {
  document.body.style.overflow = "";
  workspace.innerHTML = "";
  workspace.hidden = true;
  logoutBtn.hidden = true;
  loginGate.hidden = false;
  ui = {};
  if (errText) loginError.textContent = errText;
}

function showWorkspace() {
  workspace.innerHTML = getWorkspaceMarkup();
  bindWorkspaceElements();
  loginGate.hidden = true;
  workspace.hidden = false;
  logoutBtn.hidden = false;
  loginError.textContent = "";

  syncThumbnailVisibility();
  loadSubheadings();
  loadBuiltinPosters();
  loadProjects();
  loadInquiries();
}

function syncThumbnailVisibility() {
  if (!ui.thumbGroup || !ui.categorySelect) return;
  const urlVal = ui.urlInput ? ui.urlInput.value.trim().toLowerCase() : "";
  const isVideoUrl = /\.(mp4|webm)(\?.*)?$/.test(urlVal);
  ui.thumbGroup.hidden = !(ui.categorySelect.value === "videos" || isVideoUrl);
}

function renderSubheadingOptions(selectValue) {
  if (!ui.subheadingSelect) return;
  ui.subheadingSelect.innerHTML = "";
  subheadings.forEach((name) => {
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    ui.subheadingSelect.appendChild(opt);
  });
  if (selectValue && subheadings.includes(selectValue)) {
    ui.subheadingSelect.value = selectValue;
  }
}

async function loadSubheadings() {
  try {
    const snap = await getDoc(doc(db, "meta", "subheadings"));
    if (snap.exists()) {
      const list = snap.data().items;
      if (Array.isArray(list) && list.length) subheadings = list;
    }
  } catch {}
  renderSubheadingOptions();
}

function openNotifyModal({ status, clientName, notifyMessage, waUrl, mailUrl }) {
  if (!ui.notifyModal) return;
  lastNotifyMessage = notifyMessage || "";
  if (ui.notifyCopyStatus) ui.notifyCopyStatus.textContent = "";
  if (ui.notifyBadge) {
    ui.notifyBadge.textContent = status === "approved" ? "APPROVED" : "CANCELLED";
    ui.notifyBadge.className = `status-badge ${status === "approved" ? "is-approved" : "is-cancelled"}`;
  }
  if (ui.notifyTitle) {
    ui.notifyTitle.textContent = status === "approved"
      ? `Approved — Notify ${clientName}`
      : `Cancelled — Notify ${clientName}`;
  }
  if (ui.notifySubtitle) {
    ui.notifySubtitle.textContent = status === "approved"
      ? "A pre-filled WhatsApp tab opens automatically. Use the buttons below if your browser blocks pop-ups or to send via Email."
      : "Optional: send a polite update to the client on WhatsApp or Email.";
  }
  if (ui.notifyPreview) ui.notifyPreview.textContent = lastNotifyMessage;

  if (ui.notifyWaLink) {
    ui.notifyWaLink.href = waUrl || "#";
    ui.notifyWaLink.hidden = !waUrl;
  }
  if (ui.notifyMailLink) {
    ui.notifyMailLink.href = mailUrl || "#";
    ui.notifyMailLink.hidden = !mailUrl;
  }

  ui.notifyModal.hidden = false;
  document.body.style.overflow = "hidden";
  requestAnimationFrame(() => ui.notifyModal.classList.add("is-open"));
}

function closeNotifyModal() {
  if (!ui.notifyModal) return;
  ui.notifyModal.classList.remove("is-open");
  document.body.style.overflow = "";
  const modalRef = ui.notifyModal;
  setTimeout(() => {
    if (modalRef && !modalRef.classList.contains("is-open")) modalRef.hidden = true;
  }, 200);
}

function renderProjectsList(items) {
  if (!ui.listEl) return;
  ui.listEl.innerHTML = "";
  if (!items.length) {
    ui.listEl.innerHTML = '<p class="form-hint">No custom uploads yet. Publish your first project on the left.</p>';
    return;
  }

  items.forEach((item) => {
    const row = document.createElement("div");
    row.className = "admin-project-row";

    const thumbWrap = document.createElement("div");
    thumbWrap.className = "admin-row-thumb";
    if (item.mediaType === "video") {
      if (item.thumbUrl) {
        const img = document.createElement("img");
        img.src = item.thumbUrl;
        img.alt = item.title;
        thumbWrap.appendChild(img);
      } else {
        thumbWrap.innerHTML = "<span>VIDEO</span>";
      }
    } else {
      const img = document.createElement("img");
      img.src = item.url;
      img.alt = item.title;
      thumbWrap.appendChild(img);
    }

    const info = document.createElement("div");
    info.className = "admin-row-info";
    info.innerHTML = "<strong></strong><span></span>";
    info.querySelector("strong").textContent = item.title || "Untitled";
    info.querySelector("span").textContent = `${String(item.category || "images").toUpperCase()} · ${item.subheading || "General"}`;

    const actions = document.createElement("div");
    actions.className = "admin-row-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "edit-pill";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => startEditProject(item));
    actions.appendChild(editBtn);

    if (item.mediaType === "video") {
      const thumbBtn = document.createElement("label");
      thumbBtn.className = "meta-pill admin-thumb-label";
      thumbBtn.textContent = item.thumbUrl ? "Change Thumb" : "Add Thumb";
      const hiddenInput = document.createElement("input");
      hiddenInput.type = "file";
      hiddenInput.accept = "image/jpeg,image/png,image/webp";
      hiddenInput.hidden = true;
      hiddenInput.addEventListener("change", async () => {
        const tf = hiddenInput.files[0];
        if (!tf) return;
        try {
          const dataUrl = await compressImageToDataURL(tf, 960, 0.72);
          await updateDoc(doc(db, "projects", item.id), { thumbUrl: dataUrl });
          await loadProjects();
        } catch (err) {
          alert(err.message || "Could not update thumbnail.");
        }
      });
      thumbBtn.appendChild(hiddenInput);
      actions.appendChild(thumbBtn);
    }

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "delete-pill";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", async () => {
      if (!confirm(`Delete "${item.title}"?`)) return;
      try {
        await deleteDoc(doc(db, "projects", item.id));
        await loadProjects();
      } catch (err) {
        alert(err.message || "Could not delete project.");
      }
    });
    actions.appendChild(delBtn);

    row.appendChild(thumbWrap);
    row.appendChild(info);
    row.appendChild(actions);
    ui.listEl.appendChild(row);
  });
}

async function loadProjects() {
  try {
    const q = query(collection(db, "projects"), orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    renderProjectsList(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  } catch (err) {
    if (ui.listEl) ui.listEl.innerHTML = `<p class="form-hint">Could not load projects (${err.code || "check Firestore rules"}).</p>`;
  }
}

async function loadBuiltinPosters() {
  let map = {};
  try {
    const snap = await getDoc(doc(db, "meta", "builtinPosters"));
    if (snap.exists()) map = snap.data() || {};
  } catch {}
  if (!ui.builtinListEl) return;
  ui.builtinListEl.innerHTML = "";
  BUILTIN_VIDEOS.forEach((bv) => {
    const row = document.createElement("div");
    row.className = "admin-project-row";

    const thumb = document.createElement("div");
    thumb.className = "admin-row-thumb";
    const img = document.createElement("img");
    img.src = map[bv.id] || bv.defaultPoster;
    img.alt = bv.title;
    thumb.appendChild(img);

    const info = document.createElement("div");
    info.className = "admin-row-info";
    info.innerHTML = `<strong>${bv.title}</strong><span>Built-in Video Thumbnail</span>`;

    const actions = document.createElement("div");
    actions.className = "admin-row-actions";
    const label = document.createElement("label");
    label.className = "meta-pill admin-thumb-label";
    label.textContent = "Change Thumb";
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp";
    input.hidden = true;
    input.addEventListener("change", async () => {
      const tf = input.files[0];
      if (!tf) return;
      label.textContent = "Saving…";
      try {
        const dataUrl = await compressImageToDataURL(tf, 960, 0.72);
        await setDoc(doc(db, "meta", "builtinPosters"), { [bv.id]: dataUrl }, { merge: true });
        await loadBuiltinPosters();
      } catch (err) {
        alert(err.message || "Could not save thumbnail.");
        label.textContent = "Change Thumb";
      }
    });
    label.appendChild(input);
    actions.appendChild(label);

    row.appendChild(thumb);
    row.appendChild(info);
    row.appendChild(actions);
    ui.builtinListEl.appendChild(row);
  });
}

async function updateInquiryStatus(inq, newStatus, btn) {
  if (btn) btn.disabled = true;
  try {
    await updateDoc(doc(db, "inquiries", inq.id), {
      status: newStatus,
      updatedAt: serverTimestamp(),
    });
    await loadInquiries();

    const msgText = newStatus === "approved" ? APPROVAL_MESSAGE : CANCEL_MESSAGE;
    const encodedMsg = encodeURIComponent(msgText);

    let waDigits = formatWaPhone(inq.whatsapp);
    if (!waDigits && inq.contact && !String(inq.contact).includes("@")) {
      waDigits = formatWaPhone(inq.contact);
    }
    const waUrl = waDigits ? `https://wa.me/${waDigits}?text=${encodedMsg}` : "";

    let emailAddr = inq.email || "";
    if (!emailAddr && inq.contact && String(inq.contact).includes("@")) {
      emailAddr = String(inq.contact).trim();
    }
    const subject = encodeURIComponent(
      newStatus === "approved"
        ? "Project Approved — SIDDARTH KINETIX"
        : "Project Request Update — SIDDARTH KINETIX"
    );
    const mailUrl = emailAddr ? `mailto:${emailAddr}?subject=${subject}&body=${encodedMsg}` : "";

    openNotifyModal({
      status: newStatus,
      clientName: inq.name || "Client",
      notifyMessage: msgText,
      waUrl,
      mailUrl,
    });

    if (newStatus === "approved" && waUrl) {
      window.open(waUrl, "_blank", "noopener,noreferrer");
    }
  } catch (err) {
    alert(err.message || "Could not update request status. Check Firestore rules.");
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function loadInquiries() {
  if (!ui.inquiriesEl) return;
  try {
    const q = query(collection(db, "inquiries"), orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    const arr = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (ui.inquiryCount) ui.inquiryCount.textContent = String(arr.length);
    ui.inquiriesEl.innerHTML = "";
    if (!arr.length) {
      ui.inquiriesEl.innerHTML = '<p class="form-hint">No inquiries received yet.</p>';
      return;
    }

    arr.forEach((inq) => {
      const status = String(inq.status || "pending").toLowerCase();
      const card = document.createElement("div");
      card.className = "admin-inquiry-row";

      const head = document.createElement("div");
      head.className = "admin-req-head";
      const top = document.createElement("strong");
      top.textContent = `${inq.name || "Client"} · ${inq.pack || "Inquiry"}`;
      const badge = document.createElement("span");
      badge.className = `status-badge is-${status}`;
      badge.textContent = status.toUpperCase();
      head.appendChild(top);
      head.appendChild(badge);

      const meta = document.createElement("span");
      const parts = [];
      if (inq.service) parts.push(inq.service);
      if (inq.whatsapp) parts.push(`WA: ${inq.whatsapp}`);
      if (inq.email) parts.push(`Email: ${inq.email}`);
      if (!inq.whatsapp && !inq.email && inq.contact) parts.push(inq.contact);
      meta.textContent = parts.join(" · ");

      const msg = document.createElement("p");
      msg.textContent = inq.brief || inq.message || "";

      const actions = document.createElement("div");
      actions.className = "admin-req-actions";

      const approveBtn = document.createElement("button");
      approveBtn.type = "button";
      approveBtn.className = "btn-approve";
      approveBtn.textContent = status === "approved" ? "Approved · Notify" : "Approve";
      approveBtn.addEventListener("click", () => updateInquiryStatus(inq, "approved", approveBtn));

      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "btn-cancel";
      cancelBtn.textContent = status === "cancelled" ? "Cancelled · Notify" : "Request Cancel";
      cancelBtn.addEventListener("click", () => updateInquiryStatus(inq, "cancelled", cancelBtn));

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "delete-pill";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", async () => {
        if (!confirm(`Delete request from "${inq.name}"?`)) return;
        try {
          await deleteDoc(doc(db, "inquiries", inq.id));
          await loadInquiries();
        } catch (err) {
          alert(err.message || "Could not delete inquiry.");
        }
      });

      actions.appendChild(approveBtn);
      actions.appendChild(cancelBtn);
      actions.appendChild(delBtn);

      card.appendChild(head);
      card.appendChild(meta);
      card.appendChild(msg);
      card.appendChild(actions);
      ui.inquiriesEl.appendChild(card);
    });
  } catch (err) {
    ui.inquiriesEl.innerHTML = `<p class="form-hint">Could not load inquiries (${err.code || "publish firestore.rules first"}).</p>`;
  }
}

function bindWorkspaceElements() {
  ui = {
    form: workspace.querySelector("#upload-form"),
    titleInput: workspace.querySelector("#project-title"),
    categorySelect: workspace.querySelector("#project-category"),
    subheadingSelect: workspace.querySelector("#project-subheading"),
    newSubInput: workspace.querySelector("#new-subheading-input"),
    addSubBtn: workspace.querySelector("#add-subheading-btn"),
    subStatus: workspace.querySelector("#subheading-status"),
    urlInput: workspace.querySelector("#project-url"),
    fileInput: workspace.querySelector("#project-file"),
    thumbGroup: workspace.querySelector("#thumb-group"),
    thumbUrlInput: workspace.querySelector("#project-thumb-url"),
    thumbInput: workspace.querySelector("#project-thumb"),
    uploadError: workspace.querySelector("#upload-error"),
    uploadSuccess: workspace.querySelector("#upload-success"),
    uploadSubmit: workspace.querySelector("#upload-submit"),
    cancelEditBtn: workspace.querySelector("#upload-cancel-edit"),
    listEl: workspace.querySelector("#admin-projects-list"),
    builtinListEl: workspace.querySelector("#builtin-videos-list"),
    inquiriesEl: workspace.querySelector("#admin-inquiries-list"),
    inquiryCount: workspace.querySelector("#inquiry-count"),
    notifyModal: workspace.querySelector("#notify-modal"),
    notifyClose: workspace.querySelector("#notify-close"),
    notifyDone: workspace.querySelector("#notify-done-btn"),
    notifyBadge: workspace.querySelector("#notify-status-badge"),
    notifyTitle: workspace.querySelector("#notify-title"),
    notifySubtitle: workspace.querySelector("#notify-subtitle"),
    notifyPreview: workspace.querySelector("#notify-msg-preview"),
    notifyWaLink: workspace.querySelector("#notify-wa-link"),
    notifyMailLink: workspace.querySelector("#notify-mail-link"),
    notifyCopyBtn: workspace.querySelector("#notify-copy-btn"),
    notifyCopyStatus: workspace.querySelector("#notify-copy-status"),
  };

  if (ui.categorySelect) ui.categorySelect.addEventListener("change", syncThumbnailVisibility);
  if (ui.urlInput) ui.urlInput.addEventListener("input", syncThumbnailVisibility);
  if (ui.cancelEditBtn) ui.cancelEditBtn.addEventListener("click", exitEditMode);

  if (ui.addSubBtn) {
    ui.addSubBtn.addEventListener("click", async () => {
      const name = ui.newSubInput.value.trim();
      ui.subStatus.textContent = "";
      if (!name) {
        ui.subStatus.textContent = "Enter a sub-heading name first.";
        return;
      }
      ui.addSubBtn.disabled = true;
      try {
        const exists = subheadings.find((s) => s.toLowerCase() === name.toLowerCase());
        const nextList = exists ? subheadings : [...subheadings, name];
        await setDoc(doc(db, "meta", "subheadings"), { items: nextList }, { merge: true });
        subheadings = nextList;
        renderSubheadingOptions(exists || name);
        ui.newSubInput.value = "";
        ui.subStatus.textContent = `Saved "${exists || name}" and selected it.`;
      } catch (err) {
        ui.subStatus.textContent = err.message || "Could not save sub-heading.";
      } finally {
        ui.addSubBtn.disabled = false;
      }
    });
  }

  if (ui.notifyClose) ui.notifyClose.addEventListener("click", closeNotifyModal);
  if (ui.notifyDone) ui.notifyDone.addEventListener("click", closeNotifyModal);
  if (ui.notifyModal) {
    ui.notifyModal.addEventListener("click", (e) => {
      if (e.target === ui.notifyModal) closeNotifyModal();
    });
  }
  if (ui.notifyCopyBtn) {
    ui.notifyCopyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(lastNotifyMessage);
        if (ui.notifyCopyStatus) ui.notifyCopyStatus.textContent = "Message copied to clipboard.";
      } catch {
        if (ui.notifyCopyStatus) ui.notifyCopyStatus.textContent = "Select and copy the message box above.";
      }
    });
  }

  if (ui.form) {
    ui.form.addEventListener("submit", async (e) => {
      e.preventDefault();
      ui.uploadError.textContent = "";
      ui.uploadSuccess.textContent = "";

      const title = ui.titleInput.value.trim();
      const category = ui.categorySelect.value;
      const subheading = ui.subheadingSelect.value || "General";
      const directUrl = ui.urlInput.value.trim();
      const file = ui.fileInput.files[0];

      if (!title) { ui.uploadError.textContent = "Please enter a project title."; return; }
      if (!directUrl && !file) {
        ui.uploadError.textContent = "Paste a direct media URL or select an image file.";
        return;
      }

      ui.uploadSubmit.disabled = true;
      ui.uploadSubmit.textContent = "Publishing…";

      try {
        let finalUrl = directUrl;
        let mediaType = /\/video\/upload\//i.test(directUrl) || /\.(mp4|webm|mov)(\?.*)?$/i.test(directUrl) || category === "videos" ? "video" : "image";

        if (!finalUrl && file) {
          if (!/^image\//.test(file.type)) {
            throw new Error("For videos, paste a Cloudinary MP4/WebM URL above.");
          }
          finalUrl = await compressImageToDataURL(file, 1080, 0.78);
          mediaType = "image";
        }

        let thumbUrl = ui.thumbUrlInput ? ui.thumbUrlInput.value.trim() : "";
        const thumbFile = ui.thumbInput ? ui.thumbInput.files[0] : null;
        if (thumbFile && !ui.thumbGroup.hidden) {
          thumbUrl = await compressImageToDataURL(thumbFile, 960, 0.72);
        }
        if (!thumbUrl && mediaType === "video") {
          thumbUrl = deriveCloudinaryPoster(finalUrl);
        }

        if (editingProjectId) {
          await updateDoc(doc(db, "projects", editingProjectId), {
            title,
            category,
            subheading,
            mediaType,
            url: finalUrl,
            thumbUrl: thumbUrl || "",
            updatedAt: serverTimestamp(),
          });
          ui.uploadSuccess.textContent = `Updated "${title}" — live on Homepage & Gallery.`;
          exitEditMode();
        } else {
          await addDoc(collection(db, "projects"), {
            title,
            category,
            subheading,
            mediaType,
            url: finalUrl,
            thumbUrl: thumbUrl || "",
            createdAt: serverTimestamp(),
          });
          ui.uploadSuccess.textContent = `Published "${title}" — live on Homepage & Gallery.`;
          ui.form.reset();
          syncThumbnailVisibility();
        }
        await loadSubheadings();
        await loadProjects();
      } catch (err) {
        ui.uploadError.textContent = err.message || "Save failed. Check Firestore rules.";
      } finally {
        if (ui.uploadSubmit) {
          ui.uploadSubmit.disabled = false;
          ui.uploadSubmit.textContent = editingProjectId ? "Save Changes" : "Publish to Gallery";
        }
      }
    });
  }
}

function startEditProject(item) {
  editingProjectId = item.id;
  if (ui.uploadError) ui.uploadError.textContent = "";
  if (ui.uploadSuccess) ui.uploadSuccess.textContent = "";
  if (ui.titleInput) ui.titleInput.value = item.title || "";
  if (ui.categorySelect) ui.categorySelect.value = item.category || "images";
  if (item.subheading) {
    if (!subheadings.includes(item.subheading)) {
      subheadings = [...subheadings, item.subheading];
      renderSubheadingOptions(item.subheading);
    } else if (ui.subheadingSelect) {
      ui.subheadingSelect.value = item.subheading;
    }
  }
  if (ui.urlInput) ui.urlInput.value = item.url || "";
  if (ui.thumbUrlInput) ui.thumbUrlInput.value = item.thumbUrl || "";
  if (ui.fileInput) ui.fileInput.value = "";
  if (ui.thumbInput) ui.thumbInput.value = "";
  syncThumbnailVisibility();
  if (ui.uploadSubmit) ui.uploadSubmit.textContent = "Save Changes";
  if (ui.cancelEditBtn) ui.cancelEditBtn.hidden = false;
  if (ui.form) ui.form.scrollIntoView({ behavior: "smooth", block: "start" });
}

function exitEditMode() {
  editingProjectId = null;
  if (ui.form) ui.form.reset();
  if (ui.uploadSubmit) ui.uploadSubmit.textContent = "Publish to Gallery";
  if (ui.cancelEditBtn) ui.cancelEditBtn.hidden = true;
  syncThumbnailVisibility();
}

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginError.textContent = "";
  const email = emailInput.value.trim();
  const password = passcodeInput.value;

  if (email.toLowerCase() !== OWNER_EMAIL.toLowerCase()) {
    loginError.textContent = "Only the owner account is authorized.";
    return;
  }

  loginSubmit.disabled = true;
  loginSubmit.textContent = "Signing in…";

  try {
    await signInWithEmailAndPassword(auth, email, password);
    passcodeInput.value = "";
  } catch (err) {
    const code = err && err.code ? err.code : "";
    if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
      loginError.textContent = "Invalid email or password.";
    } else if (code === "auth/operation-not-allowed") {
      loginError.textContent = "Enable Email/Password sign-in in Firebase Console → Authentication.";
    } else {
      loginError.textContent = `Login failed (${code || "check Firebase config"}).`;
    }
    passcodeInput.value = "";
  } finally {
    loginSubmit.disabled = false;
    loginSubmit.textContent = "Unlock Owner Studio";
  }
});

logoutBtn.addEventListener("click", async () => {
  try { await signOut(auth); } catch {}
  showLocked();
});

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && ui.notifyModal && !ui.notifyModal.hidden) {
    closeNotifyModal();
  }
});

showLocked();

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    showLocked();
    return;
  }
  if (!isAuthorizedOwner(user)) {
    try { await signOut(auth); } catch {}
    showLocked("Unauthorized account. Signed out.");
    return;
  }
  showWorkspace();
});
