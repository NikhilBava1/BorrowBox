/* ==========================================================================
   BorrowBox – Impact and Profile Pages
   Live sustainability dashboard and student profile management.
   ========================================================================== */

function bbIsValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}

function bbIsValidMobile(mobile) {
  return /^[6-9]\d{9}$/.test(String(mobile || "").trim());
}

function bbIsStrongEnough(password) {
  return typeof password === "string" && password.length >= 8;
}

/* --------------------------------------------------------------------------
   Sustainability Impact
   -------------------------------------------------------------------------- */

async function bbRenderImpactPage(container) {
  container.innerHTML = `
    <div class="page-heading mb-4">
      <h1>Sustainability Impact</h1>
      <p>See how BorrowBox supports responsible consumption on campus.</p>
    </div>
    <div class="panel p-5 text-center text-muted">
      <div class="spinner-border text-primary mb-2" role="status"><span class="visually-hidden">Loading…</span></div>
      <div class="small">Calculating campus impact metrics…</div>
    </div>
  `;

  let impact;
  try {
    impact = await window.bbApi.get("/stats/impact", { redirectOnUnauthorized: true });
  } catch (error) {
    container.innerHTML = `
      <div class="panel p-5 text-center">
        <i class="bi bi-exclamation-triangle display-4 text-danger mb-3"></i>
        <h2 class="text-navy">Unable to load impact metrics</h2>
        <p class="text-muted">${bbEscapeHTML(error.message || "Please try again.")}</p>
      </div>
    `;
    bbShowToast(error.message || "Failed to load impact data.", "error");
    return;
  }

  const categoryBreakdown = impact.categoryBreakdown || [];
  const maxCategory = Math.max(...categoryBreakdown.map((c) => c.count), 1);

  container.innerHTML = `
    <div class="page-heading mb-4">
      <h1>Sustainability Impact</h1>
      <p>See how BorrowBox supports responsible consumption on campus.</p>
    </div>

    <div class="row g-3 mb-4">
      ${[
        ["Total Items Shared", impact.itemsShared ?? 0, "bi-box-seam", "blue"],
        ["Successful Borrowings", impact.successfulBorrowings ?? 0, "bi-arrow-left-right", "green"],
        ["Reuse Transactions", impact.completedReturns ?? 0, "bi-recycle", "orange"],
        ["Active Community Members", impact.activeUsers ?? 0, "bi-people", "purple"]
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

    <div class="row g-3 mb-4">
      ${[
        ["Estimated Money Saved", `₹${Number(impact.estimatedMoneySavedInr ?? 0).toLocaleString("en-IN")}`, "bi-cash-coin", "green"],
        ["Estimated CO₂e Avoided", `${impact.estimatedCo2AvoidedKg ?? 0} kg`, "bi-cloud-check", "blue"],
        ["Estimated Waste Avoided", `${impact.estimatedWasteAvoidedKg ?? 0} kg`, "bi-trash", "orange"],
        ["Return Rate", `${impact.returnRatePercent ?? 100}%`, "bi-check2-circle", "purple"]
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

    <div class="row g-4">
      <div class="col-lg-7">
        <div class="panel h-100">
          <div class="panel-header"><h2 class="panel-title">Why Sharing Matters</h2></div>
          <div class="panel-body">
            <div class="impact-point">
              <div class="impact-icon"><i class="bi bi-cash-coin"></i></div>
              <div><h4>Save money</h4><p>Students borrow books, electronics and equipment instead of buying items used only temporarily.</p></div>
            </div>
            <div class="impact-point">
              <div class="impact-icon"><i class="bi bi-box-arrow-in-down"></i></div>
              <div><h4>Reduce clutter</h4><p>Idle items get reused, keeping hostels, classrooms and homes cleaner.</p></div>
            </div>
            <div class="impact-point">
              <div class="impact-icon"><i class="bi bi-globe-americas"></i></div>
              <div><h4>Lower demand for new production</h4><p>Every reuse transaction reduces the need for manufacturing, packaging and shipping new goods.</p></div>
            </div>
            <div class="impact-point mb-0">
              <div class="impact-icon"><i class="bi bi-people"></i></div>
              <div><h4>Build community trust</h4><p>BorrowBox turns strangers into collaborators through reviews, ratings and responsible returns.</p></div>
            </div>
          </div>
        </div>
      </div>

      <div class="col-lg-5">
        <div class="panel h-100">
          <div class="panel-header"><h2 class="panel-title">Items by Category</h2></div>
          <div class="panel-body">
            ${categoryBreakdown.map(({ category, count }) => `
              <div class="mb-3">
                <div class="d-flex justify-content-between small fw-bold mb-1"><span>${bbEscapeHTML(category)}</span><span>${count}</span></div>
                <div class="progress" style="height:10px;"><div class="progress-bar bg-primary" style="width:${Math.round((count / maxCategory) * 100)}%"></div></div>
              </div>
            `).join("")}
          </div>
        </div>
      </div>
    </div>

    <div class="row g-4 mt-1">
      <div class="col-md-6">
        <div class="panel p-4 h-100">
          <div class="d-flex align-items-center gap-3 mb-3">
            <div class="impact-icon"><i class="bi bi-bullseye"></i></div>
            <h3 class="h5 text-navy fw-bold mb-0">SDG 12 — Responsible Consumption</h3>
          </div>
          <p class="text-muted mb-0">BorrowBox encourages students to choose reuse over new purchases, helping reduce waste and promote sustainable consumption patterns.</p>
        </div>
      </div>
      <div class="col-md-6">
        <div class="panel p-4 h-100">
          <div class="d-flex align-items-center gap-3 mb-3">
            <div class="impact-icon"><i class="bi bi-buildings"></i></div>
            <h3 class="h5 text-navy fw-bold mb-0">SDG 11 — Sustainable Communities</h3>
          </div>
          <p class="text-muted mb-0">By connecting students within a campus community, BorrowBox supports inclusive, resilient and collaborative local networks.</p>
        </div>
      </div>
    </div>

    <div class="alert alert-info mt-4 mb-0">
      <i class="bi bi-info-circle me-2"></i>
      ${bbEscapeHTML(impact.formulaDoc || "Impact metrics are computed from verified BorrowBox reuse transactions.")}
    </div>
  `;
}

