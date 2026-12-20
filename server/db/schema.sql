-- BorrowBox MySQL 8 / MariaDB Schema

CREATE TABLE IF NOT EXISTS `User` (
  `id` VARCHAR(191) NOT NULL,
  `fullName` VARCHAR(191) NOT NULL,
  `studentId` VARCHAR(191) NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `passwordHash` VARCHAR(255) NOT NULL,
  `college` VARCHAR(191) NOT NULL,
  `department` VARCHAR(191) NOT NULL,
  `year` VARCHAR(64) NOT NULL,
  `mobile` VARCHAR(32) NOT NULL,
  `state` VARCHAR(120) NOT NULL,
  `district` VARCHAR(120) NOT NULL,
  `city` VARCHAR(120) NOT NULL,
  `avatarUrl` VARCHAR(500) NULL,
  `avatarColor` VARCHAR(32) NOT NULL DEFAULT '#3B82F6',
  `role` ENUM('STUDENT', 'ADMIN') NOT NULL DEFAULT 'STUDENT',
  `isActive` TINYINT(1) NOT NULL DEFAULT 1,
  `rating` DOUBLE NOT NULL DEFAULT 0,
  `reviewCount` INT NOT NULL DEFAULT 0,
  `reliabilityScore` DOUBLE NOT NULL DEFAULT 100,
  `deletedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `User_studentId_key` (`studentId`),
  UNIQUE KEY `User_email_key` (`email`),
  KEY `User_college_idx` (`college`),
  KEY `User_isActive_deletedAt_idx` (`isActive`, `deletedAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Item` (
  `id` VARCHAR(191) NOT NULL,
  `ownerId` VARCHAR(191) NOT NULL,
  `title` VARCHAR(191) NOT NULL,
  `category` ENUM(
    'BOOKS_AND_NOTES',
    'ELECTRONICS',
    'SPORTS_EQUIPMENT',
    'ACADEMIC_TOOLS',
    'PROJECT_MATERIALS',
    'OTHER_ESSENTIALS'
  ) NOT NULL,
  `description` TEXT NOT NULL,
  `condition` ENUM('NEW', 'GOOD', 'FAIR') NOT NULL,
  `availabilityStatus` ENUM('AVAILABLE', 'UNAVAILABLE', 'BORROWED') NOT NULL DEFAULT 'AVAILABLE',
  `availableFrom` DATETIME(3) NOT NULL,
  `availableUntil` DATETIME(3) NOT NULL,
  `preferredDuration` VARCHAR(100) NULL,
  `maxBorrowDays` INT NOT NULL DEFAULT 7,
  `instructions` TEXT NULL,
  `depositNotes` TEXT NULL,
  `college` VARCHAR(191) NOT NULL,
  `viewCount` INT NOT NULL DEFAULT 0,
  `requestCount` INT NOT NULL DEFAULT 0,
  `rating` DOUBLE NOT NULL DEFAULT 0,
  `reviewCount` INT NOT NULL DEFAULT 0,
  `deletedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `Item_ownerId_idx` (`ownerId`),
  KEY `Item_category_idx` (`category`),
  KEY `Item_availabilityStatus_idx` (`availabilityStatus`),
  KEY `Item_condition_idx` (`condition`),
  KEY `Item_college_idx` (`college`),
  KEY `Item_deletedAt_createdAt_idx` (`deletedAt`, `createdAt`),
  KEY `Item_title_idx` (`title`),
  CONSTRAINT `Item_ownerId_fkey` FOREIGN KEY (`ownerId`) REFERENCES `User` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ItemImage` (
  `id` VARCHAR(191) NOT NULL,
  `itemId` VARCHAR(191) NOT NULL,
  `url` VARCHAR(500) NOT NULL,
  `storageKey` VARCHAR(500) NULL,
  `isPrimary` TINYINT(1) NOT NULL DEFAULT 0,
  `sortOrder` INT NOT NULL DEFAULT 0,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `ItemImage_itemId_idx` (`itemId`),
  CONSTRAINT `ItemImage_itemId_fkey` FOREIGN KEY (`itemId`) REFERENCES `Item` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `BorrowRequest` (
  `id` VARCHAR(191) NOT NULL,
  `itemId` VARCHAR(191) NOT NULL,
  `borrowerId` VARCHAR(191) NOT NULL,
  `ownerId` VARCHAR(191) NOT NULL,
  `startDate` DATETIME(3) NOT NULL,
  `expectedReturnDate` DATETIME(3) NOT NULL,
  `borrowDate` DATETIME(3) NULL,
  `dueDate` DATETIME(3) NULL,
  `actualReturnDate` DATETIME(3) NULL,
  `message` TEXT NULL,
  `rejectionReason` TEXT NULL,
  `borrowerReturnNote` TEXT NULL,
  `returnConditionNote` TEXT NULL,
  `status` ENUM(
    'PENDING',
    'APPROVED',
    'REJECTED',
    'CANCELLED',
    'BORROWED',
    'RETURN_REQUESTED',
    'RETURNED',
    'OVERDUE'
  ) NOT NULL DEFAULT 'PENDING',
  `dueSoonNotifiedAt` DATETIME(3) NULL,
  `overdueNotifiedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `BorrowRequest_item_status_dates_idx` (`itemId`, `status`, `startDate`, `expectedReturnDate`),
  KEY `BorrowRequest_borrowerId_status_idx` (`borrowerId`, `status`),
  KEY `BorrowRequest_ownerId_status_idx` (`ownerId`, `status`),
  KEY `BorrowRequest_status_dueDate_idx` (`status`, `dueDate`),
  CONSTRAINT `BorrowRequest_itemId_fkey` FOREIGN KEY (`itemId`) REFERENCES `Item` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `BorrowRequest_borrowerId_fkey` FOREIGN KEY (`borrowerId`) REFERENCES `User` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `BorrowRequest_ownerId_fkey` FOREIGN KEY (`ownerId`) REFERENCES `User` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `BorrowStatusHistory` (
  `id` VARCHAR(191) NOT NULL,
  `borrowRequestId` VARCHAR(191) NOT NULL,
  `fromStatus` ENUM(
    'PENDING',
    'APPROVED',
    'REJECTED',
    'CANCELLED',
    'BORROWED',
    'RETURN_REQUESTED',
    'RETURNED',
    'OVERDUE'
  ) NULL,
  `toStatus` ENUM(
    'PENDING',
    'APPROVED',
    'REJECTED',
    'CANCELLED',
    'BORROWED',
    'RETURN_REQUESTED',
    'RETURNED',
    'OVERDUE'
  ) NOT NULL,
  `changedById` VARCHAR(191) NULL,
  `note` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `BorrowStatusHistory_req_created_idx` (`borrowRequestId`, `createdAt`),
  CONSTRAINT `BorrowStatusHistory_req_fkey` FOREIGN KEY (`borrowRequestId`) REFERENCES `BorrowRequest` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `BorrowStatusHistory_user_fkey` FOREIGN KEY (`changedById`) REFERENCES `User` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Review` (
  `id` VARCHAR(191) NOT NULL,
  `borrowRequestId` VARCHAR(191) NOT NULL,
  `itemId` VARCHAR(191) NOT NULL,
  `reviewerId` VARCHAR(191) NOT NULL,
  `reviewedUserId` VARCHAR(191) NOT NULL,
  `rating` INT NOT NULL,
  `comment` TEXT NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `Review_borrowRequestId_reviewerId_key` (`borrowRequestId`, `reviewerId`),
  KEY `Review_reviewedUserId_idx` (`reviewedUserId`),
  KEY `Review_itemId_idx` (`itemId`),
  CONSTRAINT `Review_borrowRequestId_fkey` FOREIGN KEY (`borrowRequestId`) REFERENCES `BorrowRequest` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `Review_itemId_fkey` FOREIGN KEY (`itemId`) REFERENCES `Item` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `Review_reviewerId_fkey` FOREIGN KEY (`reviewerId`) REFERENCES `User` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `Review_reviewedUserId_fkey` FOREIGN KEY (`reviewedUserId`) REFERENCES `User` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Notification` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `type` ENUM(
    'NEW_REQUEST',
    'REQUEST_APPROVED',
    'REQUEST_REJECTED',
    'REQUEST_CANCELLED',
    'PICKUP_CONFIRMED',
    'RETURN_REQUESTED',
    'RETURN_CONFIRMED',
    'DUE_SOON',
    'OVERDUE',
    'NEW_REVIEW'
  ) NOT NULL,
  `title` VARCHAR(191) NOT NULL,
  `message` TEXT NOT NULL,
  `link` VARCHAR(500) NULL,
  `isRead` TINYINT(1) NOT NULL DEFAULT 0,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `Notification_user_read_created_idx` (`userId`, `isRead`, `createdAt`),
  CONSTRAINT `Notification_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `RefreshToken` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `tokenHash` VARCHAR(191) NOT NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  `revokedAt` DATETIME(3) NULL,
  `replacedByTokenHash` VARCHAR(191) NULL,
  `userAgent` VARCHAR(255) NULL,
  `ipAddress` VARCHAR(64) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `RefreshToken_tokenHash_key` (`tokenHash`),
  KEY `RefreshToken_userId_idx` (`userId`),
  KEY `RefreshToken_expiresAt_idx` (`expiresAt`),
  CONSTRAINT `RefreshToken_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `PasswordResetToken` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `tokenHash` VARCHAR(191) NOT NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  `usedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `PasswordResetToken_tokenHash_key` (`tokenHash`),
  KEY `PasswordResetToken_userId_idx` (`userId`),
  KEY `PasswordResetToken_expiresAt_idx` (`expiresAt`),
  CONSTRAINT `PasswordResetToken_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
