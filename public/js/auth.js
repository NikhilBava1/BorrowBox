/* ==========================================================================
   BorrowBox – Authentication
   API-backed login, registration, and forgot/reset password flows.
   ========================================================================== */

function isValidFullName(name) {
  const namePattern = /^[\p{L}][\p{L} .'-]*$/u;
  return namePattern.test(name.trim());
}

const BB_AUTH = {
  demoEmail: "demo@borrowbox.edu",
  demoPassword: "Demo@123"
};

function bbIsValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}

function bbIsValidMobile(mobile) {
  return /^[6-9]\d{9}$/.test(String(mobile || "").trim());
}

function bbIsStrongEnough(password) {
  return typeof password === "string" && password.length >= 8;
}

function bbSafeNextUrl(fallback = "dashboard.html") {
  const next = bbGetUrlParam("next");
  if (next && /^[a-z0-9_-]+\.html(\?.*)?$/i.test(next) && !/(login|register)\.html/i.test(next)) {
    return next;
  }
  return fallback;
}

function bbInitPasswordToggles() {
  document.querySelectorAll("[data-password-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      const targetSelector = button.getAttribute("data-password-toggle");
      const input = document.querySelector(targetSelector);
      if (!input) return;

      const isPassword = input.type === "password";
      input.type = isPassword ? "text" : "password";
      button.querySelector("i")?.classList.toggle("bi-eye", !isPassword);
      button.querySelector("i")?.classList.toggle("bi-eye-slash", isPassword);
      button.setAttribute("aria-label", isPassword ? "Hide password" : "Show password");
    });
  });
}

function bbInitLoginPage() {
  const form = document.getElementById("loginForm");
  if (!form) return;

  const emailInput = document.getElementById("loginEmail");
  const passwordInput = document.getElementById("loginPassword");
  const rememberMeInput = document.getElementById("rememberMe");
  const emailError = document.getElementById("loginEmailError");
  const passwordError = document.getElementById("loginPasswordError");
  const formAlert = document.getElementById("loginAlert");
  const demoButton = document.getElementById("demoLoginButton");
  const submitButton = form.querySelector('button[type="submit"]');

  const showAlert = (message, type = "error") => {
    if (!formAlert) return;
    formAlert.className = `auth-alert ${type}`;
    formAlert.innerHTML = `<i class="bi ${type === "success" ? "bi-check-circle" : type === "info" ? "bi-info-circle" : "bi-exclamation-triangle"} me-2"></i>${bbEscapeHTML(message)}`;
    formAlert.style.display = "block";
  };

  const hideAlert = () => {
    if (formAlert) formAlert.style.display = "none";
  };

  if (bbGetUrlParam("registered") === "1") {
    showAlert("Registration successful. You can now log in to BorrowBox.", "success");
  }

  // Redirect already-authenticated users straight to their destination
  bbFetchCurrentUser().then((user) => {
    if (user && !bbGetUrlParam("resetToken")) {
      window.location.href = bbSafeNextUrl("dashboard.html");
    }
  });

  [emailInput, passwordInput].forEach((input) => {
    input?.addEventListener("input", () => {
      hideAlert();
      bbSetFieldError(input, input.id === "loginEmail" ? emailError : passwordError);
    });
  });

  demoButton?.addEventListener("click", () => {
    emailInput.value = BB_AUTH.demoEmail;
    passwordInput.value = BB_AUTH.demoPassword;
    bbSetFieldError(emailInput, emailError);
    bbSetFieldError(passwordInput, passwordError);
    hideAlert();
    form.requestSubmit();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    hideAlert();
    bbClearFormErrors(form);

    const email = emailInput.value.trim();
    const password = passwordInput.value;
    const rememberMe = Boolean(rememberMeInput?.checked);
    let isValid = true;

    if (!email) {
      bbSetFieldError(emailInput, emailError, "Email address is required.");
      isValid = false;
    } else if (!bbIsValidEmail(email)) {
      bbSetFieldError(emailInput, emailError, "Enter a valid email address.");
      isValid = false;
    }

    if (!password) {
      bbSetFieldError(passwordInput, passwordError, "Password is required.");
      isValid = false;
    }

    if (!isValid) {
      showAlert("Please fix the highlighted fields and try again.");
      return;
    }

    const originalBtnHTML = submitButton.innerHTML;
    submitButton.disabled = true;
    if (demoButton) demoButton.disabled = true;
    submitButton.innerHTML = `<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Signing in…`;

    try {
      const data = await window.bbApi.post("/auth/login", { email, password, rememberMe });
      const user = bbSetCurrentUser(data.user);
      const firstName = (user?.fullName || "Student").split(" ")[0];
      showAlert(`Welcome back, ${firstName}! Redirecting to your dashboard…`, "success");
      setTimeout(() => {
        window.location.href = bbSafeNextUrl(user?.role === "ADMIN" ? "admin.html" : "dashboard.html");
      }, 450);
    } catch (error) {
      if (error.fieldMap?.email) bbSetFieldError(emailInput, emailError, error.fieldMap.email);
      if (error.fieldMap?.password) bbSetFieldError(passwordInput, passwordError, error.fieldMap.password);
      showAlert(error.message || "Invalid email or password.");
    } finally {
      submitButton.disabled = false;
      if (demoButton) demoButton.disabled = false;
      submitButton.innerHTML = originalBtnHTML;
    }
  });

  bbInitPasswordResetModals();
}

