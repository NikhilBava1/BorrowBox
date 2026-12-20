require("dotenv").config();
const bcrypt = require("bcrypt");
const db = require("../src/config/db");
const { generateId } = require("../src/utils/id");

function dateOffset(days) {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + days);
  return date;
}

async function main() {
  const demoPasswordHash = await bcrypt.hash("Demo@123", 10);
  const studentPasswordHash = await bcrypt.hash("Student@123", 10);
  const adminPasswordHash = await bcrypt.hash("Admin@123", 10);

  const usersSeed = [
    {
      id: "user_demo_001",
      fullName: "Roshani Mali",
      email: "demo@borrowbox.edu",
      passwordHash: demoPasswordHash,
      studentId: "MCA2023001",
      college: "Demo Institute of Technology",
      department: "Master of Computer Applications",
      year: "2nd Year",
      mobile: "9876543210",
      state: "Maharashtra",
      district: "Pune",
      city: "Pune",
      avatarColor: "#3B82F6",
      role: "STUDENT",
      rating: 5.0,
      reviewCount: 1,
      reliabilityScore: 100,
      createdAt: dateOffset(-120)
    },
    {
      id: "user_owner_001",
      fullName: "Priya Nair",
      email: "priya.nair@borrowbox.edu",
      passwordHash: studentPasswordHash,
      studentId: "BTECH2022001",
      college: "Demo Institute of Technology",
      department: "Computer Science",
      year: "3rd Year",
      mobile: "9812345670",
      state: "Kerala",
      district: "Ernakulam",
      city: "Kochi",
      avatarColor: "#16A34A",
      role: "STUDENT",
      rating: 4.9,
      reviewCount: 0,
      reliabilityScore: 100,
      createdAt: dateOffset(-160)
    },
    {
      id: "user_owner_002",
      fullName: "Rohan Mehta",
      email: "rohan.mehta@borrowbox.edu",
      passwordHash: studentPasswordHash,
      studentId: "BTECH2021008",
      college: "Demo Institute of Technology",
      department: "Electronics & Communication",
      year: "4th Year",
      mobile: "9823456781",
      state: "Gujarat",
      district: "Ahmedabad",
      city: "Ahmedabad",
      avatarColor: "#F59E0B",
      role: "STUDENT",
      rating: 4.7,
      reviewCount: 0,
      reliabilityScore: 100,
      createdAt: dateOffset(-140)
    },
    {
      id: "user_owner_003",
      fullName: "Sneha Kulkarni",
      email: "sneha.k@borrowbox.edu",
      passwordHash: studentPasswordHash,
      studentId: "BTECH2023004",
      college: "Demo Institute of Technology",
      department: "Mechanical Engineering",
      year: "2nd Year",
      mobile: "9834567892",
      state: "Maharashtra",
      district: "Pune",
      city: "Pune",
      avatarColor: "#DC2626",
      role: "STUDENT",
      rating: 4.6,
      reviewCount: 0,
      reliabilityScore: 100,
      createdAt: dateOffset(-110)
    },
    {
      id: "user_owner_004",
      fullName: "Kabir Verma",
      email: "kabir.verma@borrowbox.edu",
      passwordHash: studentPasswordHash,
      studentId: "BTECH2022007",
      college: "Demo Institute of Technology",
      department: "Civil Engineering",
      year: "3rd Year",
      mobile: "9845678903",
      state: "Karnataka",
      district: "Bengaluru Urban",
      city: "Bengaluru",
      avatarColor: "#8B5CF6",
      role: "STUDENT",
      rating: 4.0,
      reviewCount: 1,
      reliabilityScore: 95,
      createdAt: dateOffset(-95)
    },
    {
      id: "user_admin_001",
      fullName: "Campus Admin",
      email: "admin@borrowbox.edu",
      passwordHash: adminPasswordHash,
      studentId: "ADMIN2026001",
      college: "Demo Institute of Technology",
      department: "Administration",
      year: "Postgraduate",
      mobile: "9800000001",
      state: "Maharashtra",
      district: "Pune",
      city: "Pune",
      avatarColor: "#0EA5E9",
      role: "ADMIN",
      rating: 5.0,
      reviewCount: 0,
      reliabilityScore: 100,
      createdAt: dateOffset(-180)
    }
  ];

  for (const user of usersSeed) {
    await db.query(
      `INSERT INTO \`User\` (
        \`id\`, \`fullName\`, \`studentId\`, \`email\`, \`passwordHash\`, \`college\`,
        \`department\`, \`year\`, \`mobile\`, \`state\`, \`district\`, \`city\`,
        \`avatarColor\`, \`role\`, \`rating\`, \`reviewCount\`, \`reliabilityScore\`,
        \`createdAt\`, \`updatedAt\`
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP(3))
      ON DUPLICATE KEY UPDATE
        \`fullName\` = VALUES(\`fullName\`),
        \`college\` = VALUES(\`college\`),
        \`department\` = VALUES(\`department\`),
        \`year\` = VALUES(\`year\`),
        \`mobile\` = VALUES(\`mobile\`),
        \`state\` = VALUES(\`state\`),
        \`district\` = VALUES(\`district\`),
        \`city\` = VALUES(\`city\`),
        \`avatarColor\` = VALUES(\`avatarColor\`),
        \`role\` = VALUES(\`role\`),
        \`updatedAt\` = CURRENT_TIMESTAMP(3)`,
      [
        user.id, user.fullName, user.studentId, user.email, user.passwordHash, user.college,
        user.department, user.year, user.mobile, user.state, user.district, user.city,
        user.avatarColor, user.role, user.rating, user.reviewCount, user.reliabilityScore,
        user.createdAt
      ]
    );
  }

  const itemsSeed = [
    ["item_001", "user_owner_001", "Scientific Calculator", "ACADEMIC_TOOLS", "Casio fx-991ES Plus calculator suitable for engineering mathematics, physics and statistics courses.", "assets/images/items/scientific-calculator.svg", "GOOD", "AVAILABLE", -10, 45, "7 days", 7, "Please return before practical exams and keep the protective cover with the calculator.", null, 24, 4, -8],
    ["item_002", "user_owner_002", "Engineering Mathematics Book", "BOOKS_AND_NOTES", "Complete reference book with solved examples for calculus, differential equations and linear algebra.", "assets/images/items/engineering-mathematics-book.svg", "GOOD", "AVAILABLE", -15, 60, "10 days", 10, "Handle pages carefully and return notes separately if you add any.", null, 38, 7, -12],
    ["item_003", "user_owner_003", "Laptop", "ELECTRONICS", "16GB RAM laptop with charger, mouse and basic software installed. Ideal for presentations and coding labs.", "assets/images/items/laptop.svg", "GOOD", "AVAILABLE", -5, 30, "3 days", 3, "A refundable deposit may be requested for long-duration project work.", "College ID card verification at pickup.", 54, 11, -4],
    ["item_004", "user_owner_004", "Cricket Bat", "SPORTS_EQUIPMENT", "English willow cricket bat with grip and cover. Suitable for college matches and practice sessions.", "assets/images/items/cricket-bat.svg", "FAIR", "AVAILABLE", -20, 40, "5 days", 5, "Return after matches and clean the blade before handover.", null, 19, 5, -18],
    ["item_005", "user_owner_001", "Digital Camera", "ELECTRONICS", "Compact digital camera with memory card, charger and carrying pouch for events and projects.", "assets/images/items/digital-camera.svg", "NEW", "AVAILABLE", -3, 25, "2 days", 2, "Please do not change camera settings permanently and return all accessories.", "Student ID copy during event usage.", 41, 8, -2],
    ["item_006", "user_owner_002", "Headphones", "ELECTRONICS", "Wireless over-ear headphones with good battery life for online classes and library study sessions.", "assets/images/items/headphones.svg", "GOOD", "AVAILABLE", -12, 50, "7 days", 7, "Keep volume at moderate levels and return the charging cable.", null, 29, 6, -10],
    ["item_007", "user_owner_003", "Tennis Racket", "SPORTS_EQUIPMENT", "Lightweight tennis racket with grip and cover, suitable for beginners and college tournaments.", "assets/images/items/tennis-racket.svg", "GOOD", "AVAILABLE", -7, 35, "4 days", 4, "Use the cover when not playing and avoid exposing the frame to extreme heat.", null, 15, 3, -6],
    ["item_008", "user_owner_004", "Umbrella", "OTHER_ESSENTIALS", "Large automatic umbrella suitable for monsoon season and daily campus travel.", "assets/images/items/umbrella.svg", "GOOD", "AVAILABLE", -1, 20, "1 day", 3, "Return dry and fold properly after use.", null, 11, 2, -1],
    ["item_009", "user_owner_001", "Programming Book", "BOOKS_AND_NOTES", "Python and data structures reference book with practice exercises and project ideas.", "assets/images/items/programming-book.svg", "NEW", "AVAILABLE", -9, 55, "14 days", 14, "You may write pencil notes but please erase them before returning.", null, 47, 9, -7],
    ["item_010", "user_owner_002", "Lab Coat", "ACADEMIC_TOOLS", "Clean lab coat in medium size for chemistry and physics practical sessions.", "assets/images/items/lab-coat.svg", "GOOD", "BORROWED", -14, 42, "3 days", 7, "Return immediately after lab hours and report any chemical stains.", null, 22, 4, -11],
    ["item_011", "user_owner_003", "Project Development Kit", "PROJECT_MATERIALS", "Electronics project kit with breadboard, sensors, jumper wires and basic modules.", "assets/images/items/project-kit.svg", "GOOD", "AVAILABLE", -6, 28, "10 days", 10, "Return all modules and cables; missing parts will be charged at actual cost.", null, 33, 6, -5],
    ["item_012", "user_owner_004", "Drawing Instruments", "ACADEMIC_TOOLS", "Geometry box, compass, scales, protractor and sketch pencils for architecture and design work.", "assets/images/items/drawing-instruments.svg", "FAIR", "AVAILABLE", -4, 33, "7 days", 7, "Keep instruments in the box and return before studio submissions.", null, 18, 3, -3],
    ["item_013", "user_demo_001", "Portable Bluetooth Speaker", "ELECTRONICS", "Compact Bluetooth speaker with 12-hour battery life, suitable for hostel study sessions and small events.", "assets/images/item-placeholder.svg", "GOOD", "AVAILABLE", -2, 40, "5 days", 5, "Return with the charging cable and keep volume at a considerate level.", null, 12, 0, -1]
  ];

  for (const row of itemsSeed) {
    const [
      id, ownerId, title, category, description, image, condition, availabilityStatus,
      fromDays, untilDays, preferredDuration, maxBorrowDays, instructions, depositNotes,
      viewCount, requestCount, createdDays
    ] = row;

    const existing = await db.query(`SELECT \`id\` FROM \`Item\` WHERE \`id\` = ? LIMIT 1`, [id]);
    if (!existing.rows.length) {
      await db.query(
        `INSERT INTO \`Item\` (
          \`id\`, \`ownerId\`, \`title\`, \`category\`, \`description\`, \`condition\`,
          \`availabilityStatus\`, \`availableFrom\`, \`availableUntil\`, \`preferredDuration\`,
          \`maxBorrowDays\`, \`instructions\`, \`depositNotes\`, \`college\`,
          \`viewCount\`, \`requestCount\`, \`createdAt\`, \`updatedAt\`
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Demo Institute of Technology', ?, ?, ?, CURRENT_TIMESTAMP(3))`,
        [
          id, ownerId, title, category, description, condition,
          availabilityStatus, dateOffset(fromDays), dateOffset(untilDays), preferredDuration,
          maxBorrowDays, instructions, depositNotes,
          viewCount, requestCount, dateOffset(createdDays)
        ]
      );

      await db.query(
        `INSERT INTO \`ItemImage\` (\`id\`, \`itemId\`, \`url\`, \`isPrimary\`, \`sortOrder\`)
         VALUES (?, ?, ?, 1, 0)`,
        [generateId("img"), id, image]
      );
    }
  }

  const borrowSeed = [
    {
      id: "req_001", itemId: "item_003", borrowerId: "user_demo_001", ownerId: "user_owner_003",
      startDate: dateOffset(1), expectedReturnDate: dateOffset(4), borrowDate: null, dueDate: null, actualReturnDate: null,
      message: "I need the laptop for a 3-day mini project submission. I will take care of it.",
      rejectionReason: null, returnConditionNote: null, status: "PENDING", createdAt: dateOffset(-1),
      history: [[null, "PENDING", "user_demo_001", "Borrow request submitted", dateOffset(-1)]]
    },
    {
      id: "req_002", itemId: "item_001", borrowerId: "user_owner_002", ownerId: "user_owner_001",
      startDate: dateOffset(-3), expectedReturnDate: dateOffset(4), borrowDate: dateOffset(-3), dueDate: dateOffset(4), actualReturnDate: dateOffset(-2),
      message: "Could I borrow the calculator for my statistics assignment this week?",
      rejectionReason: null, returnConditionNote: "Returned clean with protective cover intact.", status: "RETURNED", createdAt: dateOffset(-4),
      history: [
        [null, "PENDING", "user_owner_002", "Borrow request submitted", dateOffset(-4)],
        ["PENDING", "APPROVED", "user_owner_001", "Approved by owner", dateOffset(-3)],
        ["APPROVED", "BORROWED", "user_owner_001", "Pickup confirmed", dateOffset(-3)],
        ["BORROWED", "RETURN_REQUESTED", "user_owner_002", "Borrower initiated return", dateOffset(-2)],
        ["RETURN_REQUESTED", "RETURNED", "user_owner_001", "Returned clean with protective cover intact.", dateOffset(-2)]
      ]
    },
    {
      id: "req_003", itemId: "item_005", borrowerId: "user_owner_004", ownerId: "user_owner_001",
      startDate: dateOffset(-6), expectedReturnDate: dateOffset(-4), borrowDate: null, dueDate: null, actualReturnDate: null,
      message: "Need the camera for a college fest coverage.",
      rejectionReason: "Item reserved for department seminar on those dates.", returnConditionNote: null, status: "REJECTED", createdAt: dateOffset(-7),
      history: [
        [null, "PENDING", "user_owner_004", "Borrow request submitted", dateOffset(-7)],
        ["PENDING", "REJECTED", "user_owner_001", "Item reserved for department seminar on those dates.", dateOffset(-7)]
      ]
    },
    {
      id: "req_004", itemId: "item_009", borrowerId: "user_demo_001", ownerId: "user_owner_001",
      startDate: dateOffset(-18), expectedReturnDate: dateOffset(-11), borrowDate: dateOffset(-18), dueDate: dateOffset(-11), actualReturnDate: dateOffset(-12),
      message: "Borrowed for MCA programming lab preparation.",
      rejectionReason: null, returnConditionNote: "Returned on time in excellent condition.", status: "RETURNED", createdAt: dateOffset(-19),
      history: [
        [null, "PENDING", "user_demo_001", "Borrow request submitted", dateOffset(-19)],
        ["PENDING", "APPROVED", "user_owner_001", "Approved by owner", dateOffset(-18)],
        ["APPROVED", "BORROWED", "user_owner_001", "Pickup confirmed", dateOffset(-18)],
        ["BORROWED", "RETURN_REQUESTED", "user_demo_001", "Borrower initiated return", dateOffset(-12)],
        ["RETURN_REQUESTED", "RETURNED", "user_owner_001", "Returned on time in excellent condition.", dateOffset(-12)]
      ]
    },
    {
      id: "req_005", itemId: "item_006", borrowerId: "user_owner_004", ownerId: "user_owner_002",
      startDate: dateOffset(-25), expectedReturnDate: dateOffset(-18), borrowDate: dateOffset(-25), dueDate: dateOffset(-18), actualReturnDate: dateOffset(-19),
      message: "Needed headphones for online classes.",
      rejectionReason: null, returnConditionNote: "Charging cable included, working properly.", status: "RETURNED", createdAt: dateOffset(-26),
      history: [
        [null, "PENDING", "user_owner_004", "Borrow request submitted", dateOffset(-26)],
        ["PENDING", "APPROVED", "user_owner_002", "Approved by owner", dateOffset(-25)],
        ["APPROVED", "BORROWED", "user_owner_002", "Pickup confirmed", dateOffset(-25)],
        ["BORROWED", "RETURN_REQUESTED", "user_owner_004", "Borrower initiated return", dateOffset(-19)],
        ["RETURN_REQUESTED", "RETURNED", "user_owner_002", "Charging cable included, working properly.", dateOffset(-19)]
      ]
    },
    {
      id: "req_006", itemId: "item_010", borrowerId: "user_owner_003", ownerId: "user_owner_002",
      startDate: dateOffset(-3), expectedReturnDate: dateOffset(4), borrowDate: dateOffset(-3), dueDate: dateOffset(4), actualReturnDate: null,
      message: "Need the lab coat for chemistry practical this week.",
      rejectionReason: null, returnConditionNote: null, status: "BORROWED", createdAt: dateOffset(-4),
      history: [
        [null, "PENDING", "user_owner_003", "Borrow request submitted", dateOffset(-4)],
        ["PENDING", "APPROVED", "user_owner_002", "Approved by owner", dateOffset(-3)],
        ["APPROVED", "BORROWED", "user_owner_002", "Pickup confirmed", dateOffset(-3)]
      ]
    }
  ];

  for (const br of borrowSeed) {
    const existing = await db.query(`SELECT \`id\` FROM \`BorrowRequest\` WHERE \`id\` = ? LIMIT 1`, [br.id]);
    if (!existing.rows.length) {
      await db.query(
        `INSERT INTO \`BorrowRequest\` (
          \`id\`, \`itemId\`, \`borrowerId\`, \`ownerId\`, \`startDate\`, \`expectedReturnDate\`,
          \`borrowDate\`, \`dueDate\`, \`actualReturnDate\`, \`message\`, \`rejectionReason\`,
          \`returnConditionNote\`, \`status\`, \`createdAt\`, \`updatedAt\`
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP(3))`,
        [
          br.id, br.itemId, br.borrowerId, br.ownerId, br.startDate, br.expectedReturnDate,
          br.borrowDate, br.dueDate, br.actualReturnDate, br.message, br.rejectionReason,
          br.returnConditionNote, br.status, br.createdAt
        ]
      );

      for (const [fromStatus, toStatus, changedById, note, createdAt] of br.history) {
        await db.query(
          `INSERT INTO \`BorrowStatusHistory\` (\`id\`, \`borrowRequestId\`, \`fromStatus\`, \`toStatus\`, \`changedById\`, \`note\`, \`createdAt\`)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [generateId("bsh"), br.id, fromStatus, toStatus, changedById, note, createdAt]
        );
      }
    }
  }

  await db.query(
    `INSERT IGNORE INTO \`Review\` (\`id\`, \`borrowRequestId\`, \`itemId\`, \`reviewerId\`, \`reviewedUserId\`, \`rating\`, \`comment\`, \`createdAt\`, \`updatedAt\`)
     VALUES
       ('review_001', 'req_004', 'item_009', 'user_owner_001', 'user_demo_001', 5, 'Returned the programming book on time and kept it in excellent condition.', ?, CURRENT_TIMESTAMP(3)),
       ('review_002', 'req_005', 'item_006', 'user_owner_002', 'user_owner_004', 4, 'Good communication and smooth return process.', ?, CURRENT_TIMESTAMP(3))`,
    [dateOffset(-12), dateOffset(-19)]
  );

  const notifCount = await db.query(`SELECT COUNT(*) AS count FROM \`Notification\``);
  if (Number(notifCount.rows[0]?.count || 0) === 0) {
    await db.query(
      `INSERT INTO \`Notification\` (\`id\`, \`userId\`, \`type\`, \`title\`, \`message\`, \`link\`)
       VALUES
         (?, 'user_owner_003', 'NEW_REQUEST', 'New Borrow Request', 'Roshani Mali requested to borrow your Laptop.', 'requests.html'),
         (?, 'user_demo_001', 'NEW_REVIEW', 'New 5-Star Review', 'Priya Nair left you a 5-star review for Programming Book.', 'reviews.html')`,
      [generateId("notif"), generateId("notif")]
    );
  }

  console.log("BorrowBox MySQL seed completed successfully.");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await db.disconnect();
  });
