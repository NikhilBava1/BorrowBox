/* ==========================================================================
   BorrowBox – Shared Frontend Utilities
   Navigation state, reusable rendering helpers, toasts and auth controls.
   ========================================================================== */

window.BB_PAGE_RENDERERS = window.BB_PAGE_RENDERERS || {};

const BB_CATEGORY_ICONS = {
  "Books & Notes": "bi-book",
  "Electronics": "bi-laptop",
  "Sports Equipment": "bi-trophy",
  "Academic Tools": "bi-pencil-ruler",
  "Project Materials": "bi-box-seam",
  "Other Essentials": "bi-bag-heart"
};

const BB_CATEGORY_DESCRIPTIONS = {
  "Books & Notes": "Borrow textbooks, reference books and handwritten notes.",
  "Electronics": "Share laptops, cameras, headphones and useful devices.",
  "Sports Equipment": "Find rackets, bats and gear for college activities.",
  "Academic Tools": "Calculators, lab coats and instruments for studies.",
  "Project Materials": "Kits, modules and resources for mini projects.",
  "Other Essentials": "Everyday useful items shared by your campus community."
};

/* Platform stats are fetched dynamically from /api/v1/stats/public */

/* --------------------------------------------------------------------------
   Safe HTML helpers
   -------------------------------------------------------------------------- */

function bbEscapeHTML(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function bbGetUrlParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

function bbImageFallback(imageElement) {
  imageElement.onerror = null;
  imageElement.src = "assets/images/item-placeholder.svg";
}

/* --------------------------------------------------------------------------
   Reusable UI helpers
   -------------------------------------------------------------------------- */

function bbShowToast(message, type = "success") {
  const existing = document.querySelector(".bb-toast-container");
  let container = existing;

  if (!container) {
    container = document.createElement("div");
    container.className = "bb-toast-container position-fixed bottom-0 end-0 p-3";
    container.style.zIndex = "2000";
    document.body.appendChild(container);
  }

  const toast = document.createElement("div");
  toast.className = `alert alert-${type === "error" ? "danger" : type} shadow-sm bb-toast`;
  toast.setAttribute("role", "alert");
  toast.innerHTML = `<i class="bi ${type === "error" ? "bi-exclamation-triangle" : "bi-check-circle"} me-2"></i>${bbEscapeHTML(message)}`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add("fade");
    setTimeout(() => toast.remove(), 350);
  }, 3200);
}

function bbSetFieldError(input, errorElement, message = "") {
  if (!input || !errorElement) return;

  if (message) {
    input.classList.add("is-invalid");
    errorElement.textContent = message;
    errorElement.style.display = "block";
  } else {
    input.classList.remove("is-invalid");
    errorElement.textContent = "";
    errorElement.style.display = "none";
  }
}

function bbClearFormErrors(form) {
  form.querySelectorAll(".is-invalid").forEach((field) => field.classList.remove("is-invalid"));
  form.querySelectorAll(".invalid-feedback").forEach((error) => {
    error.textContent = "";
    error.style.display = "none";
  });
}

function bbStarsHTML(rating) {
  const full = Math.round(rating || 0);
  return Array.from({ length: 5 }, (_, index) => `<i class="bi bi-star${index < full ? "-fill" : ""}"></i>`).join("");
}

/* --------------------------------------------------------------------------
   Landing page renderers
   -------------------------------------------------------------------------- */

function bbCategoryCardHTML(category) {
  const icon = BB_CATEGORY_ICONS[category] || "bi-grid";
  const description = BB_CATEGORY_DESCRIPTIONS[category] || "Find useful items shared by students.";
  const target = `browse.html?category=${encodeURIComponent(category)}`;

  return `
    <div class="col-12 col-sm-6 col-lg-4">
      <a href="${target}" class="bb-card category-card h-100 d-block">
        <div>
          <div class="category-icon"><i class="bi ${icon}"></i></div>
          <div class="category-title">${bbEscapeHTML(category)}</div>
          <div class="category-text">${bbEscapeHTML(description)}</div>
        </div>
        <div class="fw-bold mt-3">
          Explore <i class="bi bi-arrow-right ms-1"></i>
        </div>
      </a>
    </div>
  `;
}

