const { z } = require("zod");

const fullNameRegex = /^[\p{L}][\p{L} .'-]*$/u;
const indianMobileRegex = /^[6-9]\d{9}$/;

const updateProfileSchema = z.object({
  fullName: z
    .string({ required_error: "Full name is required." })
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(60, "Full name cannot exceed 60 characters.")
    .regex(fullNameRegex, "Invalid name. Use only letters."),
  email: z
    .string({ required_error: "Email is required." })
    .trim()
    .toLowerCase()
    .email("Enter a valid college email address."),
  studentId: z
    .string({ required_error: "Student ID is required." })
    .trim()
    .min(2, "Student ID is required.")
    .max(40),
  college: z
    .string({ required_error: "College is required." })
    .trim()
    .min(2, "College is required.")
    .max(120),
  department: z
    .string({ required_error: "Department is required." })
    .trim()
    .min(2, "Department is required.")
    .max(100),
  year: z
    .string({ required_error: "Year is required." })
    .trim()
    .min(1, "Year is required.")
    .max(40),
  mobile: z
    .string({ required_error: "Mobile is required." })
    .trim()
    .regex(indianMobileRegex, "Enter a valid 10-digit Indian mobile number."),
  state: z.string().trim().max(80).optional(),
  district: z.string().trim().max(80).optional(),
  city: z.string().trim().max(60).optional(),
  avatarColor: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Select a valid hex color.")
    .optional()
});

module.exports = {
  updateProfileSchema
};

