function sendSuccess(res, { statusCode = 200, data = {}, message = "OK" } = {}) {
  return res.status(statusCode).json({
    success: true,
    data,
    message,
    errors: []
  });
}

function sendError(res, { statusCode = 500, message = "Internal server error", errors = [] } = {}) {
  return res.status(statusCode).json({
    success: false,
    data: null,
    message,
    errors
  });
}

module.exports = {
  sendSuccess,
  sendError
};

