/* ==========================================================================
   BorrowBox – Borrow Request Management
   Owners approve/reject incoming requests and confirm item pickup.
   ========================================================================== */

async function bbRenderRequestsPage(container, user) {
  const itemFilter = bbGetUrlParam("item") || "";

  container.innerHTML = `
    <div class="page-heading mb-4">
      <h1>Borrow Requests</h1>
      <p>Review requests for items you have listed and confirm pickups.</p>
    </div>
    <div class="panel p-5 text-center text-muted">
      <div class="spinner-border text-primary mb-2" role="status"><span class="visually-hidden">Loading…</span></div>
      <div class="small">Loading incoming requests…</div>
    </div>
  `;

  let requests = [];
  try {
    const query = itemFilter ? `?itemId=${encodeURIComponent(itemFilter)}` : "";
    const data = await window.bbApi.get(`/borrowings/incoming${query}`, {
      redirectOnUnauthorized: true
    });
    requests = data.borrowings || [];
  } catch (error) {
    container.innerHTML = `
      <div class="panel p-5 text-center">
        <i class="bi bi-exclamation-triangle display-4 text-danger mb-3"></i>
        <h2 class="text-navy">Unable to load requests</h2>
        <p class="text-muted">${bbEscapeHTML(error.message || "Please try again.")}</p>
      </div>
    `;
    bbShowToast(error.message || "Could not load requests.", "error");
    return;
  }

  const pending = requests.filter((r) => r.status === "pending");
  const awaitingPickup = requests.filter((r) => r.status === "approved");
  const history = requests.filter((r) => !["pending", "approved"].includes(r.status));

  container.innerHTML = `
    <div class="page-heading mb-4">
      <h1>Borrow Requests</h1>
      <p>Review requests for items you have listed and confirm pickups.</p>
    </div>

    <div class="d-flex gap-2 mb-4">
      <button class="btn btn-sm ${!itemFilter ? "btn-bb-primary" : "btn-bb-dark"}" type="button" data-request-filter="">All Requests</button>
      ${itemFilter ? `<a class="btn btn-sm btn-bb-dark" href="requests.html">Clear item filter</a>` : ""}
    </div>

    <h2 class="h5 text-navy mb-3">Pending <span class="badge bg-primary">${pending.length}</span></h2>
    <div class="row g-4 mb-5">
      ${pending.length ? pending.map((request) => bbRequestCardHTML(request, "pending")).join("") : `
        <div class="col-12"><div class="panel p-4 text-center text-muted">No pending requests.</div></div>
      `}
    </div>

    <h2 class="h5 text-navy mb-3">Approved (Awaiting Pickup) <span class="badge bg-success">${awaitingPickup.length}</span></h2>
    <div class="row g-4 mb-5">
      ${awaitingPickup.length ? awaitingPickup.map((request) => bbRequestCardHTML(request, "approved")).join("") : `
        <div class="col-12"><div class="panel p-4 text-center text-muted">No approved requests waiting for pickup.</div></div>
      `}
    </div>

    <h2 class="h5 text-navy mb-3">History</h2>
    <div class="row g-4">
      ${history.length ? history.map((request) => bbRequestCardHTML(request, "history")).join("") : `
        <div class="col-12"><div class="panel p-4 text-center text-muted">No completed or rejected requests yet.</div></div>
      `}
    </div>

    <div class="modal fade" id="rejectReasonModal" tabindex="-1" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title text-navy">Reject Borrow Request</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body">
            <label class="form-label" for="rejectReasonInput">Reason (optional)</label>
            <textarea class="form-control" id="rejectReasonInput" rows="3" placeholder="Let the student know why this request cannot be approved..."></textarea>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-bb-dark" data-bs-dismiss="modal">Cancel</button>
            <button type="button" class="btn btn-bb-danger" id="confirmRejectBtn">Reject Request</button>
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelector('[data-request-filter=""]')?.addEventListener("click", () => {
    window.location.href = "requests.html";
  });

  container.querySelectorAll("[data-approve-request]").forEach((button) => {
    button.addEventListener("click", async () => {
      await bbRunRequestAction(button, async () => {
        await window.bbApi.patch(
          `/borrowings/${encodeURIComponent(button.dataset.approveRequest)}/approve`,
          {},
          { redirectOnUnauthorized: true }
        );
        bbShowToast("Request approved. Confirm pickup when handing over the item.", "success");
        await bbRenderRequestsPage(container, user);
      });
    });
  });

  let pendingRejectId = null;
  container.querySelectorAll("[data-reject-request]").forEach((button) => {
    button.addEventListener("click", () => {
      pendingRejectId = button.dataset.rejectRequest;
      const reasonInput = document.getElementById("rejectReasonInput");
      if (reasonInput) reasonInput.value = "";
      bootstrap.Modal.getOrCreateInstance(document.getElementById("rejectReasonModal")).show();
    });
  });

  document.getElementById("confirmRejectBtn")?.addEventListener("click", async () => {
    if (!pendingRejectId) return;
    const btn = document.getElementById("confirmRejectBtn");
    const reason = document.getElementById("rejectReasonInput")?.value.trim() || "";
    await bbRunRequestAction(btn, async () => {
      await window.bbApi.patch(
        `/borrowings/${encodeURIComponent(pendingRejectId)}/reject`,
        { reason },
        { redirectOnUnauthorized: true }
      );
      bootstrap.Modal.getInstance(document.getElementById("rejectReasonModal"))?.hide();
      bbShowToast("Request rejected.", "info");
      await bbRenderRequestsPage(container, user);
    });
  });

  container.querySelectorAll("[data-confirm-pickup]").forEach((button) => {
    button.addEventListener("click", async () => {
      await bbRunRequestAction(button, async () => {
        await window.bbApi.patch(
          `/borrowings/${encodeURIComponent(button.dataset.confirmPickup)}/pickup`,
          {},
          { redirectOnUnauthorized: true }
        );
        bbShowToast("Pickup confirmed. Item is now marked as borrowed.", "success");
        await bbRenderRequestsPage(container, user);
      });
    });
  });
}

async function bbRunRequestAction(button, fn) {
  const originalHTML = button.innerHTML;
  button.disabled = true;
  button.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span>Working…`;
  try {
    await fn();
  } catch (error) {
    button.disabled = false;
    button.innerHTML = originalHTML;
    bbShowToast(error.message || "Action failed.", "error");
  }
}

