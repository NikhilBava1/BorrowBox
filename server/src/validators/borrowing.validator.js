const { z } = require("zod");

const isoDateString = z
  .string({ required_error: "Date is required." })
  .refine((val) => !Number.isNaN(Date.parse(val)), "Enter a valid date.");

const createBorrowingSchema = z
  .object({
    itemId: z.string({ required_error: "Item ID is required." }).trim().min(1),
    startDate: isoDateString,
    expectedReturnDate: isoDateString,
    message: z.string().trim().max(1000).optional().default("")
  })
  .refine((data) => new Date(data.expectedReturnDate) > new Date(data.startDate), {
    message: "Expected return date must be after start date.",
    path: ["expectedReturnDate"]
  });

const rejectBorrowingSchema = z.object({
  reason: z.string().trim().max(500).optional().default("")
});

const initiateReturnSchema = z.object({
  note: z.string().trim().max(500).optional().default("")
});

const confirmReturnSchema = z.object({
  returnConditionNote: z.string().trim().max(500).optional().default("")
});

const historyQuerySchema = z.object({
  filter: z.enum(["all", "borrowed", "lent", "returned"]).optional().default("all"),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(50)
});

module.exports = {
  createBorrowingSchema,
  rejectBorrowingSchema,
  initiateReturnSchema,
  confirmReturnSchema,
  historyQuerySchema
};