function bbInitPasswordResetModals() {
  const forgotModalEl = document.getElementById("forgotPasswordModal");
  const forgotForm = document.getElementById("forgotPasswordForm");
  const forgotEmailInput = document.getElementById("forgotEmail");
  const forgotEmailError = document.getElementById("forgotEmailError");
  const forgotAlert = document.getElementById("forgotAlert");

  document.querySelectorAll("[data-forgot-password]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      if (forgotModalEl && window.bootstrap) {
        if (forgotAlert) forgotAlert.style.display = "none";
        bbClearFormErrors(forgotForm);
        bootstrap.Modal.getOrCreateInstance(forgotModalEl).show();
      }
    });
  });

  forgotForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    bbClearFormErrors(forgotForm);
    if (forgotAlert) forgotAlert.style.display = "none";

    const email = forgotEmailInput.value.trim();
    if (!email || !bbIsValidEmail(email)) {
      bbSetFieldError(forgotEmailInput, forgotEmailError, "Enter a valid email address.");
      return;
    }

    const submitBtn = forgotForm.querySelector('button[type="submit"]');
    const originalHTML = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>Sending…`;

    try {
      const data = await window.bbApi.post("/auth/forgot-password", { email });
      forgotAlert.className = "auth-alert success";
      forgotAlert.innerHTML = `<i class="bi bi-check-circle me-2"></i>${bbEscapeHTML(data?.message || "If an account exists for that email, a reset link has been sent.")}`;
      forgotAlert.style.display = "block";
    } catch (error) {
      if (error.fieldMap?.email) bbSetFieldError(forgotEmailInput, forgotEmailError, error.fieldMap.email);
      forgotAlert.className = "auth-alert error";
      forgotAlert.innerHTML = `<i class="bi bi-exclamation-triangle me-2"></i>${bbEscapeHTML(error.message)}`;
      forgotAlert.style.display = "block";
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalHTML;
    }
  });

  const resetToken = bbGetUrlParam("resetToken");
  const resetModalEl = document.getElementById("resetPasswordModal");
  const resetForm = document.getElementById("resetPasswordForm");
  const resetPasswordInput = document.getElementById("resetPassword");
  const resetConfirmInput = document.getElementById("resetConfirmPassword");
  const resetPasswordError = document.getElementById("resetPasswordError");
  const resetConfirmError = document.getElementById("resetConfirmPasswordError");
  const resetAlert = document.getElementById("resetAlert");

  if (resetToken && resetModalEl && window.bootstrap) {
    bootstrap.Modal.getOrCreateInstance(resetModalEl).show();
  }

  resetForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    bbClearFormErrors(resetForm);
    if (resetAlert) resetAlert.style.display = "none";

    const password = resetPasswordInput.value;
    const confirmPassword = resetConfirmInput.value;
    let valid = true;

    if (!bbIsStrongEnough(password)) {
      bbSetFieldError(resetPasswordInput, resetPasswordError, "Password must be at least 8 characters.");
      valid = false;
    }
    if (password !== confirmPassword) {
      bbSetFieldError(resetConfirmInput, resetConfirmError, "Passwords do not match.");
      valid = false;
    }
    if (!valid) return;

    const submitBtn = resetForm.querySelector('button[type="submit"]');
    const originalHTML = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>Updating…`;

    try {
      await window.bbApi.post("/auth/reset-password", {
        token: resetToken,
        password,
        confirmPassword
      });
      resetAlert.className = "auth-alert success";
      resetAlert.innerHTML = `<i class="bi bi-check-circle me-2"></i>Password updated! You can now log in.`;
      resetAlert.style.display = "block";
      setTimeout(() => {
        window.location.href = "login.html";
      }, 1200);
    } catch (error) {
      if (error.fieldMap?.password) bbSetFieldError(resetPasswordInput, resetPasswordError, error.fieldMap.password);
      if (error.fieldMap?.confirmPassword) bbSetFieldError(resetConfirmInput, resetConfirmError, error.fieldMap.confirmPassword);
      resetAlert.className = "auth-alert error";
      resetAlert.innerHTML = `<i class="bi bi-exclamation-triangle me-2"></i>${bbEscapeHTML(error.message)}`;
      resetAlert.style.display = "block";
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalHTML;
    }
  });
}

