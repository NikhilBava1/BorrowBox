const { z } = require("zod");
const {
  CATEGORY_TO_PRISMA,
  CONDITION_TO_PRISMA
} = require("../utils/enumMappers");

const CATEGORY_VALUES = Object.keys(CATEGORY_TO_PRISMA);
const CONDITION_VALUES = Object.keys(CONDITION_TO_PRISMA);

const createItemSchema = z
  .object({
    title: z
      .string({ required_error: "Item name is required." })
      .trim()
      .min(2, "Item name must be at least 2 characters.")
      .max(120, "Item name cannot exceed 120 characters."),
    category: z.enum(CATEGORY_VALUES, {
      errorMap: () => ({ message: "Please select a valid category." })
    }),
    description: z
      .string({ required_error: "Item description is required." })
      .trim()
      .min(10, "Description must be at least 10 characters.")
      .max(2000, "Description cannot exceed 2000 characters."),
    condition: z.enum(CONDITION_VALUES, {
      errorMap: () => ({ message: "Please select a valid condition." })
    }),
    availableFrom: z
      .string({ required_error: "Available from date is required." })
      .refine((val) => !Number.isNaN(Date.parse(val)), "Enter a valid start date."),
    availableUntil: z
      .string({ required_error: "Available until date is required." })
      .refine((val) => !Number.isNaN(Date.parse(val)), "Enter a valid end date."),
    preferredDuration: z.string().trim().max(60).optional().default(""),
    maxBorrowDays: z.coerce
      .number()
      .int("Max borrow days must be a whole number.")
      .min(1, "Max borrow days must be at least 1.")
      .max(90, "Max borrow days cannot exceed 90.")
      .optional()
      .default(7),
    instructions: z.string().trim().max(1000).optional().default(""),
    depositNotes: z.string().trim().max(500).optional().default("")
  })
  .refine((data) => new Date(data.availableUntil) >= new Date(data.availableFrom), {
    message: "Available until must be on or after available from.",
    path: ["availableUntil"]
  });

const updateItemSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, "Item name must be at least 2 characters.")
      .max(120, "Item name cannot exceed 120 characters.")
      .optional(),
    category: z
      .enum(CATEGORY_VALUES, {
        errorMap: () => ({ message: "Please select a valid category." })
      })
      .optional(),
    description: z
      .string()
      .trim()
      .min(10, "Description must be at least 10 characters.")
      .max(2000, "Description cannot exceed 2000 characters.")
      .optional(),
    condition: z
      .enum(CONDITION_VALUES, {
        errorMap: () => ({ message: "Please select a valid condition." })
      })
      .optional(),
    availableFrom: z
      .string()
      .refine((val) => !Number.isNaN(Date.parse(val)), "Enter a valid start date.")
      .optional(),
    availableUntil: z
      .string()
      .refine((val) => !Number.isNaN(Date.parse(val)), "Enter a valid end date.")
      .optional(),
    preferredDuration: z.string().trim().max(60).optional(),
    maxBorrowDays: z.coerce
      .number()
      .int("Max borrow days must be a whole number.")
      .min(1, "Max borrow days must be at least 1.")
      .max(90, "Max borrow days cannot exceed 90.")
      .optional(),
    instructions: z.string().trim().max(1000).optional(),
    depositNotes: z.string().trim().max(500).optional()
  })
  .refine(
    (data) => {
      if (data.availableFrom && data.availableUntil) {
        return new Date(data.availableUntil) >= new Date(data.availableFrom);
      }
      return true;
    },
    {
      message: "Available until must be on or after available from.",
      path: ["availableUntil"]
    }
  );

const toggleAvailabilitySchema = z.object({
  availabilityStatus: z.enum(["available", "unavailable"], {
    errorMap: () => ({ message: "Availability must be 'available' or 'unavailable'." })
  })
});

const listItemsQuerySchema = z.object({
  q: z.string().trim().max(120).optional().default(""),
  category: z.string().trim().optional().default("All"),
  availability: z
    .enum(["all", "available", "unavailable", "borrowed"])
    .optional()
    .default("all"),
  condition: z.enum(["all", "New", "Good", "Fair"]).optional().default("all"),
  sort: z.enum(["latest", "popular", "name"]).optional().default("latest"),
  scope: z.enum(["college", "all"]).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(9)
});

module.exports = {
  createItemSchema,
  updateItemSchema,
  toggleAvailabilitySchema,
  listItemsQuerySchema
};

