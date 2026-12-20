const { z } = require("zod");

const updateUserStatusSchema = z.object({
  isActive: z.boolean({ required_error: "isActive boolean is required." })
});

const removeItemSchema = z.object({
  reason: z.string().trim().max(500).optional().default("Removed by administrator for policy violation.")
});

const adminListQuerySchema = z.object({
  q: z.string().trim().max(120).optional().default(""),
  isActive: z.enum(["all", "true", "false"]).optional().default("all"),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20)
});

module.exports = {
  updateUserStatusSchema,
  removeItemSchema,
  adminListQuerySchema
};

