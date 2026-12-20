const env = require("../config/env");

const ACCESS_COOKIE_NAME = "accessToken";
const REFRESH_COOKIE_NAME = "refreshToken";

function buildCookieOptions(maxAgeMs) {
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: "/",
    maxAge: maxAgeMs
  };
}

function setAuthCookies(res, accessToken, refreshToken, refreshDays = env.jwtRefreshSessionDays) {
  const accessMaxAgeMs = 15 * 60 * 1000;
  const refreshMaxAgeMs = refreshDays * 24 * 60 * 60 * 1000;

  res.cookie(ACCESS_COOKIE_NAME, accessToken, buildCookieOptions(accessMaxAgeMs));
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, buildCookieOptions(refreshMaxAgeMs));
}

function clearAuthCookies(res) {
  const baseOptions = {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: "/"
  };
  res.clearCookie(ACCESS_COOKIE_NAME, baseOptions);
  res.clearCookie(REFRESH_COOKIE_NAME, baseOptions);
}

module.exports = {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  setAuthCookies,
  clearAuthCookies
};

