(() => {
  "use strict";

  const form = document.getElementById("review-form");
  if (!form) return;

  const nameInput = document.getElementById("rev-name");
  const commentInput = document.getElementById("rev-comment");
  const starButtons = Array.from(document.querySelectorAll(".star-pick-btn"));
  const ratingText = document.getElementById("rev-rating-text");
  const errorEl = document.getElementById("rev-error");
  const submitBtn = document.getElementById("rev-submit");
  const listEl = document.getElementById("reviews-list");
  const sampleCutsEl = document.getElementById("sample-cuts-list");
  const reviewsHeading = document.getElementById("reviews-subheading");

  let selectedRating = 0;

  function renderStarRow(count, animate = false) {
    const row = document.createElement("div");
    row.className = "review-stars" + (animate ? " is-animated" : "");
    row.setAttribute("aria-label", `${count} out of 5 stars`);
    for (let i = 1; i <= 5; i++) {
      const span = document.createElement("span");
      span.className = "r-star" + (i <= count ? " is-filled" : "");
      span.style.setProperty("--i", String(i));
      span.textContent = "★";
      row.appendChild(span);
    }
    return row;
  }

  function updatePickerVisual(preview) {
    const active = preview || selectedRating;
    starButtons.forEach((btn) => {
      const val = parseInt(btn.dataset.value, 10);
      btn.classList.toggle("is-lit", val <= active);
      btn.setAttribute("aria-checked", String(val === selectedRating));
    });
    if (ratingText) {
      ratingText.textContent = selectedRating > 0 ? `${selectedRating} / 5` : "Tap a star";
    }
  }

  starButtons.forEach((btn) => {
    const val = parseInt(btn.dataset.value, 10);
    btn.addEventListener("mouseenter", () => updatePickerVisual(val));
    btn.addEventListener("mouseleave", () => updatePickerVisual(0));
    btn.addEventListener("click", () => {
      selectedRating = val;
      updatePickerVisual(0);
    });
  });

  function renderReviews(reviews, animateFirst = false) {
    if (!reviews.length) {
      // Hide empty reviews box and show polished Sample Studio Cuts notes instead
      if (listEl) listEl.hidden = true;
      if (sampleCutsEl) sampleCutsEl.hidden = false;
      if (reviewsHeading) reviewsHeading.textContent = "Sample Studio Cuts";
      return;
    }

    if (sampleCutsEl) sampleCutsEl.hidden = true;
    if (listEl) {
      listEl.hidden = false;
      listEl.innerHTML = "";
      reviews.forEach((rev, idx) => {
        const card = document.createElement("article");
        card.className = "review-card" + (animateFirst && idx === 0 ? " is-new" : "");

        const top = document.createElement("div");
        top.className = "review-card-top";

        const author = document.createElement("strong");
        author.textContent = rev.name;

        const stars = renderStarRow(Number(rev.rating || 0), animateFirst && idx === 0);
        top.appendChild(author);
        top.appendChild(stars);

        const body = document.createElement("p");
        body.textContent = rev.comment;

        card.appendChild(top);
        card.appendChild(body);
        listEl.appendChild(card);
      });
    }
    if (reviewsHeading) {
      const avg = reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / reviews.length;
      reviewsHeading.textContent = `Client Reviews · ${avg.toFixed(1)} / 5 (${reviews.length})`;
    }
  }

  async function loadReviews(animateFirst = false) {
    try {
      const res = await fetch("/api/reviews", { cache: "no-store" });
      if (!res.ok) {
        renderReviews([], false);
        return;
      }
      const reviews = await res.json();
      renderReviews(Array.isArray(reviews) ? reviews : [], animateFirst);
    } catch {
      renderReviews([], false);
    }
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorEl.textContent = "";

    const name = nameInput.value.trim();
    const comment = commentInput.value.trim();
    if (!name) {
      errorEl.textContent = "Please enter your name.";
      return;
    }
    if (selectedRating < 1) {
      errorEl.textContent = "Please select a star rating.";
      return;
    }
    if (!comment) {
      errorEl.textContent = "Please write a short review.";
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Submitting…";

    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, rating: selectedRating, comment }),
      });
      const data = await res.json();
      if (!res.ok) {
        errorEl.textContent = data.error || "Could not submit review.";
      } else {
        form.reset();
        selectedRating = 0;
        updatePickerVisual(0);
        await loadReviews(true);
      }
    } catch {
      errorEl.textContent = "Could not connect to server.";
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Post Review";
    }
  });

  updatePickerVisual(0);
  loadReviews(false);
})();