/* --------------------------------------------------------------------------
   Profile
   -------------------------------------------------------------------------- */

async function bbRenderProfilePage(container, user) {
  const requestedUserId = bbGetUrlParam("user") || user.id;

  container.innerHTML = `
    <div class="page-heading mb-4">
      <h1>Profile</h1>
      <p>Loading student profile…</p>
    </div>
    <div class="panel p-5 text-center text-muted">
      <div class="spinner-border text-primary mb-2" role="status"><span class="visually-hidden">Loading…</span></div>
      <div class="small">Fetching profile information…</div>
    </div>
  `;

  let profileData;
  try {
    profileData = await window.bbApi.get(`/users/${encodeURIComponent(requestedUserId)}`, {
      redirectOnUnauthorized: true
    });
  } catch (error) {
    container.innerHTML = `
      <div class="panel p-5 text-center">
        <i class="bi bi-person-x display-4 text-danger mb-3"></i>
        <h2 class="text-navy">Profile not found</h2>
        <p class="text-muted">${bbEscapeHTML(error.message || "Could not load this profile.")}</p>
        <a href="profile.html" class="btn btn-bb-primary mt-2">Back to My Profile</a>
      </div>
    `;
    return;
  }

  const targetUser = profileData.user;
  const stats = profileData.stats || {};
  const isOwnProfile = targetUser.id === user.id;
  const average = Number(targetUser.rating || 0);
  const reviewsCount = Number(stats.reviewsReceived ?? targetUser.reviewCount ?? 0);
  const reliabilityScore = Math.round(targetUser.reliabilityScore ?? 100);

  container.innerHTML = `
    <div class="page-heading mb-4">
      <h1>${isOwnProfile ? "My Profile" : bbEscapeHTML(targetUser.fullName)}</h1>
      <p>${isOwnProfile ? "Manage your student profile and account settings." : "Public student profile."}</p>
    </div>

    <div class="row g-4">
      <div class="col-lg-4">
        <div class="panel p-4 text-center h-100">
          ${targetUser.avatarUrl ? `
            <img src="${bbEscapeHTML(targetUser.avatarUrl)}" alt="${bbEscapeHTML(targetUser.fullName)}" class="rounded-circle mb-3" style="width:96px;height:96px;object-fit:cover;">
          ` : `
            <span class="avatar mx-auto mb-3" style="background:${targetUser.avatarColor || "#3B82F6"};width:96px;height:96px;font-size:2rem;">${bbGetInitials(targetUser.fullName)}</span>
          `}
          <h2 class="text-navy h4">${bbEscapeHTML(targetUser.fullName)}</h2>
          <p class="text-muted mb-2">${bbEscapeHTML(targetUser.department || "Student")}</p>
          <div class="text-warning mb-2">${bbStarsHTML(average)}</div>
          <div class="fw-bold text-navy mb-2">${average ? average.toFixed(1) : "New"} / 5 • ${reviewsCount} review${reviewsCount === 1 ? "" : "s"}</div>
          <div class="mb-3"><span class="badge-soft badge-approved">Reliability: ${reliabilityScore}%</span></div>
          <div class="d-grid gap-2">
            ${isOwnProfile ? `
              <button class="btn btn-bb-primary" type="button" data-bs-toggle="modal" data-bs-target="#editProfileModal"><i class="bi bi-pencil me-2"></i>Edit Profile</button>
              <button class="btn btn-bb-dark" type="button" data-bs-toggle="modal" data-bs-target="#changePasswordModal"><i class="bi bi-key me-2"></i>Change Password</button>
            ` : `<a href="profile.html" class="btn btn-bb-dark">Back to My Profile</a>`}
          </div>
        </div>
      </div>

      <div class="col-lg-8">
        <div class="panel mb-4">
          <div class="panel-header"><h2 class="panel-title">Student Information</h2></div>
          <div class="panel-body">
            <div class="row g-3">
              ${[
                ["Full Name", targetUser.fullName],
                ["Email", targetUser.email],
                ["Student ID", targetUser.studentId],
                ["College", targetUser.college],
                ["Department", targetUser.department],
                ["Year", targetUser.year],
                ["Mobile", targetUser.mobile],
                ["Location", [targetUser.city, targetUser.district, targetUser.state].filter(Boolean).join(", ")]
              ].map(([label, value]) => `
                <div class="col-md-6">
                  <div class="p-3 bg-soft rounded-3 h-100">
                    <div class="text-muted small">${label}</div>
                    <div class="fw-bold text-navy">${bbEscapeHTML(value || "—")}</div>
                  </div>
                </div>
              `).join("")}
            </div>
          </div>
        </div>

        <div class="row g-3">
          ${[
            ["Items Listed", stats.itemsListed ?? 0, "bi-box-seam", "blue"],
            ["Items Borrowed", stats.itemsBorrowed ?? 0, "bi-bag-check", "green"],
            ["Items Lent", stats.itemsLent ?? 0, "bi-arrow-left-right", "orange"],
            ["Reviews Received", reviewsCount, "bi-star", "purple"]
          ].map(([label, value, icon, color]) => `
            <div class="col-6 col-xl-3">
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
      </div>
    </div>

    ${isOwnProfile ? `
      <div class="modal fade" id="editProfileModal" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-lg modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header"><h5 class="modal-title text-navy">Edit Profile</h5><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
            <div class="modal-body">
              <form id="editProfileForm" novalidate>
                <div class="row g-3">
                  <div class="col-md-6"><label class="form-label">Full Name</label><input class="form-control" name="fullName" value="${bbEscapeHTML(targetUser.fullName)}" required><div class="invalid-feedback">Required</div></div>
                  <div class="col-md-6"><label class="form-label">College Email</label><input class="form-control" name="email" type="email" value="${bbEscapeHTML(targetUser.email)}" required><div class="invalid-feedback">Valid email required</div></div>
                  <div class="col-md-6"><label class="form-label">Student ID</label><input class="form-control" name="studentId" value="${bbEscapeHTML(targetUser.studentId)}" required><div class="invalid-feedback">Required</div></div>
                  <div class="col-md-6"><label class="form-label">Mobile</label><input class="form-control" name="mobile" value="${bbEscapeHTML(targetUser.mobile)}" required><div class="invalid-feedback">Valid mobile required</div></div>
                  <div class="col-md-6"><label class="form-label">College</label><input class="form-control" name="college" value="${bbEscapeHTML(targetUser.college)}" required><div class="invalid-feedback">Required</div></div>
                  <div class="col-md-6"><label class="form-label">Department</label><input class="form-control" name="department" value="${bbEscapeHTML(targetUser.department)}" required><div class="invalid-feedback">Required</div></div>
                  <div class="col-md-4"><label class="form-label">Year</label><input class="form-control" name="year" value="${bbEscapeHTML(targetUser.year)}" required><div class="invalid-feedback">Required</div></div>
                  <div class="col-md-4"><label class="form-label">City</label><input class="form-control" name="city" value="${bbEscapeHTML(targetUser.city || "")}"></div>
                  <div class="col-md-4">
                    <label class="form-label">Avatar Color</label>
                    <select class="form-select" name="avatarColor">
                      ${["#3B82F6", "#16A34A", "#F59E0B", "#DC2626", "#8B5CF6", "#0EA5E9"].map((color) => `<option value="${color}" ${targetUser.avatarColor === color ? "selected" : ""}>${color}</option>`).join("")}
                    </select>
                  </div>
                  <div class="col-12">
                    <label class="form-label">Profile Picture (optional)</label>
                    <input class="form-control" type="file" name="avatar" accept="image/*">
                    <div class="form-text">If uploaded, this image will be used instead of initials.</div>
                  </div>
                </div>
                <div class="auth-alert error mt-3" id="editProfileAlert" style="display:none;"></div>
              </form>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-bb-dark" data-bs-dismiss="modal">Cancel</button>
              <button type="button" class="btn btn-bb-primary" id="saveProfileBtn">Save Changes</button>
            </div>
          </div>
        </div>
      </div>

      <div class="modal fade" id="changePasswordModal" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header"><h5 class="modal-title text-navy">Change Password</h5><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
            <div class="modal-body">
              <form id="changePasswordForm" novalidate>
                <div class="mb-3"><label class="form-label">Current Password</label><input type="password" class="form-control" name="currentPassword" required><div class="invalid-feedback">Required</div></div>
                <div class="mb-3"><label class="form-label">New Password</label><input type="password" class="form-control" name="newPassword" required><div class="invalid-feedback">Min 8 characters</div></div>
                <div class="mb-3"><label class="form-label">Confirm New Password</label><input type="password" class="form-control" name="confirmPassword" required><div class="invalid-feedback">Passwords must match</div></div>
                <div class="auth-alert error" id="changePasswordAlert" style="display:none;"></div>
              </form>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-bb-dark" data-bs-dismiss="modal">Cancel</button>
              <button type="button" class="btn btn-bb-primary" id="savePasswordBtn">Update Password</button>
            </div>
          </div>
        </div>
      </div>
    ` : ""}
  `;

  if (isOwnProfile) {
    document.getElementById("saveProfileBtn")?.addEventListener("click", () => bbSaveProfile(targetUser, container));
    document.getElementById("savePasswordBtn")?.addEventListener("click", () => bbChangePassword());
  }
}

async function bbSaveProfile(user, container) {
  const form = document.getElementById("editProfileForm");
  const alertBox = document.getElementById("editProfileAlert");
  const saveBtn = document.getElementById("saveProfileBtn");
  const formData = new FormData(form);

  const showAlert = (message) => {
    alertBox.className = "auth-alert error";
    alertBox.innerHTML = `<i class="bi bi-exclamation-triangle me-2"></i>${bbEscapeHTML(message)}`;
    alertBox.style.display = "block";
  };

  if (alertBox) alertBox.style.display = "none";

  const fullName = String(formData.get("fullName") || "").trim();
  const email = String(formData.get("email") || "").trim();
  const college = String(formData.get("college") || "").trim();
  const department = String(formData.get("department") || "").trim();
  const year = String(formData.get("year") || "").trim();
  const mobile = String(formData.get("mobile") || "").trim();

  if (!fullName || !college || !department || !year) {
    showAlert("Please fill all required profile fields.");
    return;
  }
  if (!bbIsValidEmail(email)) {
    showAlert("Enter a valid email address.");
    return;
  }
  if (!bbIsValidMobile(mobile)) {
    showAlert("Enter a valid 10-digit Indian mobile number.");
    return;
  }

  const avatarFile = form.querySelector('input[name="avatar"]')?.files?.[0];
  if (!avatarFile) {
    formData.delete("avatar");
  }

  saveBtn.disabled = true;
  const originalHTML = saveBtn.innerHTML;
  saveBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>Saving…`;

  try {
    const data = await window.bbApi.patch("/users/me", formData, {
      redirectOnUnauthorized: true
    });
    const updatedUser = bbSetCurrentUser(data.user);
    bootstrap.Modal.getInstance(document.getElementById("editProfileModal"))?.hide();
    bbShowToast("Profile updated successfully.", "success");
    await bbRenderProfilePage(container, updatedUser);
  } catch (error) {
    showAlert(error.message || "Could not update profile.");
  } finally {
    saveBtn.disabled = false;
    saveBtn.innerHTML = originalHTML;
  }
}

