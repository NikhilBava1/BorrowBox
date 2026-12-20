const prisma = require("../config/db");
const AppError = require("../utils/AppError");
const storage = require("../utils/storage");
const { sanitizeUser } = require("./auth.service");

async function getUserProfile(targetUserId) {
  const user = await prisma.user.findFirst({
    where: {
      id: targetUserId,
      deletedAt: null,
      isActive: true
    }
  });

  if (!user) {
    throw new AppError("User profile not found.", 404);
  }

  const [itemsListed, itemsBorrowed, itemsLent, reviews] = await Promise.all([
    prisma.item.count({
      where: { ownerId: user.id, deletedAt: null }
    }),
    prisma.borrowRequest.count({
      where: {
        borrowerId: user.id,
        status: { in: ["BORROWED", "RETURN_REQUESTED", "RETURNED", "OVERDUE"] }
      }
    }),
    prisma.borrowRequest.count({
      where: {
        ownerId: user.id,
        status: { in: ["BORROWED", "RETURN_REQUESTED", "RETURNED", "OVERDUE"] }
      }
    }),
    prisma.review.findMany({
      where: { reviewedUserId: user.id },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: {
        reviewer: {
          select: {
            id: true,
            fullName: true,
            avatarColor: true,
            avatarUrl: true
          }
        },
        item: {
          select: { id: true, title: true }
        }
      }
    })
  ]);

  return {
    user: sanitizeUser(user),
    stats: {
      itemsListed,
      itemsBorrowed,
      itemsLent,
      reviewsReceived: user.reviewCount || reviews.length
    },
    reviews
  };
}

async function updateMyProfile(currentUser, input, avatarFile = null) {
  const normalizedEmail = input.email.toLowerCase();
  const normalizedStudentId = input.studentId.trim();

  if (normalizedEmail !== currentUser.email) {
    const emailOwner = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (emailOwner && emailOwner.id !== currentUser.id) {
      throw new AppError("This email is already used by another account.", 409, [
        { field: "email", message: "This email is already used by another account." }
      ]);
    }
  }

  if (normalizedStudentId !== currentUser.studentId) {
    const sidOwner = await prisma.user.findUnique({ where: { studentId: normalizedStudentId } });
    if (sidOwner && sidOwner.id !== currentUser.id) {
      throw new AppError("This Student ID is already used by another account.", 409, [
        { field: "studentId", message: "This Student ID is already used by another account." }
      ]);
    }
  }

  let nextAvatarUrl = currentUser.avatarUrl;
  if (avatarFile) {
    const saved = await storage.saveBuffer({
      buffer: avatarFile.buffer,
      originalName: avatarFile.originalname,
      subdir: "avatars"
    });
    nextAvatarUrl = saved.url;
  }

  const updated = await prisma.user.update({
    where: { id: currentUser.id },
    data: {
      fullName: input.fullName,
      email: normalizedEmail,
      studentId: normalizedStudentId,
      college: input.college,
      department: input.department,
      year: input.year,
      mobile: input.mobile,
      state: input.state || currentUser.state,
      district: input.district || currentUser.district,
      city: input.city || currentUser.city,
      avatarColor: input.avatarColor || currentUser.avatarColor,
      avatarUrl: nextAvatarUrl
    }
  });

  if (avatarFile && currentUser.avatarUrl && currentUser.avatarUrl.startsWith("/uploads/")) {
    storage.deleteFile(currentUser.avatarUrl).catch(() => {});
  }

  return { user: sanitizeUser(updated) };
}

module.exports = {
  getUserProfile,
  updateMyProfile
};

