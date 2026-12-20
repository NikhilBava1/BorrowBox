/* ==========================================================================
   BorrowBox – Dashboard Shell and Live Overview
   Builds the sidebar/topbar, notifications dropdown, and API-backed overview.
   ========================================================================== */

window.BB_PAGE_RENDERERS = window.BB_PAGE_RENDERERS || {};

const BB_PAGE_META = {
  dashboard: { title: "Overview", subtitle: "Welcome back to your BorrowBox dashboard." },
  browse: { title: "Browse Items", subtitle: "Search and filter items shared by students." },
  "item-details": { title: "Item Details", subtitle: "Review item information and send a borrow request." },
  "add-item": { title: "Add Item", subtitle: "List an item for students in your college to borrow." },
  "my-items": { title: "My Listed Items", subtitle: "Manage the items you are lending to others." },
  requests: { title: "Borrow Requests", subtitle: "Approve or reject incoming borrowing requests." },
  "my-borrowings": { title: "My Borrowings", subtitle: "Track items you have requested or borrowed." },
  returns: { title: "Return Management", subtitle: "Manage due dates and confirm item returns." },
  history: { title: "History", subtitle: "View completed borrowing and lending transactions." },
  reviews: { title: "Reviews & Ratings", subtitle: "Share feedback after completed transactions." },
  impact: { title: "Sustainability Impact", subtitle: "See how sharing reduces waste on campus." },
  profile: { title: "Profile", subtitle: "Manage your student profile and account settings." },
  admin: { title: "Admin Panel", subtitle: "Moderate users, items, and platform metrics." }
};

const BB_SIDEBAR_LINKS = [
  ["dashboard", "Overview", "bi-speedometer2", "dashboard.html"],
  ["browse", "Browse Items", "bi-grid", "browse.html"],
  ["add-item", "Add Item", "bi-plus-circle", "add-item.html"],
  ["my-items", "My Listed Items", "bi-box-seam", "my-items.html"],
  ["requests", "Borrow Requests", "bi-inbox", "requests.html"],
  ["my-borrowings", "My Borrowings", "bi-bag-check", "my-borrowings.html"],
  ["returns", "Return Management", "bi-arrow-counterclockwise", "returns.html"],
  ["history", "History", "bi-clock-history", "history.html"],
  ["reviews", "Reviews", "bi-star", "reviews.html"],
  ["impact", "Sustainability Impact", "bi-recycle", "impact.html"],
  ["profile", "Profile", "bi-person-circle", "profile.html"]
];

/* --------------------------------------------------------------------------
   Shared status helpers
   -------------------------------------------------------------------------- */

function bbStatusBadge(status) {
  const map = {
    available: ["badge-available", "Available", "bi-check-circle"],
    unavailable: ["badge-unavailable", "Unavailable", "bi-x-circle"],
    borrowed: ["badge-unavailable", "Borrowed", "bi-bag-check"],
    pending: ["badge-pending", "Pending", "bi-hourglass-split"],
    approved: ["badge-approved", "Approved", "bi-check2-circle"],
    rejected: ["badge-rejected", "Rejected", "bi-x-octagon"],
    cancelled: ["badge-rejected", "Cancelled", "bi-slash-circle"],
    active: ["badge-approved", "Active", "bi-play-circle"],
    return_requested: ["badge-pending", "Return Requested", "bi-arrow-repeat"],
    returned: ["badge-returned", "Returned", "bi-check2-all"],
    overdue: ["badge-rejected", "Overdue", "bi-exclamation-triangle"]
  };
  const [className, label, icon] = map[status] || ["badge-pending", status || "Unknown", "bi-info-circle"];
  return `<span class="badge-soft ${className}"><i class="bi ${icon}"></i>${bbEscapeHTML(label)}</span>`;
}

/* --------------------------------------------------------------------------
   Dashboard shell & notifications dropdown
   -------------------------------------------------------------------------- */

