/* ==========================================================================
   BorrowBox – Return Management
   Two-step return flow: borrower initiates return, owner confirms receipt.
   ========================================================================== */

async function bbRenderReturnsPage(container, user) {
  container.innerHTML = `
    <div class="page-heading mb-4">
      <h1>Return Management</h1>
      <p>Initiate returns for borrowed items and confirm returns for items you lent.</p>
    </div>
    <div class="panel p-5 text-center text-muted">
      <div class="spinner-border text-primary mb-2" role="status"><span class="visually-hidden">Loading…</span></div>
      <div class="small">Loading return records…</div>
    </div>
  `;

  let returnsData;
  try {
    returnsData = await window.bbApi.get("/borrowings/returns", {
      redirectOnUnauthorized: true
    });
  } catch (error) {
    container.innerHTML = `
      <div class="panel p-5 text-center">
        <i class="bi bi-exclamation-triangle display-4 text-danger mb-3"></i>
        <h2 class="text-navy">Unable to load returns</h2>
        <p class="text-muted">${bbEscapeHTML(error.message || "Please try again.")}</p>
      </div>
    `;
    bbShowToast(error.message || "Could not load returns.", "error");
    return;
  }

  const borrowerActive = returnsData.borrowerActive || [];
  const ownerIncoming = returnsData.ownerIncoming || [];
  const history = returnsData.history || [];

  container.innerHTML = `
    <div class="page-heading mb-4">
      <h1>Return Management</h1>
      <p>Initiate returns for borrowed items and confirm returns for items you lent.</p>
    </div>

    <h2 class="h5 text-navy mb-3">My Active Borrowings <span class="badge bg-primary">${borrowerActive.length}</span></h2>
    <div class="row g-4 mb-5">
      ${borrowerActive.length ? borrowerActive.map((b) => bbBorrowerReturnCardHTML(b)).join("") : `
        <div class="col-12"><div class="panel p-4 text-center text-muted">No active borrowings to return.</div></div>
      `}
    </div>

    <h2 class="h5 text-navy mb-3">Incoming Returns to Confirm (Items I Lent) <span class="badge bg-success">${ownerIncoming.length}</span></h2>
    <div class="row g-4 mb-5">
      ${ownerIncoming.length ? ownerIncoming.map((b) => bbOwnerReturnCardHTML(b)).join("") : `
        <div class="col-12"><div class="panel p-4 text-center text-muted">No lent items awaiting return confirmation.</div></div>
      `}
    </div>

    <h2 class="h5 text-navy mb-3">Return History</h2>
    <div class="row g-4">
      ${history.length ? history.map((b) => bbReturnedCardHTML(b, user)).join("") : `
        <div class="col-12"><div class="panel p-4 text-center text-muted">No returned items yet.</div></div>
      `}
    </div>

    <div class="modal fade" id="initiateReturnModal" tabindex="-1" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title text-navy">Initiate Return</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body">
            <p class="mb-2">Mark <strong id="initiateItemName"></strong> as returned to <strong id="initiateOwnerName"></strong>?</p>
            <div class="mb-2">
              <label class="form-label small" for="borrowerReturnNoteInput">Handover Note (optional)</label>
              <textarea class="form-control" id="borrowerReturnNoteInput" rows="2" placeholder="e.g. Left at hostel reception or handed over after class..."></textarea>
            </div>
            <p class="text-muted small mb-0">The owner will confirm receipt and record the return condition.</p>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-bb-dark" data-bs-dismiss="modal">Cancel</button>
            <button type="button" class="btn btn-bb-primary" id="confirmInitiateReturnBtn">Mark Return Initiated</button>
          </div>
        </div>
      </div>
    </div>

    <div class="modal fade" id="confirmReturnModal" tabindex="-1" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title text-navy">Confirm Return</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body">
            <p class="mb-2">Confirm you received <strong id="confirmItemName"></strong> from <strong id="confirmBorrowerName"></strong>?</p>
            <div class="mb-2">
              <label class="form-label small" for="returnConditionNoteInput">Return Condition Note</label>
              <textarea class="form-control" id="returnConditionNoteInput" rows="3" placeholder="e.g. Returned in good condition with all accessories."></textarea>
            </div>
            <p class="text-muted small mb-0">Return date will be recorded as today: <strong>${bbFormatDate(bbTodayISO())}</strong>.</p>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-bb-dark" data-bs-dismiss="modal">Cancel</button>
            <button type="button" class="btn btn-bb-success" id="confirmReturnSubmitBtn">Confirm Return</button>
          </div>
        </div>
      </div>
    </div>
  `;

  let pendingInitiateId = null;
  container.querySelectorAll("[data-initiate-return]").forEach((button) => {
    button.addEventListener("click", () => {
      pendingInitiateId = button.dataset.initiateReturn;
      const borrowing = borrowerActive.find((b) => b.id === pendingInitiateId);
      document.getElementById("initiateItemName").textContent = borrowing?.item?.title || "this item";
      document.getElementById("initiateOwnerName").textContent = borrowing?.owner?.fullName || "the owner";
      const noteEl = document.getElementById("borrowerReturnNoteInput");
      if (noteEl) noteEl.value = "";
      bootstrap.Modal.getOrCreateInstance(document.getElementById("initiateReturnModal")).show();
    });
  });

  document.getElementById("confirmInitiateReturnBtn")?.addEventListener("click", async () => {
    if (!pendingInitiateId) return;
    const btn = document.getElementById("confirmInitiateReturnBtn");
    const note = document.getElementById("borrowerReturnNoteInput")?.value.trim() || "";
    btn.disabled = true;
    try {
      await window.bbApi.patch(
        `/borrowings/${encodeURIComponent(pendingInitiateId)}/initiate-return`,
        { note },
        { redirectOnUnauthorized: true }
      );
      bootstrap.Modal.getInstance(document.getElementById("initiateReturnModal"))?.hide();
      bbShowToast("Return initiated. The owner has been notified.", "success");
      await bbRenderReturnsPage(container, user);
    } catch (error) {
      btn.disabled = false;
      bbShowToast(error.message || "Could not initiate return.", "error");
    }
  });

  let pendingConfirmId = null;
  container.querySelectorAll("[data-confirm-return]").forEach((button) => {
    button.addEventListener("click", () => {
      pendingConfirmId = button.dataset.confirmReturn;
      const borrowing = ownerIncoming.find((b) => b.id === pendingConfirmId);
      document.getElementById("confirmItemName").textContent = borrowing?.item?.title || "this item";
      document.getElementById("confirmBorrowerName").textContent = borrowing?.borrower?.fullName || "the borrower";
      const noteEl = document.getElementById("returnConditionNoteInput");
      if (noteEl) noteEl.value = "";
      bootstrap.Modal.getOrCreateInstance(document.getElementById("confirmReturnModal")).show();
    });
  });

  document.getElementById("confirmReturnSubmitBtn")?.addEventListener("click", async () => {
    if (!pendingConfirmId) return;
    const btn = document.getElementById("confirmReturnSubmitBtn");
    const returnConditionNote = document.getElementById("returnConditionNoteInput")?.value.trim() || "";
    btn.disabled = true;
    try {
      await window.bbApi.patch(
        `/borrowings/${encodeURIComponent(pendingConfirmId)}/confirm-return`,
        { returnConditionNote },
        { redirectOnUnauthorized: true }
      );
      bootstrap.Modal.getInstance(document.getElementById("confirmReturnModal"))?.hide();
      bbShowToast("Return confirmed! The item is available again.", "success");
      await bbRenderReturnsPage(container, user);
    } catch (error) {
      btn.disabled = false;
      bbShowToast(error.message || "Could not confirm return.", "error");
    }
  });
}

