/* ==========================================================================
   BorrowBox – HTTP API Client
   Shared fetch wrapper with cookie auth, error normalization & token refresh.
   ========================================================================== */

(function () {
  const API_BASE = "/api/v1";
  let refreshPromise = null;

  const AUTH_SKIP_REFRESH_PATHS = new Set([
    "/auth/login",
    "/auth/register",
    "/auth/refresh",
    "/auth/logout",
    "/auth/forgot-password",
    "/auth/reset-password"
  ]);

  function buildErrorObject(status, payload, fallbackMessage) {
    const errors = Array.isArray(payload?.errors) ? payload.errors : [];
    const fieldMap = {};
    errors.forEach((entry) => {
      if (entry?.field && !fieldMap[entry.field]) {
        fieldMap[entry.field] = entry.message;
      }
    });

    const err = new Error(payload?.message || fallbackMessage || "Request failed.");
    err.name = "ApiError";
    err.status = status;
    err.errors = errors;
    err.fieldMap = fieldMap;
    err.payload = payload || null;
    return err;
  }

  function redirectToLogin() {
    const currentPage = window.location.pathname.split("/").pop() || "index.html";
    if (/^(login|register)\.html$/i.test(currentPage)) return;
    const next = encodeURIComponent(currentPage + window.location.search);
    window.location.href = `login.html?next=${next}`;
  }

  async function refreshAccessToken() {
    if (!refreshPromise) {
      refreshPromise = fetch(`${API_BASE}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: { Accept: "application/json" }
      })
        .then(async (res) => {
          if (!res.ok) return false;
          return true;
        })
        .catch(() => false)
        .finally(() => {
          refreshPromise = null;
        });
    }
    return refreshPromise;
  }

  async function request(path, options = {}) {
    const {
      method = "GET",
      body,
      headers = {},
      skipAuthRefresh = false,
      redirectOnUnauthorized = false
    } = options;

    const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
    const fetchHeaders = {
      Accept: "application/json",
      ...headers
    };

    let fetchBody = body;
    if (body !== undefined && body !== null && !isFormData && typeof body === "object") {
      fetchHeaders["Content-Type"] = "application/json";
      fetchBody = JSON.stringify(body);
    }

    const response = await fetch(`${API_BASE}${path}`, {
      method,
      credentials: "include",
      headers: fetchHeaders,
      body: fetchBody
    });

    let payload = null;
    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      payload = await response.json().catch(() => null);
    }

    if (
      response.status === 401 &&
      !skipAuthRefresh &&
      !AUTH_SKIP_REFRESH_PATHS.has(path)
    ) {
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        return request(path, {
          ...options,
          skipAuthRefresh: true
        });
      }
      if (redirectOnUnauthorized) {
        redirectToLogin();
      }
    }

    if (!response.ok || payload?.success === false) {
      if (response.status === 401 && redirectOnUnauthorized) {
        redirectToLogin();
      }
      throw buildErrorObject(
        response.status,
        payload,
        `Request failed with status ${response.status}`
      );
    }

    return payload?.data ?? {};
  }

  window.bbApi = {
    request,
    redirectToLogin,
    get(path, options = {}) {
      return request(path, { ...options, method: "GET" });
    },
    post(path, body, options = {}) {
      return request(path, { ...options, method: "POST", body });
    },
    patch(path, body, options = {}) {
      return request(path, { ...options, method: "PATCH", body });
    },
    put(path, body, options = {}) {
      return request(path, { ...options, method: "PUT", body });
    },
    del(path, body, options = {}) {
      return request(path, { ...options, method: "DELETE", body });
    }
  };
})();