function bbDashboardShellHTML(activePage, user) {
  const fullName = user.fullName || user.full_name || "Student";
  const avatarUrl = user.avatarUrl || user.avatar || null;
  const avatarColor = user.avatarColor || user.avatar_color || "#3B82F6";

  const links = [...BB_SIDEBAR_LINKS];
  if (user.role === "ADMIN") {
    links.push(["admin", "Admin Panel", "bi-shield-lock", "admin.html"]);
  }

  const sidebarLinks = links.map(([key, label, icon, href]) => `
    <a class="dashboard-link ${activePage === key ? "active" : ""}" href="${href}">
      <i class="bi ${icon}"></i><span>${label}</span>
    </a>
  `).join("");

  return `
    <aside class="dashboard-sidebar" id="bbSidebar">
      <a class="dashboard-brand" href="dashboard.html">
        <span class="brand-icon"><i class="bi bi-box-seam"></i></span>
        <span>Borrow<span class="text-primary-bb">Box</span></span>
      </a>
      <div class="dashboard-nav-title">Menu</div>
      <nav aria-label="Dashboard navigation">${sidebarLinks}</nav>
      <div class="dashboard-nav-title">Account</div>
      <button class="dashboard-link w-100 border-0 bg-transparent text-start" type="button" data-shell-logout>
        <i class="bi bi-box-arrow-right"></i><span>Logout</span>
      </button>
    </aside>

    <div class="dashboard-main">
      <header class="dashboard-topbar">
        <button class="icon-btn d-lg-none" type="button" id="bbSidebarToggle" aria-label="Open navigation">
          <i class="bi bi-list"></i>
        </button>
        <div class="dashboard-search position-relative">
          <i class="bi bi-search search-icon"></i>
          <input class="form-control" id="bbGlobalSearch" type="search" placeholder="Search items, owners, categories..." aria-label="Search items">
        </div>
        <div class="topbar-actions">
          <div class="dropdown">
            <button class="icon-btn" type="button" id="bbNotificationBtn" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Notifications">
              <i class="bi bi-bell"></i>
              <span class="notification-dot d-none" id="bbNotificationDot"></span>
            </button>
            <div class="dropdown-menu dropdown-menu-end shadow border-0 p-0" style="width:340px;max-width:90vw;" aria-labelledby="bbNotificationBtn" id="bbNotificationMenu">
              <div class="d-flex justify-content-between align-items-center px-3 py-2 border-bottom">
                <strong class="small text-navy">Notifications</strong>
                <button type="button" class="btn btn-link btn-sm p-0 text-decoration-none" id="bbMarkAllReadBtn">Mark all read</button>
              </div>
              <div id="bbNotificationList" style="max-height:320px;overflow-y:auto;">
                <div class="p-3 text-center text-muted small">Loading notifications…</div>
              </div>
            </div>
          </div>

          <a href="profile.html" class="d-flex align-items-center gap-2 text-decoration-none">
            ${avatarUrl ? `
              <img src="${bbEscapeHTML(avatarUrl)}" alt="${bbEscapeHTML(fullName)}" class="rounded-circle" style="width:40px;height:40px;object-fit:cover;">
            ` : `
              <span class="avatar" style="background:${avatarColor};">${bbGetInitials(fullName)}</span>
            `}
            <div class="d-none d-md-block">
              <div class="fw-bold text-navy small">${bbEscapeHTML(fullName)}</div>
              <div class="text-muted small">${bbEscapeHTML(user.department || "Student")}</div>
            </div>
          </a>
        </div>
      </header>
      <main class="dashboard-content" id="bbPageContent"></main>
    </div>
  `;
}

