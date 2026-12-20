/* ==========================================================================
   BorrowBox – Public Marketplace Pages
   Handles browse.html server-side filtering/pagination and item-details.html.
   ========================================================================== */

const BB_BROWSE_STATE = {
  query: "",
  category: "All",
  availability: "all",
  condition: "all",
  sort: "latest",
  scope: "all",
  page: 1,
  limit: 9,
  items: [],
  pagination: { page: 1, total: 0, hasMore: false },
  loading: false
};

let bbSearchTimer = null;

async function bbInitBrowsePage() {
  const root = document.getElementById("bbBrowseApp");
  if (!root) return;

  BB_BROWSE_STATE.query = bbGetUrlParam("q") || bbGetUrlParam("query") || "";
  BB_BROWSE_STATE.category = bbGetUrlParam("category") || "All";

  const searchInput = document.getElementById("browseSearch");
  const categoryFilter = document.getElementById("filterCategory");
  const availabilityFilter = document.getElementById("filterAvailability");
  const conditionFilter = document.getElementById("filterCondition");
  const sortFilter = document.getElementById("filterSort");
  const scopeToggle = document.getElementById("filterCollegeScope");
  const scopeLabel = document.getElementById("filterCollegeScopeLabel");

  const currentUser = await bbFetchCurrentUser();
  if (scopeToggle) {
    if (currentUser?.college) {
      scopeToggle.disabled = false;
      scopeToggle.checked = true;
      BB_BROWSE_STATE.scope = "college";
      if (scopeLabel) {
        scopeLabel.textContent = `My college only (${currentUser.college})`;
      }
    } else {
      scopeToggle.checked = false;
      scopeToggle.disabled = true;
      BB_BROWSE_STATE.scope = "all";
      if (scopeLabel) {
        scopeLabel.textContent = "All colleges (log in to filter by your college)";
      }
    }
  }

  if (searchInput) searchInput.value = BB_BROWSE_STATE.query;
  if (categoryFilter) categoryFilter.value = BB_BROWSE_STATE.category;

  const triggerReload = () => {
    BB_BROWSE_STATE.query = searchInput?.value.trim() || "";
    BB_BROWSE_STATE.category = categoryFilter?.value || "All";
    BB_BROWSE_STATE.availability = availabilityFilter?.value || "all";
    BB_BROWSE_STATE.condition = conditionFilter?.value || "all";
    BB_BROWSE_STATE.sort = sortFilter?.value || "latest";
    BB_BROWSE_STATE.scope = scopeToggle?.checked && currentUser ? "college" : "all";
    BB_BROWSE_STATE.page = 1;
    bbFetchBrowseItems({ append: false });
  };

  searchInput?.addEventListener("input", () => {
    clearTimeout(bbSearchTimer);
    bbSearchTimer = setTimeout(triggerReload, 280);
  });

  [categoryFilter, availabilityFilter, conditionFilter, sortFilter, scopeToggle].forEach((el) =>
    el?.addEventListener("change", triggerReload)
  );

  document.getElementById("browseReset")?.addEventListener("click", () => {
    if (searchInput) searchInput.value = "";
    if (categoryFilter) categoryFilter.value = "All";
    if (availabilityFilter) availabilityFilter.value = "all";
    if (conditionFilter) conditionFilter.value = "all";
    if (sortFilter) sortFilter.value = "latest";
    if (scopeToggle && currentUser) scopeToggle.checked = true;
    triggerReload();
  });

  document.getElementById("loadMoreItems")?.addEventListener("click", () => {
    if (BB_BROWSE_STATE.loading || !BB_BROWSE_STATE.pagination.hasMore) return;
    BB_BROWSE_STATE.page += 1;
    bbFetchBrowseItems({ append: true });
  });

  await bbFetchBrowseItems({ append: false });
}

