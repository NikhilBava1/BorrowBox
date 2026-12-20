const CATEGORY_TO_PRISMA = {
  "Books & Notes": "BOOKS_AND_NOTES",
  "Electronics": "ELECTRONICS",
  "Sports Equipment": "SPORTS_EQUIPMENT",
  "Academic Tools": "ACADEMIC_TOOLS",
  "Project Materials": "PROJECT_MATERIALS",
  "Other Essentials": "OTHER_ESSENTIALS"
};

const PRISMA_TO_CATEGORY = Object.fromEntries(
  Object.entries(CATEGORY_TO_PRISMA).map(([label, enumVal]) => [enumVal, label])
);

const CONDITION_TO_PRISMA = {
  New: "NEW",
  Good: "GOOD",
  Fair: "FAIR"
};

const PRISMA_TO_CONDITION = {
  NEW: "New",
  GOOD: "Good",
  FAIR: "Fair"
};

const ITEM_STATUS_TO_PRISMA = {
  available: "AVAILABLE",
  unavailable: "UNAVAILABLE",
  borrowed: "BORROWED"
};

const PRISMA_TO_ITEM_STATUS = {
  AVAILABLE: "available",
  UNAVAILABLE: "unavailable",
  BORROWED: "borrowed"
};

const BORROW_STATUS_TO_PRISMA = {
  pending: "PENDING",
  approved: "APPROVED",
  rejected: "REJECTED",
  cancelled: "CANCELLED",
  borrowed: "BORROWED",
  return_requested: "RETURN_REQUESTED",
  returned: "RETURNED",
  overdue: "OVERDUE"
};

const PRISMA_TO_BORROW_STATUS = Object.fromEntries(
  Object.entries(BORROW_STATUS_TO_PRISMA).map(([label, enumVal]) => [enumVal, label])
);

module.exports = {
  CATEGORY_TO_PRISMA,
  PRISMA_TO_CATEGORY,
  CONDITION_TO_PRISMA,
  PRISMA_TO_CONDITION,
  ITEM_STATUS_TO_PRISMA,
  PRISMA_TO_ITEM_STATUS,
  BORROW_STATUS_TO_PRISMA,
  PRISMA_TO_BORROW_STATUS
};