async function bbLoadNotifications() {
  const dot = document.getElementById("bbNotificationDot");
  const listEl = document.getElementById("bbNotificationList");
  if (!listEl) return;

  try {
    const data = await window.bbApi.get("/notifications?limit=15");
    const notifications = data.notifications || [];
    const unreadCount = Number(data.unreadCount || 0);

    if (dot) {
      dot.classList.toggle("d-none", unreadCount === 0);
    }

    if (!notifications.length) {
      listEl.innerHTML = `<div class="p-3 text-center text-muted small">No notifications yet.</div>`;
      return;
    }

    listEl.innerHTML = notifications.map((notif) => `
      <div class="px-3 py-2 border-bottom ${notif.isRead ? "bg-white" : "bg-light"}">
        <div class="d-flex justify-content-between align-items-start gap-2">
          <button type="button" class="btn btn-link p-0 text-start text-decoration-none flex-grow-1" data-notif-open="${notif.id}" data-notif-link="${bbEscapeHTML(notif.link || "")}">
            <div class="small fw-bold text-navy">${bbEscapeHTML(notif.title)}</div>
            <div class="text-muted" style="font-size:0.78rem;">${bbEscapeHTML(notif.message)}</div>
          </button>
          ${!notif.isRead ? `
            <button type="button" class="btn btn-sm btn-link p-0 text-primary" title="Mark read" data-notif-read="${notif.id}">
              <i class="bi bi-check2"></i>
            </button>
          ` : ""}
        </div>
      </div>
    `).join("");

    listEl.querySelectorAll("[data-notif-read]").forEach((btn) => {
      btn.addEventListener("click", async (event) => {
        event.stopPropagation();
        await window.bbApi.patch(`/notifications/${encodeURIComponent(btn.dataset.notifRead)}/read`, {});
        await bbLoadNotifications();
      });
    });

    listEl.querySelectorAll("[data-notif-open]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.notifOpen;
        const link = btn.dataset.notifLink;
        try {
          await window.bbApi.patch(`/notifications/${encodeURIComponent(id)}/read`, {});
        } catch (_e) {
          // Proceed to navigation even if mark-read fails
        }
        if (link) {
          window.location.href = link;
        } else {
          await bbLoadNotifications();
        }
      });
    });
  } catch (_error) {
    listEl.innerHTML = `<div class="p-3 text-center text-muted small">Unable to load notifications.</div>`;
  }
}

function bbBindDashboardShell(activePage = "dashboard") {
  const sidebar = document.getElementById("bbSidebar");
  const toggle = document.getElementById("bbSidebarToggle");

  toggle?.addEventListener("click", () => sidebar?.classList.toggle("show"));
  sidebar?.querySelectorAll(".dashboard-link").forEach((link) => {
    link.addEventListener("click", () => sidebar.classList.remove("show"));
  });

  document.querySelector("[data-shell-logout]")?.addEventListener("click", async () => {
    await bbLogout();
    bbShowToast("You have been logged out.", "info");
    window.location.href = activePage === "admin" ? "admin.html" : "index.html";
  });

  document.getElementById("bbGlobalSearch")?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      const query = event.target.value.trim();
      window.location.href = `browse.html${query ? `?q=${encodeURIComponent(query)}` : ""}`;
    }
  });

  document.getElementById("bbMarkAllReadBtn")?.addEventListener("click", async (event) => {
    event.stopPropagation();
    try {
      await window.bbApi.patch("/notifications/read-all", {});
      await bbLoadNotifications();
      bbShowToast("All notifications marked as read.", "success");
    } catch (error) {
      bbShowToast(error.message || "Could not update notifications.", "error");
    }
  });

  bbLoadNotifications();
}

async function bbInitDashboardShell() {
  const app = document.getElementById("bbApp");
  if (!app) return;

  const page = app.dataset.page || "dashboard";

  if (page === "admin") {
    const user = await bbFetchCurrentUser({ force: true });
    if (!user || user.role !== "ADMIN") {
      const renderer = window.BB_PAGE_RENDERERS.admin;
      if (renderer) renderer(app, user || null);
      return;
    }
    app.innerHTML = bbDashboardShellHTML(page, user);
    bbBindDashboardShell(page);
    const content = document.getElementById("bbPageContent");
    const renderer = window.BB_PAGE_RENDERERS.admin;
    if (renderer && content) renderer(content, user);
    return;
  }

  const user = await bbRequireAuth("login.html");
  if (!user) return;

  app.innerHTML = bbDashboardShellHTML(page, user);
  bbBindDashboardShell(page);

  const content = document.getElementById("bbPageContent");
  const renderer = window.BB_PAGE_RENDERERS[page];
  if (renderer && content) renderer(content, user);
}

/* --------------------------------------------------------------------------
   Dashboard overview page renderer
   -------------------------------------------------------------------------- */