async function bbFetchBrowseItems({ append = false } = {}) {
  const container = document.getElementById("browseResults");
  const empty = document.getElementById("browseEmpty");
  const loadMore = document.getElementById("loadMoreItems");
  const scopeHint = document.getElementById("browseScopeHint");
  const scopeToggle = document.getElementById("filterCollegeScope");
  if (!container) return;

  BB_BROWSE_STATE.loading = true;

  if (!append) {
    container.innerHTML = `
      <div class="col-12 text-center py-5 text-muted">
        <div class="spinner-border text-primary mb-2" role="status"><span class="visually-hidden">Loading…</span></div>
        <div class="small">Searching campus items…</div>
      </div>
    `;
    empty?.classList.add("d-none");
    if (loadMore) loadMore.style.display = "none";
  } else if (loadMore) {
    loadMore.disabled = true;
    loadMore.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>Loading…`;
  }

  try {
    const params = new URLSearchParams({
      q: BB_BROWSE_STATE.query,
      category: BB_BROWSE_STATE.category,
      availability: BB_BROWSE_STATE.availability,
      condition: BB_BROWSE_STATE.condition,
      sort: BB_BROWSE_STATE.sort,
      scope: BB_BROWSE_STATE.scope,
      page: String(BB_BROWSE_STATE.page),
      limit: String(BB_BROWSE_STATE.limit)
    });

    const data = await window.bbApi.get(`/items?${params.toString()}`);
    const fetched = data.items || [];
    BB_BROWSE_STATE.items = append ? [...BB_BROWSE_STATE.items, ...fetched] : fetched;
    BB_BROWSE_STATE.pagination = data.pagination || { page: 1, total: fetched.length, hasMore: false };

    container.innerHTML = BB_BROWSE_STATE.items.map((item) => bbItemCardHTML(item)).join("");
    empty?.classList.toggle("d-none", BB_BROWSE_STATE.items.length > 0);

    if (scopeHint) {
      const total = BB_BROWSE_STATE.pagination.total || 0;
      const currentUser = bbGetCurrentUser();
      if (BB_BROWSE_STATE.scope === "college" && currentUser?.college) {
        scopeHint.innerHTML = `
          <span>Showing <strong>${total}</strong> item${total === 1 ? "" : "s"} from <strong>${bbEscapeHTML(currentUser.college)}</strong>.</span>
          <button type="button" class="btn btn-link btn-sm p-0 fw-semibold" id="showAllCollegesBtn">View items from all colleges</button>
        `;
        document.getElementById("showAllCollegesBtn")?.addEventListener("click", () => {
          if (scopeToggle) scopeToggle.checked = false;
          BB_BROWSE_STATE.scope = "all";
          BB_BROWSE_STATE.page = 1;
          bbFetchBrowseItems({ append: false });
        });
      } else {
        scopeHint.innerHTML = `<span>Showing <strong>${total}</strong> item${total === 1 ? "" : "s"} across all colleges.</span>`;
      }
    }

    if (loadMore) {
      const remaining = Math.max(0, BB_BROWSE_STATE.pagination.total - BB_BROWSE_STATE.items.length);
      loadMore.disabled = false;
      loadMore.style.display = BB_BROWSE_STATE.pagination.hasMore ? "inline-flex" : "none";
      loadMore.innerHTML = `<i class="bi bi-plus-circle me-2"></i>Load More (${remaining} left)`;
    }
  } catch (error) {
    if (!append) {
      container.innerHTML = "";
      empty?.classList.remove("d-none");
    }
    if (loadMore) {
      loadMore.disabled = false;
      loadMore.innerHTML = `<i class="bi bi-plus-circle me-2"></i>Load More`;
    }
    bbShowToast(error.message || "Failed to load items.", "error");
  } finally {
    BB_BROWSE_STATE.loading = false;
  }
}

/* --------------------------------------------------------------------------
   Item details page
   -------------------------------------------------------------------------- */

async function bbInitItemDetailsPage() {
  const root = document.getElementById("bbItemDetails");
  if (!root) return;

  const itemId = bbGetUrlParam("id");
  if (!itemId) {
    root.innerHTML = bbItemNotFoundHTML();
    return;
  }

  root.innerHTML = `
    <div class="bb-card p-5 text-center text-muted">
      <div class="spinner-border text-primary mb-2" role="status"><span class="visually-hidden">Loading…</span></div>
      <div class="small">Loading item details…</div>
    </div>
  `;

  try {
    const [detailsData, user] = await Promise.all([
      window.bbApi.get(`/items/${encodeURIComponent(itemId)}`),
      bbFetchCurrentUser()
    ]);

    const item = detailsData.item;
    const owner = detailsData.owner || item.owner;
    const reviews = detailsData.reviews?.length ? detailsData.reviews : detailsData.ownerReviews || [];

    if (!item) {
      root.innerHTML = bbItemNotFoundHTML();
      return;
    }

    const isOwnItem = user && user.id === item.ownerId;
    const isAvailable = item.availabilityStatus === BB_ITEM_STATUS.AVAILABLE;
    const ownerRating = Number(owner?.rating || 0);
    const reviewsCount = Number(owner?.reviewCount || 0);
    const images = item.images?.length ? item.images : [{ url: item.primaryImage }];

    root.innerHTML = `
      <div class="row g-4">
        <div class="col-lg-7">
          <div class="bb-card overflow-hidden">
            <img id="bbMainItemImage" src="${bbEscapeHTML(images[0].url)}" class="img-fluid w-100" style="max-height:520px;object-fit:cover;" alt="${bbEscapeHTML(item.title)}" onerror="bbImageFallback(this)">
            ${images.length > 1 ? `
              <div class="d-flex gap-2 p-3 bg-soft overflow-auto">
                ${images.map((img, idx) => `
                  <button type="button" class="btn p-0 border ${idx === 0 ? "border-primary border-2" : ""} rounded-3 overflow-hidden" data-item-thumb="${bbEscapeHTML(img.url)}" style="width:72px;height:56px;flex:0 0 auto;">
                    <img src="${bbEscapeHTML(img.url)}" alt="${bbEscapeHTML(item.title)} thumbnail ${idx + 1}" class="w-100 h-100" style="object-fit:cover;" onerror="bbImageFallback(this)">
                  </button>
                `).join("")}
              </div>
            ` : ""}
          </div>

          <div class="bb-card mt-4">
            <div class="bb-card-body">
              <h2 class="text-navy fw-bold mb-2">${bbEscapeHTML(item.title)}</h2>
              <div class="d-flex flex-wrap gap-2 mb-3">
                <span class="badge-soft badge-approved">${bbEscapeHTML(item.category)}</span>
                ${typeof bbStatusBadge === "function" ? bbStatusBadge(item.availabilityStatus) : `<span class="badge-soft badge-available">${bbEscapeHTML(item.availabilityStatus)}</span>`}
                <span class="badge-soft badge-returned">Condition: ${bbEscapeHTML(item.condition)}</span>
              </div>
              <p class="text-muted">${bbEscapeHTML(item.description)}</p>
              <div class="row g-3 mt-2">
                <div class="col-sm-6">
                  <div class="p-3 bg-soft rounded-3 h-100">
                    <div class="text-muted small">Available From</div>
                    <div class="fw-bold text-navy">${bbFormatDate(item.availableFrom)}</div>
                  </div>
                </div>
                <div class="col-sm-6">
                  <div class="p-3 bg-soft rounded-3 h-100">
                    <div class="text-muted small">Available Until</div>
                    <div class="fw-bold text-navy">${bbFormatDate(item.availableUntil)}</div>
                  </div>
                </div>
                <div class="col-sm-4">
                  <div class="p-3 bg-soft rounded-3 h-100">
                    <div class="text-muted small">Max Borrow Days</div>
                    <div class="fw-bold text-navy">${item.maxBorrowDays || 7} day${item.maxBorrowDays === 1 ? "" : "s"}</div>
                  </div>
                </div>
                <div class="col-sm-4">
                  <div class="p-3 bg-soft rounded-3 h-100">
                    <div class="text-muted small">Requests</div>
                    <div class="fw-bold text-navy">${item.requestCount || 0}</div>
                  </div>
                </div>
                <div class="col-sm-4">
                  <div class="p-3 bg-soft rounded-3 h-100">
                    <div class="text-muted small">Views</div>
                    <div class="fw-bold text-navy">${item.viewCount || 0}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="bb-card mt-4">
            <div class="bb-card-body">
              <h3 class="h5 text-navy fw-bold mb-3">Reviews</h3>
              ${reviews.length ? reviews.map((rev) => `
                <div class="border-bottom pb-3 mb-3">
                  <div class="d-flex align-items-center justify-content-between mb-1">
                    <div class="fw-bold text-navy">${bbEscapeHTML(rev.reviewer?.fullName || "Student")}</div>
                    <span class="text-warning small">${bbStarsHTML(rev.rating)}</span>
                  </div>
                  ${rev.itemTitle ? `<div class="text-muted small mb-1">Item: ${bbEscapeHTML(rev.itemTitle)}</div>` : ""}
                  <p class="text-muted small mb-1">${bbEscapeHTML(rev.comment)}</p>
                  <div class="text-muted" style="font-size:0.75rem;">${bbFormatDate(rev.createdAt)}</div>
                </div>
              `).join("") : `<p class="text-muted small mb-0">No reviews yet for this item or owner.</p>`}
            </div>
          </div>
        </div>

        <div class="col-lg-5">
          <div class="bb-card mb-4">
            <div class="bb-card-body">
              <h3 class="h5 text-navy fw-bold mb-3">Owner Information</h3>
              <div class="d-flex align-items-center gap-3 mb-3">
                <span class="avatar" style="background:${owner?.avatarColor || "#3B82F6"};width:56px;height:56px;font-size:1.2rem;">${bbGetInitials(owner?.fullName || "?")}</span>
                <div>
                  <div class="fw-bold text-navy">${bbEscapeHTML(owner?.fullName || "BorrowBox Student")}</div>
                  <div class="text-muted small">${bbEscapeHTML(owner?.department || "Student")} • ${bbEscapeHTML(owner?.college || item.college || "")}</div>
                </div>
              </div>
              <div class="d-flex align-items-center gap-2 mb-2">
                <span class="text-warning">${bbStarsHTML(ownerRating)}</span>
                <strong>${ownerRating ? ownerRating.toFixed(1) : "New"}</strong>
                <span class="text-muted small">(${reviewsCount} review${reviewsCount === 1 ? "" : "s"})</span>
              </div>
              <p class="text-muted small mb-0">
                <i class="bi bi-shield-check me-1 text-primary-bb"></i>
                Reliability Score: <strong>${Math.round(owner?.reliabilityScore ?? 100)}%</strong>
              </p>
            </div>
          </div>

          <div class="bb-card mb-4">
            <div class="bb-card-body">
              <h3 class="h5 text-navy fw-bold mb-2">Borrowing Instructions</h3>
              <p class="text-muted mb-0">${bbEscapeHTML(item.instructions || "Contact the owner after approval to arrange pickup and return.")}</p>
              ${item.depositNotes ? `<div class="alert alert-light border mt-3 mb-0 small"><strong>Deposit / Handover Note:</strong> ${bbEscapeHTML(item.depositNotes)}</div>` : ""}
            </div>
          </div>

          <div class="bb-card" id="request">
            <div class="bb-card-body">
              <h3 class="h5 text-navy fw-bold mb-3">Request to Borrow</h3>
              ${isOwnItem ? `
                <div class="alert alert-info mb-0"><i class="bi bi-info-circle me-2"></i>You cannot request your own listed item.</div>
              ` : !isAvailable ? `
                <div class="alert alert-warning mb-0"><i class="bi bi-exclamation-triangle me-2"></i>This item is currently ${bbEscapeHTML(item.availabilityStatus)}.</div>
              ` : !user ? `
                <div class="alert alert-info mb-3"><i class="bi bi-box-arrow-in-right me-2"></i>Please login to send a borrowing request.</div>
                <a href="login.html?next=${encodeURIComponent(`item-details.html?id=${item.id}`)}" class="btn btn-bb-primary w-100">Login to Borrow</a>
              ` : `
                <form id="borrowRequestForm" novalidate>
                  <div class="mb-3">
                    <label class="form-label" for="requestStartDate">Requested Start Date</label>
                    <input type="date" class="form-control" id="requestStartDate" min="${bbTodayISO()}" required>
                    <div class="invalid-feedback" id="requestStartDateError"></div>
                  </div>
                  <div class="mb-3">
                    <label class="form-label" for="requestReturnDate">Expected Return Date (max ${item.maxBorrowDays || 7} days)</label>
                    <input type="date" class="form-control" id="requestReturnDate" min="${bbTodayISO()}" required>
                    <div class="invalid-feedback" id="requestReturnDateError"></div>
                  </div>
                  <div class="mb-3">
                    <label class="form-label" for="requestMessage">Message to Owner</label>
                    <textarea class="form-control" id="requestMessage" rows="4" placeholder="Introduce yourself and explain why you need this item..."></textarea>
                    <div class="invalid-feedback" id="requestMessageError"></div>
                  </div>
                  <div class="auth-alert error" id="requestAlert" style="display:none;"></div>
                  <button type="submit" class="btn btn-bb-primary w-100"><i class="bi bi-send me-2"></i>Send Borrowing Request</button>
                </form>
              `}
            </div>
          </div>
        </div>
      </div>
    `;

    root.querySelectorAll("[data-item-thumb]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mainImg = document.getElementById("bbMainItemImage");
        if (mainImg) mainImg.src = btn.dataset.itemThumb;
        root.querySelectorAll("[data-item-thumb]").forEach((b) => b.classList.remove("border-primary", "border-2"));
        btn.classList.add("border-primary", "border-2");
      });
    });

    if (user && !isOwnItem && isAvailable) {
      document.getElementById("borrowRequestForm")?.addEventListener("submit", (event) => {
        event.preventDefault();
        bbSubmitBorrowRequest(item);
      });
      if (window.location.hash === "#request") {
        document.getElementById("request")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  } catch (error) {
    if (error.status === 404) {
      root.innerHTML = bbItemNotFoundHTML();
      return;
    }
    root.innerHTML = `
      <div class="bb-card p-5 text-center">
        <i class="bi bi-exclamation-triangle display-4 text-danger mb-3"></i>
        <h2 class="text-navy">Unable to load item</h2>
        <p class="text-muted">${bbEscapeHTML(error.message || "Please try again later.")}</p>
        <a href="browse.html" class="btn btn-bb-primary mt-3">Back to Browse</a>
      </div>
    `;
  }
}

function bbItemNotFoundHTML() {
  return `
    <div class="bb-card p-5 text-center">
      <i class="bi bi-search display-4 text-muted mb-3"></i>
      <h2 class="text-navy">Item not found</h2>
      <p class="text-muted">The item may have been removed or the link is incorrect.</p>
      <a href="browse.html" class="btn btn-bb-primary mt-3">Back to Browse</a>
    </div>
  `;
}

async function bbSubmitBorrowRequest(item) {
  const form = document.getElementById("borrowRequestForm");
  const startInput = document.getElementById("requestStartDate");
  const returnInput = document.getElementById("requestReturnDate");
  const messageInput = document.getElementById("requestMessage");
  const alertBox = document.getElementById("requestAlert");
  const submitBtn = form.querySelector('button[type="submit"]');

  const startDate = startInput.value;
  const returnDate = returnInput.value;
  const message = messageInput.value.trim();

  const showAlert = (text) => {
    if (!alertBox) return;
    alertBox.className = "auth-alert error";
    alertBox.innerHTML = `<i class="bi bi-exclamation-triangle me-2"></i>${bbEscapeHTML(text)}`;
    alertBox.style.display = "block";
  };

  if (alertBox) alertBox.style.display = "none";
  bbClearFormErrors(form);

  if (!startDate) {
    bbSetFieldError(startInput, document.getElementById("requestStartDateError"), "Start date is required.");
    showAlert("Please choose a start date.");
    return;
  }
  if (!returnDate) {
    bbSetFieldError(returnInput, document.getElementById("requestReturnDateError"), "Return date is required.");
    showAlert("Please choose an expected return date.");
    return;
  }
  if (returnDate <= startDate) {
    bbSetFieldError(returnInput, document.getElementById("requestReturnDateError"), "Return date must be after start date.");
    showAlert("Expected return date must be after the start date.");
    return;
  }

  const diffDays = Math.ceil((new Date(returnDate) - new Date(startDate)) / (1000 * 60 * 60 * 24));
  if (item.maxBorrowDays && diffDays > item.maxBorrowDays) {
    bbSetFieldError(
      returnInput,
      document.getElementById("requestReturnDateError"),
      `Duration exceeds max borrow limit of ${item.maxBorrowDays} days.`
    );
    showAlert(`Requested duration (${diffDays} days) exceeds this item's maximum of ${item.maxBorrowDays} days.`);
    return;
  }

  const originalHTML = submitBtn.innerHTML;
  submitBtn.disabled = true;
  submitBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>Sending…`;

  try {
    await window.bbApi.post(
      "/borrowings",
      {
        itemId: item.id,
        startDate,
        expectedReturnDate: returnDate,
        message
      },
      { redirectOnUnauthorized: true }
    );
    bbShowToast("Borrowing request sent successfully.", "success");
    setTimeout(() => {
      window.location.href = "my-borrowings.html";
    }, 600);
  } catch (error) {
    if (error.fieldMap?.startDate) {
      bbSetFieldError(startInput, document.getElementById("requestStartDateError"), error.fieldMap.startDate);
    }
    if (error.fieldMap?.expectedReturnDate) {
      bbSetFieldError(returnInput, document.getElementById("requestReturnDateError"), error.fieldMap.expectedReturnDate);
    }
    if (error.fieldMap?.message) {
      bbSetFieldError(messageInput, document.getElementById("requestMessageError"), error.fieldMap.message);
    }
    showAlert(error.message || "Could not send borrowing request.");
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = originalHTML;
  }
}

function bbInitMarketplacePages() {
  bbInitBrowsePage();
  bbInitItemDetailsPage();
}

document.addEventListener("DOMContentLoaded", bbInitMarketplacePages);