function bbBorrowerReturnCardHTML(borrowing) {
  const item = borrowing.item;
  const owner = borrowing.owner;
  const days = bbDaysUntil(borrowing.dueDate);
  const remaining =
    days === null
      ? "—"
      : days < 0
      ? `${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} overdue`
      : `${days} day${days === 1 ? "" : "s"} left`;
  const isRequested = borrowing.status === "return_requested";

  return `
    <div class="col-12 col-md-6 col-xl-4">
      <article class="bb-card h-100">
        <div class="item-card-img">
          <img src="${bbEscapeHTML(item?.primaryImage || "assets/images/item-placeholder.svg")}" alt="${bbEscapeHTML(item?.title || "Item")}" loading="lazy" onerror="bbImageFallback(this)">
        </div>
        <div class="bb-card-body d-flex flex-column">
          <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
            ${bbStatusBadge(borrowing.status)}
            <span class="badge-soft ${days < 0 ? "badge-rejected" : "badge-pending"}">${remaining}</span>
          </div>
          <h3 class="h5 fw-bold text-navy mb-1">${bbEscapeHTML(item?.title || "Item removed")}</h3>
          <p class="text-muted small mb-2">Owner: ${bbEscapeHTML(owner?.fullName || "Student")}</p>
          <div class="meta-row"><i class="bi bi-calendar-event"></i><span>Borrowed: ${bbFormatDate(borrowing.borrowDate || borrowing.startDate)}</span></div>
          <div class="meta-row"><i class="bi bi-calendar-check"></i><span>Due: ${bbFormatDate(borrowing.dueDate)}</span></div>
          ${isRequested ? `
            <div class="alert alert-info small mt-3 mb-0 py-2">Awaiting owner confirmation</div>
          ` : `
            <button class="btn btn-bb-primary w-100 mt-3" type="button" data-initiate-return="${borrowing.id}">
              <i class="bi bi-arrow-counterclockwise me-2"></i>Return Item
            </button>
          `}
        </div>
      </article>
    </div>
  `;
}