async function bbChangePassword() {
  const form = document.getElementById("changePasswordForm");
  const alertBox = document.getElementById("changePasswordAlert");
  const saveBtn = document.getElementById("savePasswordBtn");

  const currentPassword = form.currentPassword.value;
  const newPassword = form.newPassword.value;
  const confirmPassword = form.confirmPassword.value;

  const showAlert = (message) => {
    alertBox.className = "auth-alert error";
    alertBox.innerHTML = `<i class="bi bi-exclamation-triangle me-2"></i>${bbEscapeHTML(message)}`;
    alertBox.style.display = "block";
  };

  if (alertBox) alertBox.style.display = "none";

  if (!currentPassword) {
    showAlert("Current password is required.");
    return;
  }
  if (!bbIsStrongEnough(newPassword)) {
    showAlert("New password must be at least 8 characters.");
    return;
  }
  if (newPassword !== confirmPassword) {
    showAlert("New passwords do not match.");
    return;
  }

  saveBtn.disabled = true;
  const originalHTML = saveBtn.innerHTML;
  saveBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>Updating…`;

  try {
    await window.bbApi.patch(
      "/auth/change-password",
      { currentPassword, newPassword, confirmPassword },
      { redirectOnUnauthorized: true }
    );
    bootstrap.Modal.getInstance(document.getElementById("changePasswordModal"))?.hide();
    form.reset();
    bbShowToast("Password updated successfully.", "success");
  } catch (error) {
    showAlert(error.message || "Could not update password.");
  } finally {
    saveBtn.disabled = false;
    saveBtn.innerHTML = originalHTML;
  }
}

BB_PAGE_RENDERERS.impact = bbRenderImpactPage;
BB_PAGE_RENDERERS.profile = bbRenderProfilePage;