function bbRequestCardHTML(request, mode) {
  const item = request.item;
  const borrower = request.borrower;

  return `
    <div class="col-12 col-lg-6">
      <article class="bb-card h-100">
        <div class="bb-card-body">
          <div class="d-flex justify-content-between align-items-start gap-2 mb-3">
            <div class="d-flex align-items-center gap-3">
              <img class="mini-thumb" src="${bbEscapeHTML(item?.primaryImage || "assets/images/item-placeholder.svg")}" alt="${bbEscapeHTML(item?.title || "Item")}" onerror="bbImageFallback(this)">
              <div>
                <div class="mini-title">${bbEscapeHTML(item?.title || "Item removed")}</div>
                <div class="mini-subtitle">Requested ${bbFormatDate(request.createdAt)}</div>
              </div>
            </div>
            ${bbStatusBadge(request.status)}
          </div>

          <div class="d-flex align-items-center gap-2 mb-3">
            <span class="avatar" style="background:${borrower?.avatarColor || "#3B82F6"};">${bbGetInitials(borrower?.fullName || "?")}</span>
            <div>
              <div class="fw-bold text-navy">${bbEscapeHTML(borrower?.fullName || "Student")}</div>
              <div class="text-muted small">${bbEscapeHTML(borrower?.department || "")} • Reliability ${Math.round(borrower?.reliabilityScore ?? 100)}%</div>
            </div>
            <a class="btn btn-sm btn-bb-light border ms-auto" href="profile.html?user=${encodeURIComponent(request.borrowerId)}">View Profile</a>
          </div>

          <div class="row g-2 small mb-3">
            <div class="col-6"><span class="text-muted">Start:</span> <strong>${bbFormatDate(request.startDate)}</strong></div>
            <div class="col-6"><span class="text-muted">Return:</span> <strong>${bbFormatDate(request.expectedReturnDate)}</strong></div>
          </div>

          ${request.message ? `<p class="text-muted mb-3"><i class="bi bi-chat-left-text me-1"></i>${bbEscapeHTML(request.message)}</p>` : ""}
          ${request.rejectionReason ? `<div class="alert alert-light border small mb-3"><strong>Rejection reason:</strong> ${bbEscapeHTML(request.rejectionReason)}</div>` : ""}

          ${mode === "pending" ? `
            <div class="d-flex gap-2">
              <button class="btn btn-bb-success flex-fill" type="button" data-approve-request="${request.id}"><i class="bi bi-check2 me-1"></i>Approve</button>
              <button class="btn btn-bb-danger flex-fill" type="button" data-reject-request="${request.id}"><i class="bi bi-x-lg me-1"></i>Reject</button>
            </div>
          ` : mode === "approved" ? `
            <div class="d-flex gap-2">
              <button class="btn btn-bb-primary flex-fill" type="button" data-confirm-pickup="${request.id}"><i class="bi bi-box-arrow-up-right me-1"></i>Confirm Pickup</button>
            </div>
          ` : `
            <div class="small text-muted">Status: ${bbStatusBadge(request.status)}</div>
          `}
        </div>
      </article>
    </div>
  `;
}

BB_PAGE_RENDERERS.requests = bbRenderRequestsPage;
