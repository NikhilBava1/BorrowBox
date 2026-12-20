const authService = require("../services/auth.service");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/apiResponse");
const {
  REFRESH_COOKIE_NAME,
  setAuthCookies,
  clearAuthCookies
} = require("../utils/cookies");

function requestMetadata(req) {
  return {
    userAgent: req.get("user-agent") || null,
    ipAddress: req.ip || null
  };
}

const register = asyncHandler(async (req, res) => {
  const result = await authService.register(req.body, requestMetadata(req));
  setAuthCookies(res, result.accessToken, result.refreshToken, result.refreshDays);

  return sendSuccess(res, {
    statusCode: 201,
    message: "Account registered successfully.",
    data: { user: result.user }
  });
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body, requestMetadata(req));
  setAuthCookies(res, result.accessToken, result.refreshToken, result.refreshDays);

  return sendSuccess(res, {
    statusCode: 200,
    message: "Logged in successfully.",
    data: { user: result.user }
  });
});

const refresh = asyncHandler(async (req, res) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
  const result = await authService.refreshSession(rawToken, requestMetadata(req));
  setAuthCookies(res, result.accessToken, result.refreshToken, result.refreshDays);

  return sendSuccess(res, {
    statusCode: 200,
    message: "Session refreshed.",
    data: { user: result.user }
  });
});

const logout = asyncHandler(async (req, res) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
  await authService.logout(rawToken);
  clearAuthCookies(res);

  return sendSuccess(res, {
    statusCode: 200,
    message: "Logged out successfully.",
    data: {}
  });
});

const me = asyncHandler(async (req, res) => {
  const user = await authService.getMe(req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Authenticated user retrieved.",
    data: { user }
  });
});

const forgotPassword = asyncHandler(async (req, res) => {
  await authService.forgotPassword(req.body.email);
  return sendSuccess(res, {
    statusCode: 200,
    message: "If an account exists for that email, a password reset link has been sent.",
    data: {}
  });
});

const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.body);
  clearAuthCookies(res);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Password reset successful. Please log in with your new password.",
    data: {}
  });
});

const changePassword = asyncHandler(async (req, res) => {
  await authService.changePassword(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Password updated successfully.",
    data: {}
  });
});

module.exports = {
  register,
  login,
  refresh,
  logout,
  me,
  forgotPassword,
  resetPassword,
  changePassword
};

