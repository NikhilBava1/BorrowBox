const itemService = require("../services/item.service");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/apiResponse");

const listItems = asyncHandler(async (req, res) => {
  const data = await itemService.listItems(req.query, req.user || null);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Items retrieved successfully.",
    data
  });
});

const getFeaturedItems = asyncHandler(async (req, res) => {
  const data = await itemService.getFeaturedItems(req.query.limit);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Featured items retrieved successfully.",
    data
  });
});

const getMyItems = asyncHandler(async (req, res) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 50;
  const data = await itemService.getMyItems(req.user.id, page, limit);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Your listed items retrieved successfully.",
    data
  });
});

const getItemDetails = asyncHandler(async (req, res) => {
  const data = await itemService.getItemDetails(req.params.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Item details retrieved successfully.",
    data
  });
});

const createItem = asyncHandler(async (req, res) => {
  const data = await itemService.createItem(req.user, req.body, req.files || []);
  return sendSuccess(res, {
    statusCode: 201,
    message: "Item published successfully.",
    data
  });
});

const updateItem = asyncHandler(async (req, res) => {
  const data = await itemService.updateItem(
    req.params.id,
    req.user,
    req.body,
    req.files || []
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: "Item updated successfully.",
    data
  });
});

const toggleAvailability = asyncHandler(async (req, res) => {
  const data = await itemService.toggleAvailability(
    req.params.id,
    req.user,
    req.body.availabilityStatus
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: `Item marked as ${data.item.availabilityStatus}.`,
    data
  });
});

const deleteItem = asyncHandler(async (req, res) => {
  await itemService.deleteItem(req.params.id, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Item deleted successfully.",
    data: {}
  });
});

module.exports = {
  listItems,
  getFeaturedItems,
  getMyItems,
  getItemDetails,
  createItem,
  updateItem,
  toggleAvailability,
  deleteItem
};

