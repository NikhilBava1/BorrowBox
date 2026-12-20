const nodemailer = require("nodemailer");
const env = require("../config/env");
const logger = require("./logger");

let cachedTransporter = null;

async function getTransporter() {
  if (cachedTransporter) return cachedTransporter;

  if (env.smtp.host && env.smtp.user && env.smtp.pass) {
    cachedTransporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: {
        user: env.smtp.user,
        pass: env.smtp.pass
      }
    });
    return cachedTransporter;
  }

  if (!env.isProd && !env.isTest) {
    try {
      const testAccount = await nodemailer.createTestAccount();
      cachedTransporter = nodemailer.createTransport({
        host: "smtp.ethereal.email",
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass
        }
      });
      logger.info("Initialized Ethereal dev mail transporter", { user: testAccount.user });
      return cachedTransporter;
    } catch (_error) {
      // Offline / sandbox fallback: log emails cleanly to console
    }
  }

  cachedTransporter = nodemailer.createTransport({
    jsonTransport: true
  });
  return cachedTransporter;
}

async function sendMail({ to, subject, text, html }) {
  try {
    const transporter = await getTransporter();
    const info = await transporter.sendMail({
      from: env.smtp.from,
      to,
      subject,
      text,
      html
    });

    if (info.message) {
      logger.info("Dev email captured (jsonTransport)", { to, subject });
    } else {
      const previewUrl = nodemailer.getTestMessageUrl(info);
      logger.info("Email sent", { to, subject, previewUrl: previewUrl || undefined });
    }
    return info;
  } catch (error) {
    logger.warn("Email delivery failed", { to, subject, error: error.message });
    return null;
  }
}

async function sendPasswordResetEmail(user, resetUrl) {
  const subject = "Reset your BorrowBox password";
  const text = `Hi ${user.fullName},\n\nYou requested a password reset for BorrowBox.\nOpen this link within 30 minutes to set a new password:\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`;
  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="color:#142B4A;margin-top:0;">BorrowBox Password Reset</h2>
      <p>Hi ${user.fullName},</p>
      <p>You requested a password reset for your BorrowBox account. Click the button below within 30 minutes to set a new password:</p>
      <p style="margin:24px 0;">
        <a href="${resetUrl}" style="background:#3B82F6;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;">Reset Password</a>
      </p>
      <p style="font-size:13px;color:#64748b;">Or copy this link: ${resetUrl}</p>
      <p style="font-size:13px;color:#64748b;">If you did not request a password reset, you can ignore this email.</p>
    </div>
  `;

  return sendMail({ to: user.email, subject, text, html });
}

module.exports = {
  sendMail,
  sendPasswordResetEmail
};

