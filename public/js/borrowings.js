/* ==========================================================================
   BorrowBox – Borrowings and History Pages
   Shows items a student has requested/borrowed and full status audit history.
   ========================================================================== */

function bbBorrowingStatusLabel(borrowing) {
  const map = {
    pending: ["Pending Approval", "badge-pending"],
    approved: ["Approved (Ready for Pickup)", "badge-approved"],
    borrowed: ["Currently Borrowed", "badge-approved"],
    return_requested: ["Return Initiated", "badge-pending"],
    overdue: ["Overdue", "badge-rejected"],
    returned: ["Returned", "badge-returned"],
    rejected: ["Rejected", "badge-rejected"],
    cancelled: ["Cancelled", "badge-rejected"]
  };
  return map[borrowing.status] || ["Unknown", "badge-pending"];
}

async function bbRenderMyBorrowingsPage(container, user) {
  container.innerHTML = `
    <div class="page-heading mb-4">
      <h1>My Borrowings</h1>
      <p>Track items you have requested, borrowed and returned.</p>
    </div>
    <div class="panel p-5 text-center text-muted">
      <div class="spinner-border text-primary mb-2" role="status"><span class="visually-hidden">Loading…</span></div>
      <div class="small">Loading your borrowings…</div>
    </div>
  `;

  let requests = [];
  try {
    const data = await window.bbApi.get("/borrowings/outgoing", {
      redirectOnUnauthorized: true
    });
    requests = data.borrowings || [];
  } catch (error) {
    container.innerHTML = `
      <div class="panel p-5 text-center">
        <i class="bi bi-exclamation-triangle display-4 text-danger mb-3"></i>
        <h2 class="text-navy">Unable to load borrowings</h2>
        <p class="text-muted">${bbEscapeHTML(error.message || "Please try again.")}</p>
      </div>
    `;
    bbShowToast(error.message || "Could not load your borrowings.", "error");
    return;
  }

  container.innerHTML = `
    <div class="page-heading mb-4">
      <h1>My Borrowings</h1>
      <p>Track items you have requested, borrowed and returned.</p>
    </div>
    <div class="row g-4">
      ${requests.length ? requests.map((request) => bbBorrowingCardHTML(request)).join("") : `
        <div class="col-12"><div class="panel p-5 text-center"><i class="bi bi-bag display-4 text-muted mb-3"></i><h2 class="text-navy">No borrowings yet</h2><p class="text-muted">Browse items and send your first borrowing request.</p><a href="browse.html" class="btn btn-bb-primary mt-3">Browse Items</a></div></div>
      `}
    </div>
  `;

  container.querySelectorAll("[data-cancel-request]").forEach((button) => {
    button.addEventListener("click", async () => {
      const id = button.dataset.cancelRequest;
      button.disabled = true;
      button.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span>Cancelling…`;
      try {
        await window.bbApi.patch(`/borrowings/${encodeURIComponent(id)}/cancel`, {}, {
          redirectOnUnauthorized: true
        });
        bbShowToast("Borrow request cancelled.", "info");
        await bbRenderMyBorrowingsPage(container, user);
      } catch (error) {
        button.disabled = false;
        button.innerHTML = "Cancel";
        bbShowToast(error.message || "Could not cancel request.", "error");
      }
    });
  });
}

function bbBorrowingCardHTML(borrowing) {
  const item = borrowing.item;
  const owner = borrowing.owner;
  const [label, badgeClass] = bbBorrowingStatusLabel(borrowing);
  const dueDate = borrowing.dueDate || borrowing.expectedReturnDate;
  const canReturn = ["borrowed", "overdue"].includes(borrowing.status);
  const canCancel = borrowing.status === "pending";

  return `
    <div class="col-12 col-md-6 col-xl-4">
      <article class="bb-card h-100">
        <div class="item-card-img">
          <img src="${bbEscapeHTML(item?.primaryImage || "assets/images/item-placeholder.svg")}" alt="${bbEscapeHTML(item?.title || "Item")}" loading="lazy" onerror="bbImageFallback(this)">
        </div>
        <div class="bb-card-body d-flex flex-column">
          <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
            <span class="badge-soft ${badgeClass}">${label}</span>
            <span class="badge-soft badge-approved">${bbEscapeHTML(item?.category || "Item")}</span>
          </div>
          <h3 class="h5 fw-bold text-navy mb-1">${bbEscapeHTML(item?.title || "Item removed")}</h3>
          <p class="text-muted small mb-2">Owner: ${bbEscapeHTML(owner?.fullName || "Student")}</p>
          <div class="meta-row"><i class="bi bi-calendar-event"></i><span>Start: ${bbFormatDate(borrowing.startDate)}</span></div>
          <div class="meta-row"><i class="bi bi-calendar-check"></i><span>Due: ${bbFormatDate(dueDate)}</span></div>
          ${borrowing.actualReturnDate ? `<div class="meta-row"><i class="bi bi-check2-all"></i><span>Returned: ${bbFormatDate(borrowing.actualReturnDate)}</span></div>` : ""}
          ${borrowing.rejectionReason ? `<div class="text-danger small mt-2">Reason: ${bbEscapeHTML(borrowing.rejectionReason)}</div>` : ""}
          ${borrowing.returnConditionNote ? `<div class="text-muted small mt-2">Return note: ${bbEscapeHTML(borrowing.returnConditionNote)}</div>` : ""}
          <div class="d-flex gap-2 mt-3 pt-2">
            <a href="item-details.html?id=${encodeURIComponent(borrowing.itemId)}" class="btn btn-sm btn-bb-dark flex-fill">View Details</a>
            ${canReturn ? `<a href="returns.html" class="btn btn-sm btn-bb-primary flex-fill">Return</a>` : ""}
            ${borrowing.status === "returned" && !borrowing.hasBorrowerReviewed ? `<a href="reviews.html?borrowing=${encodeURIComponent(borrowing.id)}" class="btn btn-sm btn-bb-primary flex-fill"><i class="bi bi-star me-1"></i>Rate & Review</a>` : ""}
            ${borrowing.status === "returned" && borrowing.hasBorrowerReviewed ? `<span class="badge-soft badge-returned align-self-center">Reviewed</span>` : ""}
            ${canCancel ? `<button type="button" class="btn btn-sm btn-bb-danger flex-fill" data-cancel-request="${borrowing.id}">Cancel</button>` : ""}
          </div>
        </div>
      </article>
    </div>
  `;
}

/* --------------------------------------------------------------------------
   History & Audit Timeline
   -------------------------------------------------------------------------- */

async function bbRenderHistoryPage(container, user) {
  const filter = bbGetUrlParam("filter") || "all";

  container.innerHTML = `
    <div class="page-heading mb-4">
      <h1>History</h1>
      <p>Completed and active borrowing/lending transactions.</p>
    </div>
    <div class="panel p-5 text-center text-muted">
      <div class="spinner-border text-primary mb-2" role="status"><span class="visually-hidden">Loading…</span></div>
      <div class="small">Loading transaction history…</div>
    </div>
  `;

  let borrowings = [];
  try {
    const data = await window.bbApi.get(
      `/borrowings/history?filter=${encodeURIComponent(filter)}`,
      { redirectOnUnauthorized: true }
    );
    borrowings = data.borrowings || [];
  } catch (error) {
    container.innerHTML = `
      <div class="panel p-5 text-center">
        <i class="bi bi-exclamation-triangle display-4 text-danger mb-3"></i>
        <h2 class="text-navy">Unable to load history</h2>
        <p class="text-muted">${bbEscapeHTML(error.message || "Please try again.")}</p>
      </div>
    `;
    bbShowToast(error.message || "Could not load history.", "error");
    return;
  }

  container.innerHTML = `
    <div class="page-heading mb-4">
      <h1>History</h1>
      <p>Completed and active borrowing/lending transactions.</p>
    </div>

    <div class="d-flex flex-wrap gap-2 mb-4">
      ${[
        ["all", "All"],
        ["borrowed", "Borrowed Items"],
        ["lent", "Lent Items"],
        ["returned", "Returned Items"]
      ].map(([key, label]) => `
        <a href="history.html?filter=${key}" class="btn btn-sm ${filter === key ? "btn-bb-primary" : "btn-bb-dark"}">${label}</a>
      `).join("")}
    </div>

    <div class="panel">
      <div class="panel-body p-0">
        ${borrowings.length ? `
          <div class="table-responsive">
            <table class="table table-hover align-middle mb-0">
              <thead>
                <tr>
                  <th>Item</th><th>Borrower</th><th>Owner</th><th>Borrow Date</th><th>Return / Due Date</th><th>Status</th><th></th>
                </tr>
              </thead>
              <tbody>
                ${borrowings.map((borrowing) => bbHistoryRowHTML(borrowing, user)).join("")}
              </tbody>
            </table>
          </div>
        ` : `<div class="p-5 text-center text-muted">No transactions found for this filter.</div>`}
      </div>
    </div>

    <div class="modal fade" id="timelineModal" tabindex="-1" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title text-navy">Borrowing Timeline</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body" id="timelineModalBody">
            <div class="text-center py-3 text-muted">Loading…</div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-bb-dark" data-bs-dismiss="modal">Close</button>
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll("[data-view-timeline]").forEach((button) => {
    button.addEventListener("click", async () => {
      const id = button.dataset.viewTimeline;
      const bodyEl = document.getElementById("timelineModalBody");
      if (bodyEl) {
        bodyEl.innerHTML = `<div class="text-center py-3 text-muted"><div class="spinner-border spinner-border-sm text-primary me-2"></div>Loading timeline…</div>`;
      }
      bootstrap.Modal.getOrCreateInstance(document.getElementById("timelineModal")).show();
      try {
        const data = await window.bbApi.get(`/borrowings/${encodeURIComponent(id)}/timeline`, {
          redirectOnUnauthorized: true
        });
        const steps = data.history || [];
        bodyEl.innerHTML = steps.length
          ? `<ul class="list-group list-group-flush">
              ${steps.map((step) => `
                <li class="list-group-item px-0">
                  <div class="d-flex justify-content-between align-items-center mb-1">
                    <span>${bbStatusBadge(step.toStatus)}</span>
                    <small class="text-muted">${new Date(step.createdAt).toLocaleString("en-IN")}</small>
                  </div>
                  <div class="small text-navy fw-semibold">${bbEscapeHTML(step.note || "Status updated")}</div>
                  <div class="text-muted" style="font-size:0.78rem;">By ${bbEscapeHTML(step.changedBy?.fullName || "System")}</div>
                </li>
              `).join("")}
            </ul>`
          : `<p class="text-muted mb-0">No status transitions recorded.</p>`;
      } catch (error) {
        if (bodyEl) {
          bodyEl.innerHTML = `<div class="alert alert-danger mb-0">${bbEscapeHTML(error.message || "Failed to load timeline.")}</div>`;
        }
      }
    });
  });
}

function bbHistoryRowHTML(borrowing, user) {
  const item = borrowing.item;
  const borrower = borrowing.borrower;
  const owner = borrowing.owner;
  const role = borrowing.borrowerId === user.id ? "Borrowed" : "Lent";

  return `
    <tr>
      <td>
        <div class="d-flex align-items-center gap-2">
          <img class="mini-thumb" style="width:44px;height:44px;" src="${bbEscapeHTML(item?.primaryImage || "assets/images/item-placeholder.svg")}" alt="${bbEscapeHTML(item?.title || "Item")}" onerror="bbImageFallback(this)">
          <div>
            <div class="fw-bold text-navy">${bbEscapeHTML(item?.title || "Item removed")}</div>
            <div class="text-muted small">${role}</div>
          </div>
        </div>
      </td>
      <td>${bbEscapeHTML(borrower?.fullName || "Student")}</td>
      <td>${bbEscapeHTML(owner?.fullName || "Student")}</td>
      <td>${bbFormatDate(borrowing.borrowDate || borrowing.startDate)}</td>
      <td>${bbFormatDate(borrowing.actualReturnDate || borrowing.dueDate)}</td>
      <td>${bbStatusBadge(borrowing.status)}</td>
      <td class="text-nowrap">
        <button type="button" class="btn btn-sm btn-bb-light border me-1" data-view-timeline="${borrowing.id}">Timeline</button>
        ${borrowing.borrowerId === user.id && borrowing.status === "returned" && !borrowing.hasBorrowerReviewed ? `<a class="btn btn-sm btn-bb-primary me-1" href="reviews.html?borrowing=${encodeURIComponent(borrowing.id)}">Review</a>` : ""}
        <a class="btn btn-sm btn-bb-dark" href="item-details.html?id=${encodeURIComponent(borrowing.itemId)}">View</a>
      </td>
    </tr>
  `;
}

BB_PAGE_RENDERERS["my-borrowings"] = bbRenderMyBorrowingsPage;
BB_PAGE_RENDERERS.history = bbRenderHistoryPage;
