/* ==========================================================================
   BorrowBox – Admin Panel
   Platform overview, user activation/deactivation, item moderation & cron job.
   ========================================================================== */

window.BB_PAGE_RENDERERS = window.BB_PAGE_RENDERERS || {};

const BB_ADMIN_STATE = {
  userQuery: "",
  itemQuery: ""
};

function bbRenderAdminLoginView(container) {
  container.innerHTML = `
    <div class="min-vh-100 w-100 d-flex align-items-center justify-content-center p-3" style="background: linear-gradient(135deg, #0F233F 0%, #1E3A5F 100%);">
      <div class="panel p-4 p-md-5 shadow-lg w-100" style="max-width:460px;background:#fff;border-radius:18px;">
        <div class="text-center mb-4">
          <div class="d-inline-flex align-items-center justify-content-center rounded-3 bg-primary text-white mb-3" style="width:52px;height:52px;font-size:1.4rem;">
            <i class="bi bi-shield-lock"></i>
          </div>
          <h1 class="h3 fw-bold text-navy mb-1">BorrowBox Admin</h1>
          <p class="text-muted small mb-0">Sign in with your administrator credentials to manage the platform.</p>
        </div>

        <div class="alert alert-danger py-2 small" id="adminLoginAlert" style="display:none;"></div>

        <form id="adminLoginForm" novalidate>
          <div class="mb-3">
            <label class="form-label" for="adminLoginEmail">Admin Email</label>
            <input type="email" class="form-control" id="adminLoginEmail" placeholder="admin@borrowbox.edu" autocomplete="email" required>
            <div class="invalid-feedback" id="adminLoginEmailError"></div>
          </div>

          <div class="mb-4">
            <label class="form-label" for="adminLoginPassword">Password</label>
            <div class="input-group">
              <input type="password" class="form-control" id="adminLoginPassword" placeholder="Enter admin password" autocomplete="current-password" required>
              <button class="btn btn-outline-secondary" type="button" id="adminPasswordToggle" aria-label="Show password">
                <i class="bi bi-eye"></i>
              </button>
              <div class="invalid-feedback" id="adminLoginPasswordError"></div>
            </div>
          </div>

          <button type="submit" class="btn btn-bb-primary w-100 btn-lg mb-3" id="adminLoginSubmitBtn">
            <i class="bi bi-box-arrow-in-right me-2"></i>Login to Admin Panel
          </button>
        </form>

        <div class="border-top pt-3 d-flex justify-content-between align-items-center small">
          <span class="text-muted">Seeded admin: <code>admin@borrowbox.edu</code></span>
          <a href="index.html" class="fw-semibold text-decoration-none">Back to site</a>
        </div>
      </div>
    </div>
  `;

  const form = document.getElementById("adminLoginForm");
  const emailInput = document.getElementById("adminLoginEmail");
  const passwordInput = document.getElementById("adminLoginPassword");
  const emailError = document.getElementById("adminLoginEmailError");
  const passwordError = document.getElementById("adminLoginPasswordError");
  const alertBox = document.getElementById("adminLoginAlert");
  const submitBtn = document.getElementById("adminLoginSubmitBtn");

  document.getElementById("adminPasswordToggle")?.addEventListener("click", (e) => {
    const isPwd = passwordInput.type === "password";
    passwordInput.type = isPwd ? "text" : "password";
    e.currentTarget.querySelector("i")?.classList.toggle("bi-eye", !isPwd);
    e.currentTarget.querySelector("i")?.classList.toggle("bi-eye-slash", isPwd);
  });

  const showAlert = (msg) => {
    alertBox.textContent = msg;
    alertBox.style.display = "block";
  };

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    alertBox.style.display = "none";
    bbClearFormErrors(form);

    const email = emailInput.value.trim();
    const password = passwordInput.value;
    let valid = true;

    if (!email) {
      bbSetFieldError(emailInput, emailError, "Admin email is required.");
      valid = false;
    }
    if (!password) {
      bbSetFieldError(passwordInput, passwordError, "Password is required.");
      valid = false;
    }
    if (!valid) return;

    const originalHTML = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>Signing in…`;

    try {
      const data = await window.bbApi.post("/auth/login", { email, password, rememberMe: true });
      const loggedInUser = bbSetCurrentUser(data.user);

      if (!loggedInUser || loggedInUser.role !== "ADMIN") {
        await bbLogout();
        showAlert("Access denied. Please sign in with an administrator account.");
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalHTML;
        return;
      }

      const app = document.getElementById("bbApp");
      app.innerHTML = bbDashboardShellHTML("admin", loggedInUser);
      bbBindDashboardShell("admin");
      const content = document.getElementById("bbPageContent");
      bbShowToast("Signed in to Admin Panel.", "success");
      await bbRenderAdminPage(content, loggedInUser);
    } catch (error) {
      if (error.fieldMap?.email) bbSetFieldError(emailInput, emailError, error.fieldMap.email);
      if (error.fieldMap?.password) bbSetFieldError(passwordInput, passwordError, error.fieldMap.password);
      showAlert(error.message || "Invalid admin email or password.");
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalHTML;
    }
  });
}

async function bbRenderAdminPage(container, user) {
  if (!user) {
    bbRenderAdminLoginView(container);
    return;
  }

  if (user.role !== "ADMIN") {
    container.innerHTML = `
      <div class="min-vh-100 w-100 d-flex align-items-center justify-content-center p-3">
        <div class="panel p-5 text-center" style="max-width:480px;">
          <i class="bi bi-shield-lock display-4 text-danger mb-3"></i>
          <h2 class="text-navy">Admin Access Required</h2>
          <p class="text-muted">You are currently signed in as a student (<strong>${bbEscapeHTML(user.email)}</strong>). Sign in with an admin account to continue.</p>
          <div class="d-flex justify-content-center gap-2 mt-3">
            <button type="button" class="btn btn-bb-primary" id="switchAdminAccountBtn">Sign in as Admin</button>
            <a href="dashboard.html" class="btn btn-bb-dark">Back to Dashboard</a>
          </div>
        </div>
      </div>
    `;
    document.getElementById("switchAdminAccountBtn")?.addEventListener("click", async () => {
      await bbLogout();
      bbRenderAdminLoginView(container);
    });
    return;
  }

  container.innerHTML = `
    <div class="page-heading mb-4">
      <h1>Admin Panel</h1>
      <p>Manage student accounts, moderate listed items and monitor platform metrics.</p>
    </div>
    <div class="panel p-5 text-center text-muted">
      <div class="spinner-border text-primary mb-2" role="status"><span class="visually-hidden">Loading…</span></div>
      <div class="small">Loading admin console…</div>
    </div>
  `;

  let stats, usersRes, itemsRes;
  try {
    [stats, usersRes, itemsRes] = await Promise.all([
      window.bbApi.get("/admin/stats", { redirectOnUnauthorized: true }),
      window.bbApi.get(`/admin/users?limit=50&q=${encodeURIComponent(BB_ADMIN_STATE.userQuery)}`, {
        redirectOnUnauthorized: true
      }),
      window.bbApi.get(`/admin/items?limit=50&q=${encodeURIComponent(BB_ADMIN_STATE.itemQuery)}`, {
        redirectOnUnauthorized: true
      })
    ]);
  } catch (error) {
    container.innerHTML = `
      <div class="panel p-5 text-center">
        <i class="bi bi-exclamation-triangle display-4 text-danger mb-3"></i>
        <h2 class="text-navy">Unable to load admin console</h2>
        <p class="text-muted">${bbEscapeHTML(error.message || "Please try again.")}</p>
      </div>
    `;
    bbShowToast(error.message || "Admin load failed.", "error");
    return;
  }

  const users = usersRes.users || [];
  const items = itemsRes.items || [];
  const byStatus = stats.borrowingsByStatus || {};

  container.innerHTML = `
    <div class="page-heading d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3 mb-4">
      <div>
        <h1>Admin Panel</h1>
        <p>Manage student accounts, moderate listed items and monitor platform metrics.</p>
      </div>
      <button type="button" class="btn btn-bb-dark" id="runOverdueJobBtn">
        <i class="bi bi-clock-history me-2"></i>Run Overdue Check
      </button>
    </div>

    <div class="row g-3 mb-4">
      ${[
        ["Total Users", `${stats.activeUsers ?? 0} / ${stats.totalUsers ?? 0}`, "bi-people", "blue"],
        ["Listed Items", stats.totalItems ?? 0, "bi-box-seam", "green"],
        ["Completed Returns", byStatus.returned ?? 0, "bi-check2-all", "purple"],
        ["Overdue Borrowings", stats.overdueCount ?? 0, "bi-exclamation-triangle", "orange"]
      ].map(([label, value, icon, color]) => `
        <div class="col-12 col-sm-6 col-xl-3">
          <div class="summary-card">
            <div class="summary-icon ${color}"><i class="bi ${icon}"></i></div>
            <div>
              <div class="summary-value">${value}</div>
              <div class="summary-label">${label}</div>
            </div>
          </div>
        </div>
      `).join("")}
    </div>

    <div class="panel mb-4">
      <div class="panel-header d-flex flex-wrap justify-content-between align-items-center gap-2">
        <h2 class="panel-title mb-0">Users (${usersRes.pagination?.total ?? users.length})</h2>
        <div class="d-flex gap-2">
          <input type="search" class="form-control form-control-sm" id="adminUserSearch" placeholder="Search name, email, college..." value="${bbEscapeHTML(BB_ADMIN_STATE.userQuery)}" style="min-width:220px;">
          <button type="button" class="btn btn-sm btn-bb-primary" id="adminUserSearchBtn">Search</button>
        </div>
      </div>
      <div class="panel-body p-0">
        <div class="table-responsive">
          <table class="table table-hover align-middle mb-0">
            <thead>
              <tr>
                <th>User</th><th>Role</th><th>College</th><th>Items</th><th>Status</th><th></th>
              </tr>
            </thead>
            <tbody>
              ${users.length ? users.map((u) => `
                <tr>
                  <td>
                    <div class="fw-bold text-navy">${bbEscapeHTML(u.fullName)}</div>
                    <div class="text-muted small">${bbEscapeHTML(u.email)} • ${bbEscapeHTML(u.studentId)}</div>
                  </td>
                  <td><span class="badge-soft ${u.role === "ADMIN" ? "badge-approved" : "badge-returned"}">${bbEscapeHTML(u.role)}</span></td>
                  <td class="small">${bbEscapeHTML(u.college)}</td>
                  <td>${u.itemsCount ?? 0}</td>
                  <td>${u.isActive ? `<span class="badge-soft badge-available">Active</span>` : `<span class="badge-soft badge-rejected">Deactivated</span>`}</td>
                  <td class="text-end">
                    ${u.id !== user.id ? `
                      <button type="button" class="btn btn-sm ${u.isActive ? "btn-bb-danger" : "btn-bb-success"}" data-toggle-user="${u.id}" data-next-active="${!u.isActive}">
                        ${u.isActive ? "Deactivate" : "Activate"}
                      </button>
                    ` : `<span class="text-muted small">Current Admin</span>`}
                  </td>
                </tr>
              `).join("") : `<tr><td colspan="6" class="text-center text-muted p-4">No matching users found.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-header d-flex flex-wrap justify-content-between align-items-center gap-2">
        <h2 class="panel-title mb-0">Items Moderation (${itemsRes.pagination?.total ?? items.length})</h2>
        <div class="d-flex gap-2">
          <input type="search" class="form-control form-control-sm" id="adminItemSearch" placeholder="Search item, owner, college..." value="${bbEscapeHTML(BB_ADMIN_STATE.itemQuery)}" style="min-width:220px;">
          <button type="button" class="btn btn-sm btn-bb-primary" id="adminItemSearchBtn">Search</button>
        </div>
      </div>
      <div class="panel-body p-0">
        <div class="table-responsive">
          <table class="table table-hover align-middle mb-0">
            <thead>
              <tr>
                <th>Item</th><th>Owner</th><th>College</th><th>Status</th><th>Requests</th><th></th>
              </tr>
            </thead>
            <tbody>
              ${items.length ? items.map((item) => `
                <tr>
                  <td>
                    <div class="d-flex align-items-center gap-2">
                      <img class="mini-thumb" style="width:40px;height:40px;" src="${bbEscapeHTML(item.primaryImage)}" alt="${bbEscapeHTML(item.title)}" onerror="bbImageFallback(this)">
                      <div>
                        <div class="fw-bold text-navy">${bbEscapeHTML(item.title)}</div>
                        <div class="text-muted small">${bbEscapeHTML(item.category)}</div>
                      </div>
                    </div>
                  </td>
                  <td class="small">${bbEscapeHTML(item.owner?.fullName || "Student")}</td>
                  <td class="small">${bbEscapeHTML(item.college)}</td>
                  <td>${bbStatusBadge(item.availabilityStatus)}</td>
                  <td>${item.requestCount ?? 0}</td>
                  <td class="text-end text-nowrap">
                    <a class="btn btn-sm btn-bb-dark me-1" href="item-details.html?id=${encodeURIComponent(item.id)}">View</a>
                    <button type="button" class="btn btn-sm btn-bb-danger" data-admin-remove-item="${item.id}" data-item-title="${bbEscapeHTML(item.title)}">Remove</button>
                  </td>
                </tr>
              `).join("") : `<tr><td colspan="6" class="text-center text-muted p-4">No matching items found.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="modal fade" id="adminRemoveItemModal" tabindex="-1" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title text-navy">Remove Item Listing</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body">
            <p class="mb-2">Remove <strong id="adminRemoveItemName"></strong> from BorrowBox?</p>
            <label class="form-label small" for="adminRemoveReason">Moderation Reason</label>
            <textarea class="form-control" id="adminRemoveReason" rows="2" placeholder="Inappropriate or duplicate listing..."></textarea>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-bb-dark" data-bs-dismiss="modal">Cancel</button>
            <button type="button" class="btn btn-bb-danger" id="adminConfirmRemoveBtn">Remove Item</button>
          </div>
        </div>
      </div>
    </div>
  `;

  document.getElementById("runOverdueJobBtn")?.addEventListener("click", async () => {
    const btn = document.getElementById("runOverdueJobBtn");
    btn.disabled = true;
    try {
      const result = await window.bbApi.post("/admin/jobs/overdue", {}, { redirectOnUnauthorized: true });
      bbShowToast(
        `Check complete: ${result.markedOverdueCount || 0} overdue, ${result.dueSoonNotifiedCount || 0} due-soon reminders.`,
        "success"
      );
      await bbRenderAdminPage(container, user);
    } catch (error) {
      btn.disabled = false;
      bbShowToast(error.message || "Could not run overdue check.", "error");
    }
  });

  const reloadUserSearch = () => {
    BB_ADMIN_STATE.userQuery = document.getElementById("adminUserSearch")?.value.trim() || "";
    bbRenderAdminPage(container, user);
  };
  document.getElementById("adminUserSearchBtn")?.addEventListener("click", reloadUserSearch);
  document.getElementById("adminUserSearch")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") reloadUserSearch();
  });

  const reloadItemSearch = () => {
    BB_ADMIN_STATE.itemQuery = document.getElementById("adminItemSearch")?.value.trim() || "";
    bbRenderAdminPage(container, user);
  };
  document.getElementById("adminItemSearchBtn")?.addEventListener("click", reloadItemSearch);
  document.getElementById("adminItemSearch")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") reloadItemSearch();
  });

  container.querySelectorAll("[data-toggle-user]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.toggleUser;
      const isActive = btn.dataset.nextActive === "true";
      btn.disabled = true;
      try {
        await window.bbApi.patch(`/admin/users/${encodeURIComponent(id)}/status`, { isActive }, {
          redirectOnUnauthorized: true
        });
        bbShowToast(`User ${isActive ? "activated" : "deactivated"}.`, "success");
        await bbRenderAdminPage(container, user);
      } catch (error) {
        btn.disabled = false;
        bbShowToast(error.message || "Could not update user.", "error");
      }
    });
  });

  let pendingRemoveId = null;
  container.querySelectorAll("[data-admin-remove-item]").forEach((btn) => {
    btn.addEventListener("click", () => {
      pendingRemoveId = btn.dataset.adminRemoveItem;
      document.getElementById("adminRemoveItemName").textContent = btn.dataset.itemTitle || "this item";
      const reasonEl = document.getElementById("adminRemoveReason");
      if (reasonEl) reasonEl.value = "";
      bootstrap.Modal.getOrCreateInstance(document.getElementById("adminRemoveItemModal")).show();
    });
  });

  document.getElementById("adminConfirmRemoveBtn")?.addEventListener("click", async () => {
    if (!pendingRemoveId) return;
    const btn = document.getElementById("adminConfirmRemoveBtn");
    const reason = document.getElementById("adminRemoveReason")?.value.trim() || undefined;
    btn.disabled = true;
    try {
      await window.bbApi.del(
        `/admin/items/${encodeURIComponent(pendingRemoveId)}`,
        { reason },
        { redirectOnUnauthorized: true }
      );
      bootstrap.Modal.getInstance(document.getElementById("adminRemoveItemModal"))?.hide();
      bbShowToast("Item removed.", "success");
      await bbRenderAdminPage(container, user);
    } catch (error) {
      btn.disabled = false;
      bbShowToast(error.message || "Could not remove item.", "error");
    }
  });
}

BB_PAGE_RENDERERS.admin = bbRenderAdminPage;

