require("dotenv").config();
const bcrypt = require("bcrypt");
const {
  PrismaClient,
  Role,
  ItemCategory,
  ItemCondition,
  ItemStatus,
  BorrowStatus,
  NotificationType
} = require("@prisma/client");

const prisma = new PrismaClient();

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
      role: Role.STUDENT,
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
      role: Role.STUDENT,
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
      role: Role.STUDENT,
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
      role: Role.STUDENT,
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
      role: Role.STUDENT,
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
      role: Role.ADMIN,
      rating: 5.0,
      reviewCount: 0,
      reliabilityScore: 100,
      createdAt: dateOffset(-180)
    }
  ];

  for (const user of usersSeed) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: {
        fullName: user.fullName,
        college: user.college,
        department: user.department,
        year: user.year,
        mobile: user.mobile,
        state: user.state,
        district: user.district,
        city: user.city,
        avatarColor: user.avatarColor,
        role: user.role
      },
      create: user
    });
  }

  const itemsSeed = [
    {
      id: "item_001",
      ownerId: "user_owner_001",
      title: "Scientific Calculator",
      category: ItemCategory.ACADEMIC_TOOLS,
      description: "Casio fx-991ES Plus calculator suitable for engineering mathematics, physics and statistics courses.",
      image: "assets/images/items/scientific-calculator.svg",
      condition: ItemCondition.GOOD,
      availabilityStatus: ItemStatus.AVAILABLE,
      availableFrom: dateOffset(-10),
      availableUntil: dateOffset(45),
      preferredDuration: "7 days",
      maxBorrowDays: 7,
      instructions: "Please return before practical exams and keep the protective cover with the calculator.",
      depositNotes: null,
      college: "Demo Institute of Technology",
      viewCount: 24,
      requestCount: 4,
      createdAt: dateOffset(-8)
    },
    {
      id: "item_002",
      ownerId: "user_owner_002",
      title: "Engineering Mathematics Book",
      category: ItemCategory.BOOKS_AND_NOTES,
      description: "Complete reference book with solved examples for calculus, differential equations and linear algebra.",
      image: "assets/images/items/engineering-mathematics-book.svg",
      condition: ItemCondition.GOOD,
      availabilityStatus: ItemStatus.AVAILABLE,
      availableFrom: dateOffset(-15),
      availableUntil: dateOffset(60),
      preferredDuration: "10 days",
      maxBorrowDays: 10,
      instructions: "Handle pages carefully and return notes separately if you add any.",
      depositNotes: null,
      college: "Demo Institute of Technology",
      viewCount: 38,
      requestCount: 7,
      createdAt: dateOffset(-12)
    },
    {
      id: "item_003",
      ownerId: "user_owner_003",
      title: "Laptop",
      category: ItemCategory.ELECTRONICS,
      description: "16GB RAM laptop with charger, mouse and basic software installed. Ideal for presentations and coding labs.",
      image: "assets/images/items/laptop.svg",
      condition: ItemCondition.GOOD,
      availabilityStatus: ItemStatus.AVAILABLE,
      availableFrom: dateOffset(-5),
      availableUntil: dateOffset(30),
      preferredDuration: "3 days",
      maxBorrowDays: 3,
      instructions: "A refundable deposit may be requested for long-duration project work.",
      depositNotes: "College ID card verification at pickup.",
      college: "Demo Institute of Technology",
      viewCount: 54,
      requestCount: 11,
      createdAt: dateOffset(-4)
    },
    {
      id: "item_004",
      ownerId: "user_owner_004",
      title: "Cricket Bat",
      category: ItemCategory.SPORTS_EQUIPMENT,
      description: "English willow cricket bat with grip and cover. Suitable for college matches and practice sessions.",
      image: "assets/images/items/cricket-bat.svg",
      condition: ItemCondition.FAIR,
      availabilityStatus: ItemStatus.AVAILABLE,
      availableFrom: dateOffset(-20),
      availableUntil: dateOffset(40),
      preferredDuration: "5 days",
      maxBorrowDays: 5,
      instructions: "Return after matches and clean the blade before handover.",
      depositNotes: null,
      college: "Demo Institute of Technology",
      viewCount: 19,
      requestCount: 5,
      createdAt: dateOffset(-18)
    },
    {
      id: "item_005",
      ownerId: "user_owner_001",
      title: "Digital Camera",
      category: ItemCategory.ELECTRONICS,
      description: "Compact digital camera with memory card, charger and carrying pouch for events and projects.",
      image: "assets/images/items/digital-camera.svg",
      condition: ItemCondition.NEW,
      availabilityStatus: ItemStatus.AVAILABLE,
      availableFrom: dateOffset(-3),
      availableUntil: dateOffset(25),
      preferredDuration: "2 days",
      maxBorrowDays: 2,
      instructions: "Please do not change camera settings permanently and return all accessories.",
      depositNotes: "Student ID copy during event usage.",
      college: "Demo Institute of Technology",
      viewCount: 41,
      requestCount: 8,
      createdAt: dateOffset(-2)
    },
    {
      id: "item_006",
      ownerId: "user_owner_002",
      title: "Headphones",
      category: ItemCategory.ELECTRONICS,
      description: "Wireless over-ear headphones with good battery life for online classes and library study sessions.",
      image: "assets/images/items/headphones.svg",
      condition: ItemCondition.GOOD,
      availabilityStatus: ItemStatus.AVAILABLE,
      availableFrom: dateOffset(-12),
      availableUntil: dateOffset(50),
      preferredDuration: "7 days",
      maxBorrowDays: 7,
      instructions: "Keep volume at moderate levels and return the charging cable.",
      depositNotes: null,
      college: "Demo Institute of Technology",
      viewCount: 29,
      requestCount: 6,
      createdAt: dateOffset(-10)
    },
    {
      id: "item_007",
      ownerId: "user_owner_003",
      title: "Tennis Racket",
      category: ItemCategory.SPORTS_EQUIPMENT,
      description: "Lightweight tennis racket with grip and cover, suitable for beginners and college tournaments.",
      image: "assets/images/items/tennis-racket.svg",
      condition: ItemCondition.GOOD,
      availabilityStatus: ItemStatus.AVAILABLE,
      availableFrom: dateOffset(-7),
      availableUntil: dateOffset(35),
      preferredDuration: "4 days",
      maxBorrowDays: 4,
      instructions: "Use the cover when not playing and avoid exposing the frame to extreme heat.",
      depositNotes: null,
      college: "Demo Institute of Technology",
      viewCount: 15,
      requestCount: 3,
      createdAt: dateOffset(-6)
    },
    {
      id: "item_008",
      ownerId: "user_owner_004",
      title: "Umbrella",
      category: ItemCategory.OTHER_ESSENTIALS,
      description: "Large automatic umbrella suitable for monsoon season and daily campus travel.",
      image: "assets/images/items/umbrella.svg",
      condition: ItemCondition.GOOD,
      availabilityStatus: ItemStatus.AVAILABLE,
      availableFrom: dateOffset(-1),
      availableUntil: dateOffset(20),
      preferredDuration: "1 day",
      maxBorrowDays: 3,
      instructions: "Return dry and fold properly after use.",
      depositNotes: null,
      college: "Demo Institute of Technology",
      viewCount: 11,
      requestCount: 2,
      createdAt: dateOffset(-1)
    },
    {
      id: "item_009",
      ownerId: "user_owner_001",
      title: "Programming Book",
      category: ItemCategory.BOOKS_AND_NOTES,
      description: "Python and data structures reference book with practice exercises and project ideas.",
      image: "assets/images/items/programming-book.svg",
      condition: ItemCondition.NEW,
      availabilityStatus: ItemStatus.AVAILABLE,
      availableFrom: dateOffset(-9),
      availableUntil: dateOffset(55),
      preferredDuration: "14 days",
      maxBorrowDays: 14,
      instructions: "You may write pencil notes but please erase them before returning.",
      depositNotes: null,
      college: "Demo Institute of Technology",
      viewCount: 47,
      requestCount: 9,
      createdAt: dateOffset(-7)
    },
    {
      id: "item_010",
      ownerId: "user_owner_002",
      title: "Lab Coat",
      category: ItemCategory.ACADEMIC_TOOLS,
      description: "Clean lab coat in medium size for chemistry and physics practical sessions.",
      image: "assets/images/items/lab-coat.svg",
      condition: ItemCondition.GOOD,
      availabilityStatus: ItemStatus.BORROWED,
      availableFrom: dateOffset(-14),
      availableUntil: dateOffset(42),
      preferredDuration: "3 days",
      maxBorrowDays: 7,
      instructions: "Return immediately after lab hours and report any chemical stains.",
      depositNotes: null,
      college: "Demo Institute of Technology",
      viewCount: 22,
      requestCount: 4,
      createdAt: dateOffset(-11)
    },
    {
      id: "item_011",
      ownerId: "user_owner_003",
      title: "Project Development Kit",
      category: ItemCategory.PROJECT_MATERIALS,
      description: "Electronics project kit with breadboard, sensors, jumper wires and basic modules.",
      image: "assets/images/items/project-kit.svg",
      condition: ItemCondition.GOOD,
      availabilityStatus: ItemStatus.AVAILABLE,
      availableFrom: dateOffset(-6),
      availableUntil: dateOffset(28),
      preferredDuration: "10 days",
      maxBorrowDays: 10,
      instructions: "Return all modules and cables; missing parts will be charged at actual cost.",
      depositNotes: null,
      college: "Demo Institute of Technology",
      viewCount: 33,
      requestCount: 6,
      createdAt: dateOffset(-5)
    },
    {
      id: "item_012",
      ownerId: "user_owner_004",
      title: "Drawing Instruments",
      category: ItemCategory.ACADEMIC_TOOLS,
      description: "Geometry box, compass, scales, protractor and sketch pencils for architecture and design work.",
      image: "assets/images/items/drawing-instruments.svg",
      condition: ItemCondition.FAIR,
      availabilityStatus: ItemStatus.AVAILABLE,
      availableFrom: dateOffset(-4),
      availableUntil: dateOffset(33),
      preferredDuration: "7 days",
      maxBorrowDays: 7,
      instructions: "Keep instruments in the box and return before studio submissions.",
      depositNotes: null,
      college: "Demo Institute of Technology",
      viewCount: 18,
      requestCount: 3,
      createdAt: dateOffset(-3)
    },
    {
      id: "item_013",
      ownerId: "user_demo_001",
      title: "Portable Bluetooth Speaker",
      category: ItemCategory.ELECTRONICS,
      description: "Compact Bluetooth speaker with 12-hour battery life, suitable for hostel study sessions and small events.",
      image: "assets/images/item-placeholder.svg",
      condition: ItemCondition.GOOD,
      availabilityStatus: ItemStatus.AVAILABLE,
      availableFrom: dateOffset(-2),
      availableUntil: dateOffset(40),
      preferredDuration: "5 days",
      maxBorrowDays: 5,
      instructions: "Return with the charging cable and keep volume at a considerate level.",
      depositNotes: null,
      college: "Demo Institute of Technology",
      viewCount: 12,
      requestCount: 0,
      createdAt: dateOffset(-1)
    }
  ];

  for (const item of itemsSeed) {
    const { image, ...itemData } = item;
    await prisma.item.upsert({
      where: { id: item.id },
      update: {},
      create: {
        ...itemData,
        images: {
          create: [
            {
              url: image,
              isPrimary: true,
              sortOrder: 0
            }
          ]
        }
      }
    });
  }

  const borrowRequestsSeed = [
    {
      id: "req_001",
      itemId: "item_003",
      borrowerId: "user_demo_001",
      ownerId: "user_owner_003",
      startDate: dateOffset(1),
      expectedReturnDate: dateOffset(4),
      message: "I need the laptop for a 3-day mini project submission. I will take care of it.",
      status: BorrowStatus.PENDING,
      createdAt: dateOffset(-1),
      history: [
        { fromStatus: null, toStatus: BorrowStatus.PENDING, changedById: "user_demo_001", note: "Borrow request submitted", createdAt: dateOffset(-1) }
      ]
    },
    {
      id: "req_002",
      itemId: "item_001",
      borrowerId: "user_owner_002",
      ownerId: "user_owner_001",
      startDate: dateOffset(-3),
      expectedReturnDate: dateOffset(4),
      borrowDate: dateOffset(-3),
      dueDate: dateOffset(4),
      actualReturnDate: dateOffset(-2),
      message: "Could I borrow the calculator for my statistics assignment this week?",
      returnConditionNote: "Returned clean with protective cover intact.",
      status: BorrowStatus.RETURNED,
      createdAt: dateOffset(-4),
      history: [
        { fromStatus: null, toStatus: BorrowStatus.PENDING, changedById: "user_owner_002", note: "Borrow request submitted", createdAt: dateOffset(-4) },
        { fromStatus: BorrowStatus.PENDING, toStatus: BorrowStatus.APPROVED, changedById: "user_owner_001", note: "Approved by owner", createdAt: dateOffset(-3) },
        { fromStatus: BorrowStatus.APPROVED, toStatus: BorrowStatus.BORROWED, changedById: "user_owner_001", note: "Pickup confirmed", createdAt: dateOffset(-3) },
        { fromStatus: BorrowStatus.BORROWED, toStatus: BorrowStatus.RETURN_REQUESTED, changedById: "user_owner_002", note: "Borrower initiated return", createdAt: dateOffset(-2) },
        { fromStatus: BorrowStatus.RETURN_REQUESTED, toStatus: BorrowStatus.RETURNED, changedById: "user_owner_001", note: "Returned clean with protective cover intact.", createdAt: dateOffset(-2) }
      ]
    },
    {
      id: "req_003",
      itemId: "item_005",
      borrowerId: "user_owner_004",
      ownerId: "user_owner_001",
      startDate: dateOffset(-6),
      expectedReturnDate: dateOffset(-4),
      message: "Need the camera for a college fest coverage.",
      rejectionReason: "Item reserved for department seminar on those dates.",
      status: BorrowStatus.REJECTED,
      createdAt: dateOffset(-7),
      history: [
        { fromStatus: null, toStatus: BorrowStatus.PENDING, changedById: "user_owner_004", note: "Borrow request submitted", createdAt: dateOffset(-7) },
        { fromStatus: BorrowStatus.PENDING, toStatus: BorrowStatus.REJECTED, changedById: "user_owner_001", note: "Item reserved for department seminar on those dates.", createdAt: dateOffset(-7) }
      ]
    },
    {
      id: "req_004",
      itemId: "item_009",
      borrowerId: "user_demo_001",
      ownerId: "user_owner_001",
      startDate: dateOffset(-18),
      expectedReturnDate: dateOffset(-11),
      borrowDate: dateOffset(-18),
      dueDate: dateOffset(-11),
      actualReturnDate: dateOffset(-12),
      message: "Borrowed for MCA programming lab preparation.",
      returnConditionNote: "Returned on time in excellent condition.",
      status: BorrowStatus.RETURNED,
      createdAt: dateOffset(-19),
      history: [
        { fromStatus: null, toStatus: BorrowStatus.PENDING, changedById: "user_demo_001", note: "Borrow request submitted", createdAt: dateOffset(-19) },
        { fromStatus: BorrowStatus.PENDING, toStatus: BorrowStatus.APPROVED, changedById: "user_owner_001", note: "Approved by owner", createdAt: dateOffset(-18) },
        { fromStatus: BorrowStatus.APPROVED, toStatus: BorrowStatus.BORROWED, changedById: "user_owner_001", note: "Pickup confirmed", createdAt: dateOffset(-18) },
        { fromStatus: BorrowStatus.BORROWED, toStatus: BorrowStatus.RETURN_REQUESTED, changedById: "user_demo_001", note: "Borrower initiated return", createdAt: dateOffset(-12) },
        { fromStatus: BorrowStatus.RETURN_REQUESTED, toStatus: BorrowStatus.RETURNED, changedById: "user_owner_001", note: "Returned on time in excellent condition.", createdAt: dateOffset(-12) }
      ]
    },
    {
      id: "req_005",
      itemId: "item_006",
      borrowerId: "user_owner_004",
      ownerId: "user_owner_002",
      startDate: dateOffset(-25),
      expectedReturnDate: dateOffset(-18),
      borrowDate: dateOffset(-25),
      dueDate: dateOffset(-18),
      actualReturnDate: dateOffset(-19),
      message: "Needed headphones for online classes.",
      returnConditionNote: "Charging cable included, working properly.",
      status: BorrowStatus.RETURNED,
      createdAt: dateOffset(-26),
      history: [
        { fromStatus: null, toStatus: BorrowStatus.PENDING, changedById: "user_owner_004", note: "Borrow request submitted", createdAt: dateOffset(-26) },
        { fromStatus: BorrowStatus.PENDING, toStatus: BorrowStatus.APPROVED, changedById: "user_owner_002", note: "Approved by owner", createdAt: dateOffset(-25) },
        { fromStatus: BorrowStatus.APPROVED, toStatus: BorrowStatus.BORROWED, changedById: "user_owner_002", note: "Pickup confirmed", createdAt: dateOffset(-25) },
        { fromStatus: BorrowStatus.BORROWED, toStatus: BorrowStatus.RETURN_REQUESTED, changedById: "user_owner_004", note: "Borrower initiated return", createdAt: dateOffset(-19) },
        { fromStatus: BorrowStatus.RETURN_REQUESTED, toStatus: BorrowStatus.RETURNED, changedById: "user_owner_002", note: "Charging cable included, working properly.", createdAt: dateOffset(-19) }
      ]
    },
    {
      id: "req_006",
      itemId: "item_010",
      borrowerId: "user_owner_003",
      ownerId: "user_owner_002",
      startDate: dateOffset(-3),
      expectedReturnDate: dateOffset(4),
      borrowDate: dateOffset(-3),
      dueDate: dateOffset(4),
      message: "Need the lab coat for chemistry practical this week.",
      status: BorrowStatus.BORROWED,
      createdAt: dateOffset(-4),
      history: [
        { fromStatus: null, toStatus: BorrowStatus.PENDING, changedById: "user_owner_003", note: "Borrow request submitted", createdAt: dateOffset(-4) },
        { fromStatus: BorrowStatus.PENDING, toStatus: BorrowStatus.APPROVED, changedById: "user_owner_002", note: "Approved by owner", createdAt: dateOffset(-3) },
        { fromStatus: BorrowStatus.APPROVED, toStatus: BorrowStatus.BORROWED, changedById: "user_owner_002", note: "Pickup confirmed", createdAt: dateOffset(-3) }
      ]
    }
  ];

  for (const br of borrowRequestsSeed) {
    const existing = await prisma.borrowRequest.findUnique({ where: { id: br.id } });
    if (!existing) {
      const { history, ...data } = br;
      await prisma.borrowRequest.create({
        data: {
          ...data,
          statusHistory: {
            create: history
          }
        }
      });
    }
  }

  const reviewsSeed = [
    {
      id: "review_001",
      borrowRequestId: "req_004",
      itemId: "item_009",
      reviewerId: "user_owner_001",
      reviewedUserId: "user_demo_001",
      rating: 5,
      comment: "Returned the programming book on time and kept it in excellent condition.",
      createdAt: dateOffset(-12)
    },
    {
      id: "review_002",
      borrowRequestId: "req_005",
      itemId: "item_006",
      reviewerId: "user_owner_002",
      reviewedUserId: "user_owner_004",
      rating: 4,
      comment: "Good communication and smooth return process.",
      createdAt: dateOffset(-19)
    }
  ];

  for (const review of reviewsSeed) {
    await prisma.review.upsert({
      where: { id: review.id },
      update: {},
      create: review
    });
  }

  const existingNotifs = await prisma.notification.count();
  if (existingNotifs === 0) {
    await prisma.notification.createMany({
      data: [
        {
          userId: "user_owner_003",
          type: NotificationType.NEW_REQUEST,
          title: "New Borrow Request",
          message: "Roshani Mali requested to borrow your Laptop.",
          link: "requests.html"
        },
        {
          userId: "user_demo_001",
          type: NotificationType.NEW_REVIEW,
          title: "New 5-Star Review",
          message: "Priya Nair left you a 5-star review for Programming Book.",
          link: "reviews.html"
        }
      ]
    });
  }

  console.log("BorrowBox seed completed successfully.");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