async function bbRenderDashboardPage(container, user) {
  const firstName = (user.fullName || user.full_name || "Student").split(" ")[0];

  container.innerHTML = `
    <div class="page-heading d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3 mb-4">
      <div>
        <h1>Welcome, ${bbEscapeHTML(firstName)}</h1>
        <p>Here is what is happening across your BorrowBox activity.</p>
      </div>
      <div class="d-flex gap-2">
        <a href="add-item.html" class="btn btn-bb-primary"><i class="bi bi-plus-circle me-1"></i>Add Item</a>
        <a href="browse.html" class="btn btn-bb-dark"><i class="bi bi-search me-1"></i>Browse</a>
      </div>
    </div>
    <div class="panel p-5 text-center text-muted">
      <div class="spinner-border text-primary mb-2" role="status"><span class="visually-hidden">Loading…</span></div>
      <div class="small">Loading dashboard overview…</div>
    </div>
  `;

  let stats;
  try {
    stats = await window.bbApi.get("/stats/dashboard", { redirectOnUnauthorized: true });
  } catch (error) {
    container.innerHTML = `
      <div class="panel p-5 text-center">
        <i class="bi bi-exclamation-triangle display-4 text-danger mb-3"></i>
        <h2 class="text-navy">Unable to load dashboard</h2>
        <p class="text-muted">${bbEscapeHTML(error.message || "Please try again.")}</p>
      </div>
    `;
    bbShowToast(error.message || "Failed to load dashboard stats.", "error");
    return;
  }

  const counts = stats.counts || {};
  const recentItems = stats.recentItems || [];
  const activeBorrowings = stats.activeBorrowings || [];
  const pendingRequests = stats.pendingRequests || [];
  const dueSoon = stats.dueSoon || [];
  const categoryBreakdown = stats.categoryBreakdown || [];
  const maxCategory = Math.max(...categoryBreakdown.map((c) => c.count), 1);

  container.innerHTML = `
    <div class="page-heading d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3 mb-4">
      <div>
        <h1>Welcome, ${bbEscapeHTML(firstName)}</h1>
        <p>Here is what is happening across your BorrowBox activity.</p>
      </div>
      <div class="d-flex gap-2">
        <a href="add-item.html" class="btn btn-bb-primary"><i class="bi bi-plus-circle me-1"></i>Add Item</a>
        <a href="browse.html" class="btn btn-bb-dark"><i class="bi bi-search me-1"></i>Browse</a>
      </div>
    </div>

    ${dueSoon.length ? `
      <div class="alert alert-warning d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
        <div>
          <i class="bi bi-clock-history me-2"></i>
          <strong>Reminder:</strong> You have <strong>${dueSoon.length}</strong> borrowed item${dueSoon.length === 1 ? "" : "s"} due soon or overdue.
        </div>
        <a href="returns.html" class="btn btn-sm btn-bb-dark">Manage Returns</a>
      </div>
    ` : ""}

    <div class="row g-3 mb-4">
      ${[
        ["Total Items Listed", counts.itemsListed ?? 0, "bi-box-seam", "blue", "my-items.html"],
        ["Active Borrowings", counts.activeBorrowings ?? 0, "bi-bag-check", "green", "my-borrowings.html"],
        ["Pending Requests", counts.pendingRequests ?? 0, "bi-inbox", "orange", "requests.html"],
        ["Items Shared", counts.itemsShared ?? 0, "bi-arrow-left-right", "purple", "history.html"]
      ].map(([label, value, icon, color, href]) => `
        <div class="col-12 col-sm-6 col-xl-3">
          <a href="${href}" class="summary-card text-decoration-none">
            <div class="summary-icon ${color}"><i class="bi ${icon}"></i></div>
            <div>
              <div class="summary-value">${value}</div>
              <div class="summary-label">${label}</div>
            </div>
          </a>
        </div>
      `).join("")}
    </div>

    <div class="row g-4">
      <div class="col-xl-8">
        <div class="panel mb-4">
          <div class="panel-header">
            <h2 class="panel-title">Recently Added Items</h2>
            <a href="browse.html" class="btn btn-sm btn-bb-dark">View all</a>
          </div>
          <div class="panel-body">
            ${recentItems.length ? recentItems.map((item) => `
              <div class="mini-item">
                <img class="mini-thumb" src="${bbEscapeHTML(item.primaryImage || "assets/images/item-placeholder.svg")}" alt="${bbEscapeHTML(item.title)}" onerror="bbImageFallback(this)">
                <div class="flex-grow-1">
                  <div class="mini-title">${bbEscapeHTML(item.title)}</div>
                  <div class="mini-subtitle">${bbEscapeHTML(item.category)} • ${bbEscapeHTML(item.owner?.fullName || "Student")}</div>
                </div>
                ${bbStatusBadge(item.availabilityStatus)}
                <a class="btn btn-sm btn-bb-primary" href="item-details.html?id=${encodeURIComponent(item.id)}">View</a>
              </div>
            `).join("") : `<p class="text-muted mb-0">No items listed on campus yet.</p>`}
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">My Active Borrowings</h2>
            <a href="my-borrowings.html" class="btn btn-sm btn-bb-dark">Manage</a>
          </div>
          <div class="panel-body">
            ${activeBorrowings.length ? activeBorrowings.map((b) => `
              <div class="mini-item">
                <img class="mini-thumb" src="${bbEscapeHTML(b.item?.primaryImage || "assets/images/item-placeholder.svg")}" alt="${bbEscapeHTML(b.item?.title || "Item")}" onerror="bbImageFallback(this)">
                <div class="flex-grow-1">
                  <div class="mini-title">${bbEscapeHTML(b.item?.title || "Item")}</div>
                  <div class="mini-subtitle">Owner: ${bbEscapeHTML(b.owner?.fullName || "Student")} • Due ${bbFormatDate(b.dueDate)}</div>
                </div>
                ${bbStatusBadge(b.status)}
                <a class="btn btn-sm btn-bb-primary" href="returns.html">Return</a>
              </div>
            `).join("") : `<p class="text-muted mb-0">You have no active borrowings right now.</p>`}
          </div>
        </div>
      </div>

      <div class="col-xl-4">
        <div class="panel mb-4">
          <div class="panel-header"><h2 class="panel-title">Pending Requests</h2><a href="requests.html" class="btn btn-sm btn-bb-dark">Review</a></div>
          <div class="panel-body">
            ${pendingRequests.length ? pendingRequests.map((req) => `
              <div class="mini-item">
                <span class="avatar" style="background:${req.borrower?.avatarColor || "#3B82F6"};">${bbGetInitials(req.borrower?.fullName || "?")}</span>
                <div class="flex-grow-1">
                  <div class="mini-title">${bbEscapeHTML(req.borrower?.fullName || "Student")}</div>
                  <div class="mini-subtitle">for ${bbEscapeHTML(req.item?.title || "item")}</div>
                </div>
                <a class="btn btn-sm btn-bb-primary" href="requests.html">Review</a>
              </div>
            `).join("") : `<p class="text-muted mb-0">No pending requests.</p>`}
          </div>
        </div>

        <div class="panel mb-4">
          <div class="panel-header"><h2 class="panel-title">Quick Actions</h2></div>
          <div class="panel-body">
            <div class="row g-2">
              ${[
                ["Add Item", "bi-plus-circle", "add-item.html"],
                ["Browse", "bi-search", "browse.html"],
                ["Requests", "bi-inbox", "requests.html"],
                ["Returns", "bi-arrow-counterclockwise", "returns.html"],
                ["Impact", "bi-recycle", "impact.html"],
                ["Profile", "bi-person", "profile.html"]
              ].map(([label, icon, href]) => `
                <div class="col-6">
                  <a class="quick-action" href="${href}"><i class="bi ${icon}"></i><span>${label}</span></a>
                </div>
              `).join("")}
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Items by Category</h2></div>
          <div class="panel-body">
            ${categoryBreakdown.map(({ category, count }) => `
              <div class="mb-3">
                <div class="d-flex justify-content-between small fw-bold mb-1">
                  <span>${bbEscapeHTML(category)}</span><span>${count}</span>
                </div>
                <div class="progress" style="height:10px;">
                  <div class="progress-bar bg-primary" role="progressbar" style="width:${Math.round((count / maxCategory) * 100)}%" aria-valuenow="${count}" aria-valuemin="0" aria-valuemax="${maxCategory}"></div>
                </div>
              </div>
            `).join("")}
          </div>
        </div>
      </div>
    </div>
  `;
}

BB_PAGE_RENDERERS.dashboard = bbRenderDashboardPage;

document.addEventListener("DOMContentLoaded", bbInitDashboardShell);
