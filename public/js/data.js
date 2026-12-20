/* ==========================================================================
   BorrowBox – Shared Constants, Date Helpers & Session State
   All persistence and authentication are backed by /api/v1/*.
   ========================================================================== */

const BB_CATEGORIES = [
  "Books & Notes",
  "Electronics",
  "Sports Equipment",
  "Academic Tools",
  "Project Materials",
  "Other Essentials"
];

const BB_CONDITIONS = ["New", "Good", "Fair"];

const BB_ITEM_STATUS = {
  AVAILABLE: "available",
  UNAVAILABLE: "unavailable",
  BORROWED: "borrowed"
};

const BB_REQUEST_STATUS = {
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
  CANCELLED: "cancelled"
};

const BB_TRANSACTION_STATUS = {
  ACTIVE: "active",
  RETURNED: "returned",
  OVERDUE: "overdue"
};

let bbCachedCurrentUser = null;
let bbCurrentUserPromise = null;

/* --------------------------------------------------------------------------
   Date and formatting helpers
   -------------------------------------------------------------------------- */

function bbGenerateId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function bbTodayISO() {
  return new Date().toISOString().slice(0, 10);
}

function bbDateOffset(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function bbFormatDate(value) {
  if (!value) return "—";
  const normalized = String(value).includes("T") ? value : `${value}T00:00:00`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

function bbDaysUntil(dateValue) {
  if (!dateValue) return null;
  const today = new Date(`${bbTodayISO()}T00:00:00`);
  const isoDay = String(dateValue).slice(0, 10);
  const target = new Date(`${isoDay}T00:00:00`);
  return Math.ceil((target - today) / (1000 * 60 * 60 * 24));
}

function bbIsOverdue(dueDate, status) {
  if (!dueDate || status === BB_TRANSACTION_STATUS.RETURNED) return false;
  return bbDaysUntil(dueDate) < 0;
}

function bbGetInitials(name = "") {
  return String(name)
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

/* --------------------------------------------------------------------------
   User normalization & API-backed session helpers
   -------------------------------------------------------------------------- */

function bbNormalizeUser(user) {
  if (!user) return null;
  return {
    ...user,
    user_id: user.id || user.user_id,
    full_name: user.fullName || user.full_name,
    student_id: user.studentId || user.student_id,
    avatar_color: user.avatarColor || user.avatar_color || "#3B82F6",
    avatar: user.avatarUrl || user.avatar || null,
    created_at: user.createdAt || user.created_at
  };
}

function bbGetCurrentUser() {
  return bbCachedCurrentUser;
}

function bbSetCurrentUser(user) {
  bbCachedCurrentUser = bbNormalizeUser(user);
  return bbCachedCurrentUser;
}

async function bbFetchCurrentUser(options = {}) {
  const { force = false, redirectOnUnauthorized = false } = options;
  if (!force && bbCachedCurrentUser) {
    return bbCachedCurrentUser;
  }
  if (!force && bbCurrentUserPromise) {
    return bbCurrentUserPromise;
  }

  bbCurrentUserPromise = window.bbApi
    .get("/auth/me", { redirectOnUnauthorized })
    .then((data) => bbSetCurrentUser(data.user))
    .catch(() => {
      bbCachedCurrentUser = null;
      return null;
    })
    .finally(() => {
      bbCurrentUserPromise = null;
    });

  return bbCurrentUserPromise;
}

async function bbLogout() {
  try {
    await window.bbApi.post("/auth/logout", {});
  } catch (_error) {
    // Clear in-memory state even if request fails
  } finally {
    bbCachedCurrentUser = null;
  }
}

async function bbRequireAuth(redirect = "login.html") {
  const user = await bbFetchCurrentUser({ force: true });
  if (!user) {
    const currentPage = window.location.pathname.split("/").pop() || "dashboard.html";
    const next = encodeURIComponent(currentPage + window.location.search);
    window.location.href = `${redirect}${redirect.includes("?") ? "&" : "?"}next=${next}`;
    return null;
  }
  return user;
}
