const { z } = require("zod");

const fullNameRegex = /^[\p{L}][\p{L} .'-]*$/u;
const indianMobileRegex = /^[6-9]\d{9}$/;

const registerSchema = z
  .object({
    fullName: z
      .string({ required_error: "Full name is required." })
      .trim()
      .min(2, "Full name must be at least 2 characters.")
      .max(60, "Full name cannot exceed 60 characters.")
      .regex(
        fullNameRegex,
        "Invalid name. Use only letters - numbers and special characters are not allowed."
      ),
    studentId: z
      .string({ required_error: "Student ID / roll number is required." })
      .trim()
      .min(2, "Student ID / roll number is required.")
      .max(40, "Student ID cannot exceed 40 characters."),
    email: z
      .string({ required_error: "College email is required." })
      .trim()
      .toLowerCase()
      .email("Enter a valid college email address."),
    college: z
      .string({ required_error: "College name is required." })
      .trim()
      .min(2, "College name is required.")
      .max(120, "College name cannot exceed 120 characters."),
    department: z
      .string({ required_error: "Department is required." })
      .trim()
      .min(2, "Department is required.")
      .max(100, "Department cannot exceed 100 characters."),
    year: z
      .string({ required_error: "Year of study is required." })
      .trim()
      .min(1, "Year of study is required.")
      .max(40, "Year of study cannot exceed 40 characters."),
    mobile: z
      .string({ required_error: "Mobile number is required." })
      .trim()
      .regex(indianMobileRegex, "Enter a valid 10-digit Indian mobile number."),
    state: z
      .string({ required_error: "State / Union Territory is required." })
      .trim()
      .min(1, "State / Union Territory is required."),
    district: z
      .string({ required_error: "District is required." })
      .trim()
      .min(1, "District is required."),
    city: z
      .string({ required_error: "City / town is required." })
      .trim()
      .min(1, "City / town is required.")
      .max(60, "City / town cannot exceed 60 characters."),
    password: z
      .string({ required_error: "Password is required." })
      .min(8, "Password must be at least 8 characters.")
      .max(100, "Password cannot exceed 100 characters."),
    confirmPassword: z
      .string({ required_error: "Please confirm your password." })
      .min(1, "Please confirm your password.")
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"]
  });

const loginSchema = z.object({
  email: z
    .string({ required_error: "Email address is required." })
    .trim()
    .toLowerCase()
    .email("Enter a valid email address."),
  password: z
    .string({ required_error: "Password is required." })
    .min(1, "Password is required."),
  rememberMe: z.boolean().optional().default(false)
});

const forgotPasswordSchema = z.object({
  email: z
    .string({ required_error: "Email address is required." })
    .trim()
    .toLowerCase()
    .email("Enter a valid email address.")
});

const resetPasswordSchema = z
  .object({
    token: z
      .string({ required_error: "Reset token is required." })
      .trim()
      .min(10, "Invalid reset token."),
    password: z
      .string({ required_error: "New password is required." })
      .min(8, "Password must be at least 8 characters.")
      .max(100, "Password cannot exceed 100 characters."),
    confirmPassword: z
      .string({ required_error: "Please confirm your new password." })
      .min(1, "Please confirm your new password.")
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"]
  });

const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ required_error: "Current password is required." })
      .min(1, "Current password is required."),
    newPassword: z
      .string({ required_error: "New password is required." })
      .min(8, "New password must be at least 8 characters.")
      .max(100, "New password cannot exceed 100 characters."),
    confirmPassword: z
      .string({ required_error: "Please confirm your new password." })
      .min(1, "Please confirm your new password.")
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "New passwords do not match.",
    path: ["confirmPassword"]
  });

module.exports = {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema
};

