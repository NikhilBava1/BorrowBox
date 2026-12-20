const borrowingService = require("../services/borrowing.service");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/apiResponse");

const createRequest = asyncHandler(async (req, res) => {
  const data = await borrowingService.createRequest(req.user, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: "Borrowing request sent successfully.",
    data
  });
});

const listIncoming = asyncHandler(async (req, res) => {
  const data = await borrowingService.listIncomingRequests(req.user.id, {
    itemId: req.query.itemId,
    status: req.query.status
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: "Incoming borrow requests retrieved.",
    data
  });
});

const listOutgoing = asyncHandler(async (req, res) => {
  const data = await borrowingService.listOutgoingRequests(req.user.id, {
    status: req.query.status
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: "Your borrowing requests retrieved.",
    data
  });
});

const listReturns = asyncHandler(async (req, res) => {
  const data = await borrowingService.listReturnsData(req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Return management records retrieved.",
    data
  });
});

const listHistory = asyncHandler(async (req, res) => {
  const data = await borrowingService.listHistory(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Transaction history retrieved.",
    data
  });
});

const getTimeline = asyncHandler(async (req, res) => {
  const data = await borrowingService.getTimeline(req.params.id, req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Borrowing timeline retrieved.",
    data
  });
});

const approveRequest = asyncHandler(async (req, res) => {
  const data = await borrowingService.approveRequest(req.params.id, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Request approved. Confirm pickup when handing over the item.",
    data
  });
});

const rejectRequest = asyncHandler(async (req, res) => {
  const data = await borrowingService.rejectRequest(
    req.params.id,
    req.user,
    req.body.reason
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: "Request rejected.",
    data
  });
});

const cancelRequest = asyncHandler(async (req, res) => {
  const data = await borrowingService.cancelRequest(req.params.id, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Borrow request cancelled.",
    data
  });
});

const confirmPickup = asyncHandler(async (req, res) => {
  const data = await borrowingService.confirmPickup(req.params.id, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Pickup confirmed. Item is now marked as borrowed.",
    data
  });
});

const initiateReturn = asyncHandler(async (req, res) => {
  const data = await borrowingService.initiateReturn(
    req.params.id,
    req.user,
    req.body.note
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: "Return initiated. Waiting for owner confirmation.",
    data
  });
});

const confirmReturn = asyncHandler(async (req, res) => {
  const data = await borrowingService.confirmReturn(
    req.params.id,
    req.user,
    req.body.returnConditionNote
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: "Return confirmed. Item is available again.",
    data
  });
});

module.exports = {
  createRequest,
  listIncoming,
  listOutgoing,
  listReturns,
  listHistory,
  getTimeline,
  approveRequest,
  rejectRequest,
  cancelRequest,
  confirmPickup,
  initiateReturn,
  confirmReturn
};