function bbItemCardHTML(item) {
  const itemId = item.id || item.item_id;
  const title = item.title || item.item_name || "Untitled Item";
  const image = item.primaryImage || item.image || "assets/images/item-placeholder.svg";
  const availability = item.availabilityStatus || item.availability_status || "available";
  const preferredDuration = item.preferredDuration || item.preferred_duration || "";
  const ownerId = item.ownerId || item.owner_id || item.owner?.id;
  const ownerName = item.owner?.fullName || "BorrowBox Student";
  const isAvailable = availability === BB_ITEM_STATUS.AVAILABLE;
  const currentUser = bbGetCurrentUser();
  const isOwnItem = currentUser && currentUser.id === ownerId;
  const detailsUrl = `item-details.html?id=${encodeURIComponent(itemId)}`;

  return `
    <div class="col-12 col-sm-6 col-lg-4">
      <article class="bb-card h-100">
        <a href="${detailsUrl}" class="item-card-img d-block" aria-label="View ${bbEscapeHTML(title)}">
          <img src="${bbEscapeHTML(image)}" alt="${bbEscapeHTML(title)}" loading="lazy" onerror="bbImageFallback(this)">
        </a>
        <div class="bb-card-body d-flex flex-column">
          <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
            <span class="badge-soft badge-approved">${bbEscapeHTML(item.category)}</span>
            <span class="badge-soft ${isAvailable ? "badge-available" : "badge-unavailable"}">
              <i class="bi ${isAvailable ? "bi-check-circle" : "bi-x-circle"}"></i>
              ${isAvailable ? "Available" : availability === "borrowed" ? "Borrowed" : "Unavailable"}
            </span>
          </div>
          <h3 class="h5 fw-bold text-navy mb-1">${bbEscapeHTML(title)}</h3>
          <p class="text-muted small mb-2">${bbEscapeHTML(item.description || "").slice(0, 110)}${(item.description || "").length > 110 ? "…" : ""}</p>
          <div class="meta-row">
            <i class="bi bi-person-badge"></i>
            <span>${bbEscapeHTML(ownerName)}</span>
          </div>
          <div class="meta-row">
            <i class="bi bi-tag"></i>
            <span>Condition: ${bbEscapeHTML(item.condition)}</span>
          </div>
          ${preferredDuration ? `
            <div class="meta-row">
              <i class="bi bi-clock"></i>
              <span>Max/Preferred: ${bbEscapeHTML(preferredDuration)}</span>
            </div>
          ` : ""}
          <div class="d-flex gap-2 mt-3 pt-2">
            <a href="${detailsUrl}" class="btn btn-sm btn-bb-dark flex-fill">View Details</a>
            ${isAvailable && !isOwnItem ? `
              <a href="${detailsUrl}#request" class="btn btn-sm btn-bb-primary flex-fill">Borrow</a>
            ` : ""}
          </div>
        </div>
      </article>
    </div>
  `;
}

function bbRenderCategories() {
  const container = document.getElementById("categoryGrid");
  if (!container) return;
  container.innerHTML = BB_CATEGORIES.map(bbCategoryCardHTML).join("");
}

async function bbRenderFeaturedItems() {
  const container = document.getElementById("featuredItems");
  if (!container) return;

  container.innerHTML = `
    <div class="col-12 text-center py-4 text-muted">
      <div class="spinner-border text-primary mb-2" role="status"><span class="visually-hidden">Loading…</span></div>
      <div class="small">Loading featured items…</div>
    </div>
  `;

  try {
    const data = await window.bbApi.get("/items/featured?limit=6");
    const items = data.items || [];
    if (!items.length) {
      container.innerHTML = `
        <div class="col-12 text-center py-4 text-muted">
          No items are available yet. Be the first to share an item!
        </div>
      `;
      return;
    }
    container.innerHTML = items.map((item) => bbItemCardHTML(item)).join("");
  } catch (error) {
    container.innerHTML = `
      <div class="col-12 text-center py-4 text-muted">
        Unable to load featured items right now.
      </div>
    `;
    bbShowToast(error.message || "Failed to load featured items.", "error");
  }
}

async function bbRenderStats() {
  const hasStats =
    document.getElementById("statItemsShared") ||
    document.getElementById("statActiveStudents") ||
    document.getElementById("statBorrowings") ||
    document.getElementById("statReturned");
  if (!hasStats) return;

  try {
    const data = await window.bbApi.get("/stats/public");
    const map = {
      statItemsShared: Number(data.itemsShared ?? 0).toLocaleString("en-IN"),
      statActiveStudents: Number(data.activeStudents ?? 0).toLocaleString("en-IN"),
      statBorrowings: Number(data.successfulBorrowings ?? 0).toLocaleString("en-IN"),
      statReturned: `${data.returnRatePercent ?? 100}%`
    };

    Object.entries(map).forEach(([id, value]) => {
      const element = document.getElementById(id);
      if (element) element.textContent = value;
    });
  } catch (_error) {
    // Keep existing DOM fallback values if stats API is unavailable
  }
}

/* --------------------------------------------------------------------------
   Navigation and auth state
   -------------------------------------------------------------------------- */

async function bbUpdateAuthNav() {
  const nav = document.querySelector("[data-auth-nav]");
  if (!nav) return;

  const user = await bbFetchCurrentUser();
  if (!user) {
    nav.innerHTML = `
      <a class="btn btn-bb-dark btn-sm" href="login.html">Login</a>
      <a class="btn btn-bb-primary btn-sm" href="register.html">Sign Up</a>
    `;
    return;
  }

  nav.innerHTML = `
    <a class="btn btn-bb-light btn-sm" href="dashboard.html">
      <i class="bi bi-speedometer2 me-1"></i> Dashboard
    </a>
    <button class="btn btn-outline-secondary btn-sm" type="button" data-logout-btn>
      <i class="bi bi-box-arrow-right me-1"></i> Logout
    </button>
  `;

  nav.querySelector("[data-logout-btn]")?.addEventListener("click", async () => {
    await bbLogout();
    bbShowToast("You have been logged out.", "info");
    window.location.href = "index.html";
  });
}

function bbInitNavbar() {
  const navbar = document.querySelector(".bb-navbar");
  if (!navbar) return;

  const onScroll = () => {
    navbar.classList.toggle("scrolled", window.scrollY > 20);
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

/* --------------------------------------------------------------------------
   Global initialization
   -------------------------------------------------------------------------- */

async function bbInitPage() {
  bbInitNavbar();
  await bbUpdateAuthNav();
  bbRenderCategories();
  bbRenderFeaturedItems();
  bbRenderStats();

  const yearElement = document.getElementById("currentYear");
  if (yearElement) yearElement.textContent = new Date().getFullYear();

  document.querySelectorAll("[data-demo-only-link]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      bbShowToast("This policy document will be published prior to institutional launch.", "info");
    });
  });
}

document.addEventListener("DOMContentLoaded", bbInitPage);