function bbOwnerReturnCardHTML(borrowing) {
  const item = borrowing.item;
  const borrower = borrowing.borrower;
  const isReturnRequested = borrowing.status === "return_requested";

  return `
    <div class="col-12 col-md-6 col-xl-4">
      <article class="bb-card h-100">
        <div class="item-card-img">
          <img src="${bbEscapeHTML(item?.primaryImage || "assets/images/item-placeholder.svg")}" alt="${bbEscapeHTML(item?.title || "Item")}" loading="lazy" onerror="bbImageFallback(this)">
        </div>
        <div class="bb-card-body d-flex flex-column">
          <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
            ${bbStatusBadge(borrowing.status)}
            <span class="badge-soft ${isReturnRequested ? "badge-approved" : "badge-pending"}">${isReturnRequested ? "Ready to confirm" : "Currently out"}</span>
          </div>
          <h3 class="h5 fw-bold text-navy mb-1">${bbEscapeHTML(item?.title || "Item removed")}</h3>
          <p class="text-muted small mb-2">Borrower: ${bbEscapeHTML(borrower?.fullName || "Student")}</p>
          <div class="meta-row"><i class="bi bi-calendar-event"></i><span>Borrowed: ${bbFormatDate(borrowing.borrowDate || borrowing.startDate)}</span></div>
          <div class="meta-row"><i class="bi bi-calendar-check"></i><span>Due: ${bbFormatDate(borrowing.dueDate)}</span></div>
          ${borrowing.borrowerReturnNote ? `<div class="small text-muted mt-2">Borrower note: ${bbEscapeHTML(borrowing.borrowerReturnNote)}</div>` : ""}
          <button class="btn btn-bb-success w-100 mt-3" type="button" data-confirm-return="${borrowing.id}">
            <i class="bi bi-check2-all me-2"></i>Confirm Return
          </button>
        </div>
      </article>
    </div>
  `;
}

function bbReturnedCardHTML(borrowing, user) {
  const item = borrowing.item;
  const otherParty = borrowing.borrowerId === user.id ? borrowing.owner : borrowing.borrower;
  const partyLabel = borrowing.borrowerId === user.id ? "Owner" : "Borrower";

  return `
    <div class="col-12 col-md-6 col-xl-4">
      <article class="bb-card h-100">
        <div class="bb-card-body">
          <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
            ${bbStatusBadge("returned")}
            <span class="badge-soft badge-returned">${borrowing.borrowerId === user.id ? "Borrowed" : "Lent"}</span>
          </div>
          <h3 class="h5 fw-bold text-navy mb-1">${bbEscapeHTML(item?.title || "Item removed")}</h3>
          <p class="text-muted small mb-2">${partyLabel}: ${bbEscapeHTML(otherParty?.fullName || "Student")}</p>
          <div class="meta-row"><i class="bi bi-calendar-event"></i><span>Borrowed: ${bbFormatDate(borrowing.borrowDate || borrowing.startDate)}</span></div>
          <div class="meta-row"><i class="bi bi-calendar-check"></i><span>Due: ${bbFormatDate(borrowing.dueDate)}</span></div>
          <div class="meta-row"><i class="bi bi-check2-all"></i><span>Returned: ${bbFormatDate(borrowing.actualReturnDate)}</span></div>
          ${borrowing.returnConditionNote ? `<div class="text-muted small mt-2">Condition: ${bbEscapeHTML(borrowing.returnConditionNote)}</div>` : ""}
          ${borrowing.borrowerId === user.id && !borrowing.hasBorrowerReviewed ? `
            <a href="reviews.html?borrowing=${encodeURIComponent(borrowing.id)}" class="btn btn-sm btn-bb-primary w-100 mt-3">
              <i class="bi bi-star me-1"></i>Rate & Review
            </a>
          ` : borrowing.borrowerId === user.id && borrowing.hasBorrowerReviewed ? `
            <div class="mt-3"><span class="badge-soft badge-returned"><i class="bi bi-check2-all"></i>Reviewed</span></div>
          ` : ""}
        </div>
      </article>
    </div>
  `;
}

BB_PAGE_RENDERERS.returns = bbRenderReturnsPage;
