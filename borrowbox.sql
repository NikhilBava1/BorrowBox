-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Dec 20, 2026 at 09:51 AM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `borrowbox`
--

-- --------------------------------------------------------

--
-- Table structure for table `borrowrequest`
--

CREATE TABLE `borrowrequest` (
  `id` varchar(191) NOT NULL,
  `itemId` varchar(191) NOT NULL,
  `borrowerId` varchar(191) NOT NULL,
  `ownerId` varchar(191) NOT NULL,
  `startDate` datetime(3) NOT NULL,
  `expectedReturnDate` datetime(3) NOT NULL,
  `borrowDate` datetime(3) DEFAULT NULL,
  `dueDate` datetime(3) DEFAULT NULL,
  `actualReturnDate` datetime(3) DEFAULT NULL,
  `message` text DEFAULT NULL,
  `rejectionReason` text DEFAULT NULL,
  `borrowerReturnNote` text DEFAULT NULL,
  `returnConditionNote` text DEFAULT NULL,
  `status` enum('PENDING','APPROVED','REJECTED','CANCELLED','BORROWED','RETURN_REQUESTED','RETURNED','OVERDUE') NOT NULL DEFAULT 'PENDING',
  `dueSoonNotifiedAt` datetime(3) DEFAULT NULL,
  `overdueNotifiedAt` datetime(3) DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updatedAt` datetime(3) NOT NULL DEFAULT current_timestamp(3) ON UPDATE current_timestamp(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `borrowrequest`
--

INSERT INTO `borrowrequest` (`id`, `itemId`, `borrowerId`, `ownerId`, `startDate`, `expectedReturnDate`, `borrowDate`, `dueDate`, `actualReturnDate`, `message`, `rejectionReason`, `borrowerReturnNote`, `returnConditionNote`, `status`, `dueSoonNotifiedAt`, `overdueNotifiedAt`, `createdAt`, `updatedAt`) VALUES
('req_001', 'item_003', 'user_demo_001', 'user_owner_003', '2026-12-21 00:00:00.000', '2026-12-24 00:00:00.000', NULL, NULL, NULL, 'I need the laptop for a 3-day mini project submission. I will take care of it.', NULL, NULL, NULL, 'PENDING', NULL, NULL, '2026-12-19 00:00:00.000', '2026-12-20 14:16:15.909'),
('req_002', 'item_001', 'user_owner_002', 'user_owner_001', '2026-12-17 00:00:00.000', '2026-12-24 00:00:00.000', '2026-12-17 00:00:00.000', '2026-12-24 00:00:00.000', '2026-12-18 00:00:00.000', 'Could I borrow the calculator for my statistics assignment this week?', NULL, NULL, 'Returned clean with protective cover intact.', 'RETURNED', NULL, NULL, '2026-12-16 00:00:00.000', '2026-12-20 14:16:15.912'),
('req_003', 'item_005', 'user_owner_004', 'user_owner_001', '2026-12-14 00:00:00.000', '2026-12-16 00:00:00.000', NULL, NULL, NULL, 'Need the camera for a college fest coverage.', 'Item reserved for department seminar on those dates.', NULL, NULL, 'REJECTED', NULL, NULL, '2026-12-13 00:00:00.000', '2026-12-20 14:16:15.922'),
('req_004', 'item_009', 'user_demo_001', 'user_owner_001', '2026-12-02 00:00:00.000', '2026-12-09 00:00:00.000', '2026-12-02 00:00:00.000', '2026-12-09 00:00:00.000', '2026-12-08 00:00:00.000', 'Borrowed for MCA programming lab preparation.', NULL, NULL, 'Returned on time in excellent condition.', 'RETURNED', NULL, NULL, '2026-12-01 00:00:00.000', '2026-12-20 14:16:15.927'),
('req_005', 'item_006', 'user_owner_004', 'user_owner_002', '2026-11-25 00:00:00.000', '2026-12-02 00:00:00.000', '2026-11-25 00:00:00.000', '2026-12-02 00:00:00.000', '2026-12-01 00:00:00.000', 'Needed headphones for online classes.', NULL, NULL, 'Charging cable included, working properly.', 'RETURNED', NULL, NULL, '2026-11-24 00:00:00.000', '2026-12-20 14:16:15.936'),
('req_006', 'item_010', 'user_owner_003', 'user_owner_002', '2026-12-17 00:00:00.000', '2026-12-24 00:00:00.000', '2026-12-17 00:00:00.000', '2026-12-24 00:00:00.000', NULL, 'Need the lab coat for chemistry practical this week.', NULL, NULL, NULL, 'BORROWED', NULL, NULL, '2026-12-16 00:00:00.000', '2026-12-20 14:16:15.945');

-- --------------------------------------------------------

--
-- Table structure for table `borrowstatushistory`
--

CREATE TABLE `borrowstatushistory` (
  `id` varchar(191) NOT NULL,
  `borrowRequestId` varchar(191) NOT NULL,
  `fromStatus` enum('PENDING','APPROVED','REJECTED','CANCELLED','BORROWED','RETURN_REQUESTED','RETURNED','OVERDUE') DEFAULT NULL,
  `toStatus` enum('PENDING','APPROVED','REJECTED','CANCELLED','BORROWED','RETURN_REQUESTED','RETURNED','OVERDUE') NOT NULL,
  `changedById` varchar(191) DEFAULT NULL,
  `note` text DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `borrowstatushistory`
--

INSERT INTO `borrowstatushistory` (`id`, `borrowRequestId`, `fromStatus`, `toStatus`, `changedById`, `note`, `createdAt`) VALUES
('bsh_0a73e1236ade8c75657b', 'req_003', NULL, 'PENDING', 'user_owner_004', 'Borrow request submitted', '2026-12-13 00:00:00.000'),
('bsh_0ba6be21bde4c065b335', 'req_003', 'PENDING', 'REJECTED', 'user_owner_001', 'Item reserved for department seminar on those dates.', '2026-12-13 00:00:00.000'),
('bsh_307a5586f0cace61e2e8', 'req_002', 'RETURN_REQUESTED', 'RETURNED', 'user_owner_001', 'Returned clean with protective cover intact.', '2026-12-18 00:00:00.000'),
('bsh_3d0024153a8146e6ab32', 'req_005', 'BORROWED', 'RETURN_REQUESTED', 'user_owner_004', 'Borrower initiated return', '2026-12-01 00:00:00.000'),
('bsh_3ea85bb77a15c1f2c35c', 'req_002', 'APPROVED', 'BORROWED', 'user_owner_001', 'Pickup confirmed', '2026-12-17 00:00:00.000'),
('bsh_4b4104d98604a9aa1bd7', 'req_006', 'APPROVED', 'BORROWED', 'user_owner_002', 'Pickup confirmed', '2026-12-17 00:00:00.000'),
('bsh_4f2e9bc8f8a0880057b1', 'req_005', 'PENDING', 'APPROVED', 'user_owner_002', 'Approved by owner', '2026-11-25 00:00:00.000'),
('bsh_503afd4e806b3fa15de9', 'req_006', NULL, 'PENDING', 'user_owner_003', 'Borrow request submitted', '2026-12-16 00:00:00.000'),
('bsh_528af61d7e3cee09e77d', 'req_001', NULL, 'PENDING', 'user_demo_001', 'Borrow request submitted', '2026-12-19 00:00:00.000'),
('bsh_54bbd278f226c428e3e1', 'req_005', 'APPROVED', 'BORROWED', 'user_owner_002', 'Pickup confirmed', '2026-11-25 00:00:00.000'),
('bsh_5f65c5c0972d6eae88ec', 'req_002', 'BORROWED', 'RETURN_REQUESTED', 'user_owner_002', 'Borrower initiated return', '2026-12-18 00:00:00.000'),
('bsh_610d48fa9ddc58ef8461', 'req_004', 'PENDING', 'APPROVED', 'user_owner_001', 'Approved by owner', '2026-12-02 00:00:00.000'),
('bsh_612bed665764d9f437d6', 'req_004', 'BORROWED', 'RETURN_REQUESTED', 'user_demo_001', 'Borrower initiated return', '2026-12-08 00:00:00.000'),
('bsh_a7b4f6ca4fbbaae7810a', 'req_002', 'PENDING', 'APPROVED', 'user_owner_001', 'Approved by owner', '2026-12-17 00:00:00.000'),
('bsh_bba429ecf799aa0e474b', 'req_005', 'RETURN_REQUESTED', 'RETURNED', 'user_owner_002', 'Charging cable included, working properly.', '2026-12-01 00:00:00.000'),
('bsh_c4ffd21fb7e065d5e27f', 'req_005', NULL, 'PENDING', 'user_owner_004', 'Borrow request submitted', '2026-11-24 00:00:00.000'),
('bsh_c915bebbba6780123f50', 'req_002', NULL, 'PENDING', 'user_owner_002', 'Borrow request submitted', '2026-12-16 00:00:00.000'),
('bsh_ccdfca040549c7bec2b3', 'req_004', 'APPROVED', 'BORROWED', 'user_owner_001', 'Pickup confirmed', '2026-12-02 00:00:00.000'),
('bsh_d20b7be1e906f88b0cb6', 'req_006', 'PENDING', 'APPROVED', 'user_owner_002', 'Approved by owner', '2026-12-17 00:00:00.000'),
('bsh_ea3067219b4457b59c20', 'req_004', 'RETURN_REQUESTED', 'RETURNED', 'user_owner_001', 'Returned on time in excellent condition.', '2026-12-08 00:00:00.000'),
('bsh_fb28d1caac2d2564b1ec', 'req_004', NULL, 'PENDING', 'user_demo_001', 'Borrow request submitted', '2026-12-01 00:00:00.000');

-- --------------------------------------------------------

--
-- Table structure for table `item`
--

CREATE TABLE `item` (
  `id` varchar(191) NOT NULL,
  `ownerId` varchar(191) NOT NULL,
  `title` varchar(191) NOT NULL,
  `category` enum('BOOKS_AND_NOTES','ELECTRONICS','SPORTS_EQUIPMENT','ACADEMIC_TOOLS','PROJECT_MATERIALS','OTHER_ESSENTIALS') NOT NULL,
  `description` text NOT NULL,
  `condition` enum('NEW','GOOD','FAIR') NOT NULL,
  `availabilityStatus` enum('AVAILABLE','UNAVAILABLE','BORROWED') NOT NULL DEFAULT 'AVAILABLE',
  `availableFrom` datetime(3) NOT NULL,
  `availableUntil` datetime(3) NOT NULL,
  `preferredDuration` varchar(100) DEFAULT NULL,
  `maxBorrowDays` int(11) NOT NULL DEFAULT 7,
  `instructions` text DEFAULT NULL,
  `depositNotes` text DEFAULT NULL,
  `college` varchar(191) NOT NULL,
  `viewCount` int(11) NOT NULL DEFAULT 0,
  `requestCount` int(11) NOT NULL DEFAULT 0,
  `rating` double NOT NULL DEFAULT 0,
  `reviewCount` int(11) NOT NULL DEFAULT 0,
  `deletedAt` datetime(3) DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updatedAt` datetime(3) NOT NULL DEFAULT current_timestamp(3) ON UPDATE current_timestamp(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `item`
--

INSERT INTO `item` (`id`, `ownerId`, `title`, `category`, `description`, `condition`, `availabilityStatus`, `availableFrom`, `availableUntil`, `preferredDuration`, `maxBorrowDays`, `instructions`, `depositNotes`, `college`, `viewCount`, `requestCount`, `rating`, `reviewCount`, `deletedAt`, `createdAt`, `updatedAt`) VALUES
('item_001', 'user_owner_001', 'Scientific Calculator', 'ACADEMIC_TOOLS', 'Casio fx-991ES Plus calculator suitable for engineering mathematics, physics and statistics courses.', 'GOOD', 'AVAILABLE', '2026-12-10 00:00:00.000', '2027-02-03 00:00:00.000', '7 days', 7, 'Please return before practical exams and keep the protective cover with the calculator.', NULL, 'Demo Institute of Technology', 24, 4, 0, 0, NULL, '2026-12-12 00:00:00.000', '2026-12-20 14:16:15.856'),
('item_002', 'user_owner_002', 'Engineering Mathematics Book', 'BOOKS_AND_NOTES', 'Complete reference book with solved examples for calculus, differential equations and linear algebra.', 'GOOD', 'AVAILABLE', '2026-12-05 00:00:00.000', '2027-02-18 00:00:00.000', '10 days', 10, 'Handle pages carefully and return notes separately if you add any.', NULL, 'Demo Institute of Technology', 38, 7, 0, 0, NULL, '2026-12-08 00:00:00.000', '2026-12-20 14:16:15.861'),
('item_003', 'user_owner_003', 'Laptop', 'ELECTRONICS', '16GB RAM laptop with charger, mouse and basic software installed. Ideal for presentations and coding labs.', 'GOOD', 'AVAILABLE', '2026-12-15 00:00:00.000', '2027-01-19 00:00:00.000', '3 days', 3, 'A refundable deposit may be requested for long-duration project work.', 'College ID card verification at pickup.', 'Demo Institute of Technology', 54, 11, 0, 0, NULL, '2026-12-16 00:00:00.000', '2026-12-20 14:16:15.867'),
('item_004', 'user_owner_004', 'Cricket Bat', 'SPORTS_EQUIPMENT', 'English willow cricket bat with grip and cover. Suitable for college matches and practice sessions.', 'FAIR', 'AVAILABLE', '2026-11-30 00:00:00.000', '2027-01-29 00:00:00.000', '5 days', 5, 'Return after matches and clean the blade before handover.', NULL, 'Demo Institute of Technology', 19, 5, 0, 0, NULL, '2026-12-02 00:00:00.000', '2026-12-20 14:16:15.871'),
('item_005', 'user_owner_001', 'Digital Camera', 'ELECTRONICS', 'Compact digital camera with memory card, charger and carrying pouch for events and projects.', 'NEW', 'AVAILABLE', '2026-12-17 00:00:00.000', '2027-01-14 00:00:00.000', '2 days', 2, 'Please do not change camera settings permanently and return all accessories.', 'Student ID copy during event usage.', 'Demo Institute of Technology', 41, 8, 0, 0, NULL, '2026-12-18 00:00:00.000', '2026-12-20 14:16:15.875'),
('item_006', 'user_owner_002', 'Headphones', 'ELECTRONICS', 'Wireless over-ear headphones with good battery life for online classes and library study sessions.', 'GOOD', 'AVAILABLE', '2026-12-08 00:00:00.000', '2027-02-08 00:00:00.000', '7 days', 7, 'Keep volume at moderate levels and return the charging cable.', NULL, 'Demo Institute of Technology', 29, 6, 0, 0, NULL, '2026-12-10 00:00:00.000', '2026-12-20 14:16:15.879'),
('item_007', 'user_owner_003', 'Tennis Racket', 'SPORTS_EQUIPMENT', 'Lightweight tennis racket with grip and cover, suitable for beginners and college tournaments.', 'GOOD', 'AVAILABLE', '2026-12-13 00:00:00.000', '2027-01-24 00:00:00.000', '4 days', 4, 'Use the cover when not playing and avoid exposing the frame to extreme heat.', NULL, 'Demo Institute of Technology', 15, 3, 0, 0, NULL, '2026-12-14 00:00:00.000', '2026-12-20 14:16:15.883'),
('item_008', 'user_owner_004', 'Umbrella', 'OTHER_ESSENTIALS', 'Large automatic umbrella suitable for monsoon season and daily campus travel.', 'GOOD', 'AVAILABLE', '2026-12-19 00:00:00.000', '2027-01-09 00:00:00.000', '1 day', 3, 'Return dry and fold properly after use.', NULL, 'Demo Institute of Technology', 11, 2, 0, 0, NULL, '2026-12-19 00:00:00.000', '2026-12-20 14:16:15.886'),
('item_009', 'user_owner_001', 'Programming Book', 'BOOKS_AND_NOTES', 'Python and data structures reference book with practice exercises and project ideas.', 'NEW', 'AVAILABLE', '2026-12-11 00:00:00.000', '2027-02-13 00:00:00.000', '14 days', 14, 'You may write pencil notes but please erase them before returning.', NULL, 'Demo Institute of Technology', 47, 9, 0, 0, NULL, '2026-12-13 00:00:00.000', '2026-12-20 14:16:15.890'),
('item_010', 'user_owner_002', 'Lab Coat', 'ACADEMIC_TOOLS', 'Clean lab coat in medium size for chemistry and physics practical sessions.', 'GOOD', 'BORROWED', '2026-12-06 00:00:00.000', '2027-01-31 00:00:00.000', '3 days', 7, 'Return immediately after lab hours and report any chemical stains.', NULL, 'Demo Institute of Technology', 22, 4, 0, 0, NULL, '2026-12-09 00:00:00.000', '2026-12-20 14:16:15.894'),
('item_011', 'user_owner_003', 'Project Development Kit', 'PROJECT_MATERIALS', 'Electronics project kit with breadboard, sensors, jumper wires and basic modules.', 'GOOD', 'AVAILABLE', '2026-12-14 00:00:00.000', '2027-01-17 00:00:00.000', '10 days', 10, 'Return all modules and cables; missing parts will be charged at actual cost.', NULL, 'Demo Institute of Technology', 33, 6, 0, 0, NULL, '2026-12-15 00:00:00.000', '2026-12-20 14:16:15.898'),
('item_012', 'user_owner_004', 'Drawing Instruments', 'ACADEMIC_TOOLS', 'Geometry box, compass, scales, protractor and sketch pencils for architecture and design work.', 'FAIR', 'AVAILABLE', '2026-12-16 00:00:00.000', '2027-01-22 00:00:00.000', '7 days', 7, 'Keep instruments in the box and return before studio submissions.', NULL, 'Demo Institute of Technology', 18, 3, 0, 0, NULL, '2026-12-17 00:00:00.000', '2026-12-20 14:16:15.902'),
('item_013', 'user_demo_001', 'Portable Bluetooth Speaker', 'ELECTRONICS', 'Compact Bluetooth speaker with 12-hour battery life, suitable for hostel study sessions and small events.', 'GOOD', 'AVAILABLE', '2026-12-18 00:00:00.000', '2027-01-29 00:00:00.000', '5 days', 5, 'Return with the charging cable and keep volume at a considerate level.', NULL, 'Demo Institute of Technology', 12, 0, 0, 0, NULL, '2026-12-19 00:00:00.000', '2026-12-20 14:16:15.906');

-- --------------------------------------------------------

--
-- Table structure for table `itemimage`
--

CREATE TABLE `itemimage` (
  `id` varchar(191) NOT NULL,
  `itemId` varchar(191) NOT NULL,
  `url` varchar(500) NOT NULL,
  `storageKey` varchar(500) DEFAULT NULL,
  `isPrimary` tinyint(1) NOT NULL DEFAULT 0,
  `sortOrder` int(11) NOT NULL DEFAULT 0,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `itemimage`
--

INSERT INTO `itemimage` (`id`, `itemId`, `url`, `storageKey`, `isPrimary`, `sortOrder`, `createdAt`) VALUES
('img_013bd1337c14dfb391a5', 'item_008', 'assets/images/items/umbrella.svg', NULL, 1, 0, '2026-12-20 14:16:15.888'),
('img_0fc275a49a6f4aed9d17', 'item_006', 'assets/images/items/headphones.svg', NULL, 1, 0, '2026-12-20 14:16:15.880'),
('img_1bcb61d4b759b512867f', 'item_003', 'assets/images/items/laptop.svg', NULL, 1, 0, '2026-12-20 14:16:15.868'),
('img_1f8a5661920ddd879d1f', 'item_009', 'assets/images/items/programming-book.svg', NULL, 1, 0, '2026-12-20 14:16:15.892'),
('img_4c19bf413552efd1afad', 'item_007', 'assets/images/items/tennis-racket.svg', NULL, 1, 0, '2026-12-20 14:16:15.884'),
('img_5cbea66a884c11eae1c6', 'item_011', 'assets/images/items/project-kit.svg', NULL, 1, 0, '2026-12-20 14:16:15.899'),
('img_6a6ba3e0cdfe6c961458', 'item_010', 'assets/images/items/lab-coat.svg', NULL, 1, 0, '2026-12-20 14:16:15.896'),
('img_a3b9b0db6762829b1bcc', 'item_004', 'assets/images/items/cricket-bat.svg', NULL, 1, 0, '2026-12-20 14:16:15.872'),
('img_a8b373045b7924258c06', 'item_002', 'assets/images/items/engineering-mathematics-book.svg', NULL, 1, 0, '2026-12-20 14:16:15.863'),
('img_ac254dc02ad6a30901c3', 'item_001', 'assets/images/items/scientific-calculator.svg', NULL, 1, 0, '2026-12-20 14:16:15.859'),
('img_b1b8e2870edc98a5a7aa', 'item_013', 'assets/images/item-placeholder.svg', NULL, 1, 0, '2026-12-20 14:16:15.907'),
('img_eb5e41ab2764d98e4e12', 'item_012', 'assets/images/items/drawing-instruments.svg', NULL, 1, 0, '2026-12-20 14:16:15.903'),
('img_f5c31f3c772ce2888449', 'item_005', 'assets/images/items/digital-camera.svg', NULL, 1, 0, '2026-12-20 14:16:15.877');

-- --------------------------------------------------------

--
-- Table structure for table `notification`
--

CREATE TABLE `notification` (
  `id` varchar(191) NOT NULL,
  `userId` varchar(191) NOT NULL,
  `type` enum('NEW_REQUEST','REQUEST_APPROVED','REQUEST_REJECTED','REQUEST_CANCELLED','PICKUP_CONFIRMED','RETURN_REQUESTED','RETURN_CONFIRMED','DUE_SOON','OVERDUE','NEW_REVIEW') NOT NULL,
  `title` varchar(191) NOT NULL,
  `message` text NOT NULL,
  `link` varchar(500) DEFAULT NULL,
  `isRead` tinyint(1) NOT NULL DEFAULT 0,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `notification`
--

INSERT INTO `notification` (`id`, `userId`, `type`, `title`, `message`, `link`, `isRead`, `createdAt`) VALUES
('notif_d86df88ee587e296137b', 'user_demo_001', 'NEW_REVIEW', 'New 5-Star Review', 'Priya Nair left you a 5-star review for Programming Book.', 'reviews.html', 0, '2026-12-20 14:16:15.954'),
('notif_f01f91dde32e8b739ad5', 'user_owner_003', 'NEW_REQUEST', 'New Borrow Request', 'Roshani Mali requested to borrow your Laptop.', 'requests.html', 0, '2026-12-20 14:16:15.954');

-- --------------------------------------------------------

--
-- Table structure for table `passwordresettoken`
--

CREATE TABLE `passwordresettoken` (
  `id` varchar(191) NOT NULL,
  `userId` varchar(191) NOT NULL,
  `tokenHash` varchar(191) NOT NULL,
  `expiresAt` datetime(3) NOT NULL,
  `usedAt` datetime(3) DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `refreshtoken`
--

CREATE TABLE `refreshtoken` (
  `id` varchar(191) NOT NULL,
  `userId` varchar(191) NOT NULL,
  `tokenHash` varchar(191) NOT NULL,
  `expiresAt` datetime(3) NOT NULL,
  `revokedAt` datetime(3) DEFAULT NULL,
  `replacedByTokenHash` varchar(191) DEFAULT NULL,
  `userAgent` varchar(255) DEFAULT NULL,
  `ipAddress` varchar(64) DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `review`
--

CREATE TABLE `review` (
  `id` varchar(191) NOT NULL,
  `borrowRequestId` varchar(191) NOT NULL,
  `itemId` varchar(191) NOT NULL,
  `reviewerId` varchar(191) NOT NULL,
  `reviewedUserId` varchar(191) NOT NULL,
  `rating` int(11) NOT NULL,
  `comment` text NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updatedAt` datetime(3) NOT NULL DEFAULT current_timestamp(3) ON UPDATE current_timestamp(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `review`
--

INSERT INTO `review` (`id`, `borrowRequestId`, `itemId`, `reviewerId`, `reviewedUserId`, `rating`, `comment`, `createdAt`, `updatedAt`) VALUES
('review_001', 'req_004', 'item_009', 'user_owner_001', 'user_demo_001', 5, 'Returned the programming book on time and kept it in excellent condition.', '2026-12-08 00:00:00.000', '2026-12-20 14:16:15.950'),
('review_002', 'req_005', 'item_006', 'user_owner_002', 'user_owner_004', 4, 'Good communication and smooth return process.', '2026-12-01 00:00:00.000', '2026-12-20 14:16:15.950');

-- --------------------------------------------------------

--
-- Table structure for table `user`
--

CREATE TABLE `user` (
  `id` varchar(191) NOT NULL,
  `fullName` varchar(191) NOT NULL,
  `studentId` varchar(191) NOT NULL,
  `email` varchar(191) NOT NULL,
  `passwordHash` varchar(255) NOT NULL,
  `college` varchar(191) NOT NULL,
  `department` varchar(191) NOT NULL,
  `year` varchar(64) NOT NULL,
  `mobile` varchar(32) NOT NULL,
  `state` varchar(120) NOT NULL,
  `district` varchar(120) NOT NULL,
  `city` varchar(120) NOT NULL,
  `avatarUrl` varchar(500) DEFAULT NULL,
  `avatarColor` varchar(32) NOT NULL DEFAULT '#3B82F6',
  `role` enum('STUDENT','ADMIN') NOT NULL DEFAULT 'STUDENT',
  `isActive` tinyint(1) NOT NULL DEFAULT 1,
  `rating` double NOT NULL DEFAULT 0,
  `reviewCount` int(11) NOT NULL DEFAULT 0,
  `reliabilityScore` double NOT NULL DEFAULT 100,
  `deletedAt` datetime(3) DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updatedAt` datetime(3) NOT NULL DEFAULT current_timestamp(3) ON UPDATE current_timestamp(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `user`
--

INSERT INTO `user` (`id`, `fullName`, `studentId`, `email`, `passwordHash`, `college`, `department`, `year`, `mobile`, `state`, `district`, `city`, `avatarUrl`, `avatarColor`, `role`, `isActive`, `rating`, `reviewCount`, `reliabilityScore`, `deletedAt`, `createdAt`, `updatedAt`) VALUES
('user_admin_001', 'Campus Admin', 'ADMIN2026001', 'admin@borrowbox.edu', '$2b$10$z6P9nfFZjl21NFargONse.wexObO3HNvf89oPAULvA6FIpYMfUx8C', 'Demo Institute of Technology', 'Administration', 'Postgraduate', '9800000001', 'Maharashtra', 'Pune', 'Pune', NULL, '#0EA5E9', 'ADMIN', 1, 5, 0, 100, NULL, '2026-06-23 00:00:00.000', '2026-12-20 14:16:15.848'),
('user_demo_001', 'Roshani Mali', 'MCA2023001', 'demo@borrowbox.edu', '$2b$10$rRELiGs.LNI1kW3i166vOOE5HIL6KZMHps68eRfH/cfbONI2QvWd6', 'Demo Institute of Technology', 'Master of Computer Applications', '2nd Year', '9876543210', 'Maharashtra', 'Pune', 'Pune', NULL, '#3B82F6', 'STUDENT', 1, 5, 1, 100, NULL, '2026-08-22 00:00:00.000', '2026-12-20 14:16:15.778'),
('user_owner_001', 'Priya Nair', 'BTECH2022001', 'priya.nair@borrowbox.edu', '$2b$10$FtOHNhUjSBAgZi7RO9zTAOvtncdFX9sCSuR8f1ocwbBV6cnoLICtG', 'Demo Institute of Technology', 'Computer Science', '3rd Year', '9812345670', 'Kerala', 'Ernakulam', 'Kochi', NULL, '#16A34A', 'STUDENT', 1, 4.9, 0, 100, NULL, '2026-07-13 00:00:00.000', '2026-12-20 14:16:15.837'),
('user_owner_002', 'Rohan Mehta', 'BTECH2021008', 'rohan.mehta@borrowbox.edu', '$2b$10$FtOHNhUjSBAgZi7RO9zTAOvtncdFX9sCSuR8f1ocwbBV6cnoLICtG', 'Demo Institute of Technology', 'Electronics & Communication', '4th Year', '9823456781', 'Gujarat', 'Ahmedabad', 'Ahmedabad', NULL, '#F59E0B', 'STUDENT', 1, 4.7, 0, 100, NULL, '2026-08-02 00:00:00.000', '2026-12-20 14:16:15.839'),
('user_owner_003', 'Sneha Kulkarni', 'BTECH2023004', 'sneha.k@borrowbox.edu', '$2b$10$FtOHNhUjSBAgZi7RO9zTAOvtncdFX9sCSuR8f1ocwbBV6cnoLICtG', 'Demo Institute of Technology', 'Mechanical Engineering', '2nd Year', '9834567892', 'Maharashtra', 'Pune', 'Pune', NULL, '#DC2626', 'STUDENT', 1, 4.6, 0, 100, NULL, '2026-09-01 00:00:00.000', '2026-12-20 14:16:15.844'),
('user_owner_004', 'Kabir Verma', 'BTECH2022007', 'kabir.verma@borrowbox.edu', '$2b$10$FtOHNhUjSBAgZi7RO9zTAOvtncdFX9sCSuR8f1ocwbBV6cnoLICtG', 'Demo Institute of Technology', 'Civil Engineering', '3rd Year', '9845678903', 'Karnataka', 'Bengaluru Urban', 'Bengaluru', NULL, '#8B5CF6', 'STUDENT', 1, 4, 1, 95, NULL, '2026-09-16 00:00:00.000', '2026-12-20 14:16:15.846');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `borrowrequest`
--
ALTER TABLE `borrowrequest`
  ADD PRIMARY KEY (`id`),
  ADD KEY `BorrowRequest_item_status_dates_idx` (`itemId`,`status`,`startDate`,`expectedReturnDate`),
  ADD KEY `BorrowRequest_borrowerId_status_idx` (`borrowerId`,`status`),
  ADD KEY `BorrowRequest_ownerId_status_idx` (`ownerId`,`status`),
  ADD KEY `BorrowRequest_status_dueDate_idx` (`status`,`dueDate`);

--
-- Indexes for table `borrowstatushistory`
--
ALTER TABLE `borrowstatushistory`
  ADD PRIMARY KEY (`id`),
  ADD KEY `BorrowStatusHistory_req_created_idx` (`borrowRequestId`,`createdAt`),
  ADD KEY `BorrowStatusHistory_user_fkey` (`changedById`);

--
-- Indexes for table `item`
--
ALTER TABLE `item`
  ADD PRIMARY KEY (`id`),
  ADD KEY `Item_ownerId_idx` (`ownerId`),
  ADD KEY `Item_category_idx` (`category`),
  ADD KEY `Item_availabilityStatus_idx` (`availabilityStatus`),
  ADD KEY `Item_condition_idx` (`condition`),
  ADD KEY `Item_college_idx` (`college`),
  ADD KEY `Item_deletedAt_createdAt_idx` (`deletedAt`,`createdAt`),
  ADD KEY `Item_title_idx` (`title`);

--
-- Indexes for table `itemimage`
--
ALTER TABLE `itemimage`
  ADD PRIMARY KEY (`id`),
  ADD KEY `ItemImage_itemId_idx` (`itemId`);

--
-- Indexes for table `notification`
--
ALTER TABLE `notification`
  ADD PRIMARY KEY (`id`),
  ADD KEY `Notification_user_read_created_idx` (`userId`,`isRead`,`createdAt`);

--
-- Indexes for table `passwordresettoken`
--
ALTER TABLE `passwordresettoken`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `PasswordResetToken_tokenHash_key` (`tokenHash`),
  ADD KEY `PasswordResetToken_userId_idx` (`userId`),
  ADD KEY `PasswordResetToken_expiresAt_idx` (`expiresAt`);

--
-- Indexes for table `refreshtoken`
--
ALTER TABLE `refreshtoken`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `RefreshToken_tokenHash_key` (`tokenHash`),
  ADD KEY `RefreshToken_userId_idx` (`userId`),
  ADD KEY `RefreshToken_expiresAt_idx` (`expiresAt`);

--
-- Indexes for table `review`
--
ALTER TABLE `review`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `Review_borrowRequestId_reviewerId_key` (`borrowRequestId`,`reviewerId`),
  ADD KEY `Review_reviewedUserId_idx` (`reviewedUserId`),
  ADD KEY `Review_itemId_idx` (`itemId`),
  ADD KEY `Review_reviewerId_fkey` (`reviewerId`);

--
-- Indexes for table `user`
--
ALTER TABLE `user`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `User_studentId_key` (`studentId`),
  ADD UNIQUE KEY `User_email_key` (`email`),
  ADD KEY `User_college_idx` (`college`),
  ADD KEY `User_isActive_deletedAt_idx` (`isActive`,`deletedAt`);

--
-- Constraints for dumped tables
--

--
-- Constraints for table `borrowrequest`
--
ALTER TABLE `borrowrequest`
  ADD CONSTRAINT `BorrowRequest_borrowerId_fkey` FOREIGN KEY (`borrowerId`) REFERENCES `user` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `BorrowRequest_itemId_fkey` FOREIGN KEY (`itemId`) REFERENCES `item` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `BorrowRequest_ownerId_fkey` FOREIGN KEY (`ownerId`) REFERENCES `user` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `borrowstatushistory`
--
ALTER TABLE `borrowstatushistory`
  ADD CONSTRAINT `BorrowStatusHistory_req_fkey` FOREIGN KEY (`borrowRequestId`) REFERENCES `borrowrequest` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `BorrowStatusHistory_user_fkey` FOREIGN KEY (`changedById`) REFERENCES `user` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;

--
-- Constraints for table `item`
--
ALTER TABLE `item`
  ADD CONSTRAINT `Item_ownerId_fkey` FOREIGN KEY (`ownerId`) REFERENCES `user` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `itemimage`
--
ALTER TABLE `itemimage`
  ADD CONSTRAINT `ItemImage_itemId_fkey` FOREIGN KEY (`itemId`) REFERENCES `item` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `notification`
--
ALTER TABLE `notification`
  ADD CONSTRAINT `Notification_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `passwordresettoken`
--
ALTER TABLE `passwordresettoken`
  ADD CONSTRAINT `PasswordResetToken_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `refreshtoken`
--
ALTER TABLE `refreshtoken`
  ADD CONSTRAINT `RefreshToken_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `review`
--
ALTER TABLE `review`
  ADD CONSTRAINT `Review_borrowRequestId_fkey` FOREIGN KEY (`borrowRequestId`) REFERENCES `borrowrequest` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `Review_itemId_fkey` FOREIGN KEY (`itemId`) REFERENCES `item` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `Review_reviewedUserId_fkey` FOREIGN KEY (`reviewedUserId`) REFERENCES `user` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `Review_reviewerId_fkey` FOREIGN KEY (`reviewerId`) REFERENCES `user` (`id`) ON UPDATE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
