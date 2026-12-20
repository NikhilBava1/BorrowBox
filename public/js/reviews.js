/* ==========================================================================
   BorrowBox – Reviews and Ratings
   Users review the other party after a completed (returned) borrowing.
   ========================================================================== */

async function bbRenderReviewsPage(container, user) {
  const focusBorrowingId = bbGetUrlParam("borrowing");

  container.innerHTML = `
    <div class="page-heading mb-4">
      <h1>Reviews & Ratings</h1>
      <p>Share feedback after completed transactions and view your reputation.</p>
    </div>
    <div class="panel p-5 text-center text-muted">
      <div class="spinner-border text-primary mb-2" role="status"><span class="visually-hidden">Loading…</span></div>
      <div class="small">Loading reviews…</div>
    </div>
  `;

  let reviewData;
  try {
    reviewData = await window.bbApi.get("/reviews/mine", { redirectOnUnauthorized: true });
  } catch (error) {
    container.innerHTML = `
      <div class="panel p-5 text-center">
        <i class="bi bi-exclamation-triangle display-4 text-danger mb-3"></i>
        <h2 class="text-navy">Unable to load reviews</h2>
        <p class="text-muted">${bbEscapeHTML(error.message || "Please try again.")}</p>
      </div>
    `;
    bbShowToast(error.message || "Could not load reviews.", "error");
    return;
  }

  const receivedReviews = reviewData.received || [];
  const givenReviews = reviewData.given || [];
  const pendingToReview = reviewData.pendingToReview || [];
  const average = Number(reviewData.averageRating || 0);
  const reviewCount = Number(reviewData.reviewCount || receivedReviews.length);
  const reliabilityScore = Math.round(reviewData.reliabilityScore ?? user.reliabilityScore ?? 100);
  const fullName = user.fullName || user.full_name || "Student";
  const avatarColor = user.avatarColor || user.avatar_color || "#3B82F6";

  container.innerHTML = `
    <div class="page-heading mb-4">
      <h1>Reviews & Ratings</h1>
      <p>Share feedback after completed transactions and view your reputation.</p>
    </div>

    <div class="row g-4 mb-4">
      <div class="col-lg-4">
        <div class="panel p-4 text-center h-100">
          <div class="avatar mx-auto mb-3" style="background:${avatarColor};width:72px;height:72px;font-size:1.6rem;">${bbGetInitials(fullName)}</div>
          <h2 class="text-navy">${bbEscapeHTML(fullName)}</h2>
          <div class="text-warning fs-4 mb-1">${bbStarsHTML(average)}</div>
          <div class="fw-bold text-navy">${average ? average.toFixed(1) : "New"} / 5</div>
          <p class="text-muted small mb-2">${reviewCount} review${reviewCount === 1 ? "" : "s"} received</p>
          <span class="badge-soft badge-approved">Reliability: ${reliabilityScore}%</span>
        </div>
      </div>
      <div class="col-lg-8">
        <div class="panel h-100">
          <div class="panel-header"><h2 class="panel-title">Write a Review</h2></div>
          <div class="panel-body">
            ${pendingToReview.length ? pendingToReview.map((entry) => bbReviewFormHTML(entry, entry.borrowRequestId === focusBorrowingId)).join("") : `
              <p class="text-muted mb-0">No completed transactions are waiting for your review.</p>
            `}
          </div>
        </div>
      </div>
    </div>

    <h2 class="h5 text-navy mb-3">Reviews Received</h2>
    <div class="row g-4 mb-5">
      ${receivedReviews.length ? receivedReviews.map((review) => bbReviewCardHTML(review, "received")).join("") : `
        <div class="col-12"><div class="panel p-4 text-center text-muted">No reviews received yet. Complete a borrowing to earn your first rating.</div></div>
      `}
    </div>

    <h2 class="h5 text-navy mb-3">Reviews You Gave</h2>
    <div class="row g-4">
      ${givenReviews.length ? givenReviews.map((review) => bbReviewCardHTML(review, "given")).join("") : `
        <div class="col-12"><div class="panel p-4 text-center text-muted">You have not submitted any reviews yet.</div></div>
      `}
    </div>
  `;

  container.querySelectorAll("[data-review-form]").forEach((form) => {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      bbSubmitReview(form, user, container);
    });
  });

  if (focusBorrowingId) {
    const targetForm = container.querySelector(`[data-borrowing="${CSS.escape(focusBorrowingId)}"]`);
    targetForm?.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

function bbReviewFormHTML(entry, highlight = false) {
  const item = entry.item;
  const other = entry.targetUser;

  return `
    <form class="border ${highlight ? "border-primary border-2" : ""} rounded-4 p-3 mb-3" data-review-form data-borrowing="${entry.borrowRequestId}">
      <div class="d-flex align-items-center gap-2 mb-3">
        <img class="mini-thumb" style="width:44px;height:44px;" src="${bbEscapeHTML(item?.primaryImage || "assets/images/item-placeholder.svg")}" alt="${bbEscapeHTML(item?.title || "Item")}" onerror="bbImageFallback(this)">
        <div>
          <div class="fw-bold text-navy">${bbEscapeHTML(item?.title || "Item")}</div>
          <div class="text-muted small">Rate & review ${bbEscapeHTML(other?.fullName || "the other student")}</div>
        </div>
      </div>
      <div class="d-flex align-items-center gap-2 mb-3">
        <span class="text-muted small">Rating:</span>
        <div class="rating-input d-flex gap-1" data-rating-input>
          ${[1, 2, 3, 4, 5].map((value) => `
            <button type="button" class="btn btn-sm btn-light border" data-rating-value="${value}" aria-label="${value} star${value === 1 ? "" : "s"}">
              <i class="bi bi-star"></i>
            </button>
          `).join("")}
        </div>
        <input type="hidden" name="rating" value="0" required>
      </div>
      <textarea class="form-control mb-3" name="comment" rows="3" placeholder="Share your experience with this student and item..." required></textarea>
      <button type="submit" class="btn btn-bb-primary"><i class="bi bi-star me-2"></i>Submit Review</button>
    </form>
  `;
}

function bbReviewCardHTML(review, mode = "received") {
  const person = mode === "given" ? review.reviewedUser : review.reviewer;
  const labelPrefix = mode === "given" ? "For: " : "";
  const item = review.item;

  return `
    <div class="col-12 col-md-6">
      <article class="bb-card h-100">
        <div class="bb-card-body">
          <div class="d-flex align-items-center gap-3 mb-3">
            <span class="avatar" style="background:${person?.avatarColor || "#3B82F6"};">${bbGetInitials(person?.fullName || "?")}</span>
            <div>
              <div class="fw-bold text-navy">${bbEscapeHTML(labelPrefix + (person?.fullName || "Student"))}</div>
              <div class="text-muted small">${bbFormatDate(review.createdAt)}</div>
            </div>
            <span class="text-warning ms-auto">${bbStarsHTML(review.rating)}</span>
          </div>
          ${item ? `<div class="text-muted small mb-2">Item: ${bbEscapeHTML(item.title)}</div>` : ""}
          <p class="mb-0">${bbEscapeHTML(review.comment)}</p>
        </div>
      </article>
    </div>
  `;
}

async function bbSubmitReview(form, user, container) {
  const borrowRequestId = form.dataset.borrowing;
  const ratingInput = form.querySelector('input[name="rating"]');
  const commentInput = form.querySelector('textarea[name="comment"]');
  const submitBtn = form.querySelector('button[type="submit"]');
  const rating = Number(ratingInput.value);
  const comment = commentInput.value.trim();

  if (!rating || rating < 1 || rating > 5) {
    bbShowToast("Please select a star rating.", "error");
    return;
  }
  if (comment.length < 3) {
    bbShowToast("Please write a short review (at least 3 characters).", "error");
    return;
  }

  const originalHTML = submitBtn.innerHTML;
  submitBtn.disabled = true;
  submitBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>Submitting…`;

  try {
    await window.bbApi.post(
      "/reviews",
      { borrowRequestId, rating, comment },
      { redirectOnUnauthorized: true }
    );
    bbShowToast("Review submitted. Thank you!", "success");
    await bbRenderReviewsPage(container, user);
  } catch (error) {
    submitBtn.disabled = false;
    submitBtn.innerHTML = originalHTML;
    bbShowToast(error.message || "Could not submit review.", "error");
  }
}

/* Star rating input enhancement */
document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-rating-value]");
  if (!button) return;
  const wrap = button.closest("[data-rating-input]");
  const form = button.closest("[data-review-form]");
  if (!wrap || !form) return;
  const value = Number(button.dataset.ratingValue);
  form.querySelector('input[name="rating"]').value = value;
  wrap.querySelectorAll("[data-rating-value]").forEach((star) => {
    const starValue = Number(star.dataset.ratingValue);
    star.innerHTML = `<i class="bi bi-star${starValue <= value ? "-fill text-warning" : ""}"></i>`;
    star.classList.toggle("btn-warning", starValue <= value);
    star.classList.toggle("btn-light", starValue > value);
  });
});

BB_PAGE_RENDERERS.reviews = bbRenderReviewsPage;