function bbInitRegisterPage() {
  const form = document.getElementById("registerForm");
  if (!form) return;

  const fields = {
    fullName: document.getElementById("fullName"),
    email: document.getElementById("email"),
    studentId: document.getElementById("studentId"),
    college: document.getElementById("college"),
    department: document.getElementById("department"),
    year: document.getElementById("year"),
    mobile: document.getElementById("mobile"),
    state: document.getElementById("state"),
    district: document.getElementById("district"),
    city: document.getElementById("city"),
    password: document.getElementById("password"),
    confirmPassword: document.getElementById("confirmPassword")
  };

  const errors = {
    fullName: document.getElementById("fullNameError"),
    email: document.getElementById("emailError"),
    studentId: document.getElementById("studentIdError"),
    college: document.getElementById("collegeError"),
    department: document.getElementById("departmentError"),
    year: document.getElementById("yearError"),
    mobile: document.getElementById("mobileError"),
    state: document.getElementById("stateError"),
    district: document.getElementById("districtError"),
    city: document.getElementById("cityError"),
    password: document.getElementById("passwordError"),
    confirmPassword: document.getElementById("confirmPasswordError")
  };

  const formAlert = document.getElementById("registerAlert");
  const submitButton = form.querySelector('button[type="submit"]');

  const showAlert = (message, type = "error") => {
    if (!formAlert) return;
    formAlert.className = `auth-alert ${type}`;
    formAlert.innerHTML = `<i class="bi ${type === "success" ? "bi-check-circle" : "bi-exclamation-triangle"} me-2"></i>${bbEscapeHTML(message)}`;
    formAlert.style.display = "block";
  };

  const hideAlert = () => {
    if (formAlert) formAlert.style.display = "none";
  };

  Object.values(fields).forEach((field) => {
    field?.addEventListener("input", () => {
      hideAlert();
      bbSetFieldError(field, errors[field.id]);
    });
    field?.addEventListener("change", () => {
      hideAlert();
      bbSetFieldError(field, errors[field.id]);
    });
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    hideAlert();
    bbClearFormErrors(form);

    let isValid = true;
    const requireField = (key, message) => {
      if (!fields[key].value.trim()) {
        bbSetFieldError(fields[key], errors[key], message);
        isValid = false;
        return false;
      }
      return true;
    };

    requireField("fullName", "Full name is required.");
    requireField("studentId", "Student ID / roll number is required.");
    requireField("college", "College name is required.");
    requireField("department", "Department is required.");
    requireField("year", "Year of study is required.");
    requireField("state", "State / Union Territory is required.");
    requireField("district", "District is required.");
    requireField("city", "City / town is required.");

    if (fields.fullName.value.trim() && !isValidFullName(fields.fullName.value)) {
      bbSetFieldError(
        fields.fullName,
        errors.fullName,
        "Invalid name. Use only letters - numbers and special characters are not allowed."
      );
      isValid = false;
    }

    const email = fields.email.value.trim();
    if (!email) {
      bbSetFieldError(fields.email, errors.email, "College email is required.");
      isValid = false;
    } else if (!bbIsValidEmail(email)) {
      bbSetFieldError(fields.email, errors.email, "Enter a valid college email address.");
      isValid = false;
    }

    const mobile = fields.mobile.value.trim();
    if (!mobile) {
      bbSetFieldError(fields.mobile, errors.mobile, "Mobile number is required.");
      isValid = false;
    } else if (!bbIsValidMobile(mobile)) {
      bbSetFieldError(fields.mobile, errors.mobile, "Enter a valid 10-digit Indian mobile number.");
      isValid = false;
    }

    const password = fields.password.value;
    const confirmPassword = fields.confirmPassword.value;

    if (!password) {
      bbSetFieldError(fields.password, errors.password, "Password is required.");
      isValid = false;
    } else if (!bbIsStrongEnough(password)) {
      bbSetFieldError(fields.password, errors.password, "Password must be at least 8 characters.");
      isValid = false;
    }

    if (!confirmPassword) {
      bbSetFieldError(fields.confirmPassword, errors.confirmPassword, "Please confirm your password.");
      isValid = false;
    } else if (password !== confirmPassword) {
      bbSetFieldError(fields.confirmPassword, errors.confirmPassword, "Passwords do not match.");
      isValid = false;
    }

    if (!isValid) {
      showAlert("Please review the highlighted fields and try again.");
      return;
    }

    const originalHTML = submitButton.innerHTML;
    submitButton.disabled = true;
    submitButton.innerHTML = `<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Creating account…`;

    try {
      const data = await window.bbApi.post("/auth/register", {
        fullName: fields.fullName.value.trim(),
        studentId: fields.studentId.value.trim(),
        email: email.toLowerCase(),
        college: fields.college.value.trim(),
        department: fields.department.value.trim(),
        year: fields.year.value,
        mobile,
        state: fields.state.value,
        district: fields.district.value,
        city: fields.city.value.trim(),
        password,
        confirmPassword
      });

      const user = bbSetCurrentUser(data.user);
      const firstName = (user?.fullName || "Student").split(" ")[0];
      showAlert(`Welcome to BorrowBox, ${firstName}! Redirecting to your dashboard…`, "success");
      setTimeout(() => {
        window.location.href = "dashboard.html";
      }, 500);
    } catch (error) {
      if (error.fieldMap) {
        Object.entries(error.fieldMap).forEach(([field, message]) => {
          if (fields[field] && errors[field]) {
            bbSetFieldError(fields[field], errors[field], message);
          }
        });
      }
      showAlert(error.message || "Could not create account. Please review the highlighted fields.");
    } finally {
      submitButton.disabled = false;
      submitButton.innerHTML = originalHTML;
    }
  });
}

function bbInitAuthPages() {
  bbInitPasswordToggles();
  bbInitLoginPage();
  bbInitRegisterPage();
}

document.addEventListener("DOMContentLoaded", bbInitAuthPages);
