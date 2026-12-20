const request = require("supertest");
const bcrypt = require("bcrypt");
const app = require("../server/app");
const prisma = require("../server/src/config/db");
const { runOverdueAndDueSoonCheck } = require("../server/src/jobs/overdue.job");

function dayOffsetISO(days) {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

describe("BorrowBox API Integration Tests", () => {
  const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const createdUserIds = [];
  const createdItemIds = [];
  const createdBorrowIds = [];

  const ownerPayload = {
    fullName: "Test Owner",
    studentId: `OWN_${suffix}`,
    email: `owner_${suffix}@college.edu`,
    college: `Test College ${suffix}`,
    department: "Computer Science",
    year: "3rd Year",
    mobile: "9876543211",
    state: "Maharashtra",
    district: "Pune",
    city: "Pune",
    password: "Password@123",
    confirmPassword: "Password@123"
  };

  const borrowerPayload = {
    fullName: "Test Borrower",
    studentId: `BOR_${suffix}`,
    email: `borrower_${suffix}@college.edu`,
    college: `Test College ${suffix}`,
    department: "Master of Computer Applications",
    year: "2nd Year",
    mobile: "9876543212",
    state: "Maharashtra",
    district: "Pune",
    city: "Pune",
    password: "Password@123",
    confirmPassword: "Password@123"
  };

  const adminEmail = `admin_${suffix}@borrowbox.edu`;
  let ownerAgent;
  let borrowerAgent;
  let adminAgent;
  let ownerId;
  let borrowerId;
  let adminId;
  let itemId;
  let unavailableItemId;
  let borrowId;

  beforeAll(async () => {
    await prisma.$connect();

    const adminHash = await bcrypt.hash("Admin@123", 10);
    const adminUser = await prisma.user.create({
      data: {
        fullName: "Test Admin",
        studentId: `ADM_${suffix}`,
        email: adminEmail,
        passwordHash: adminHash,
        college: `Test College ${suffix}`,
        department: "Administration",
        year: "Postgraduate",
        mobile: "9876543219",
        state: "Maharashtra",
        district: "Pune",
        city: "Pune",
        role: "ADMIN"
      }
    });
    adminId = adminUser.id;
    createdUserIds.push(adminId);

    ownerAgent = request.agent(app);
    borrowerAgent = request.agent(app);
    adminAgent = request.agent(app);
  });

  afterAll(async () => {
    if (createdBorrowIds.length) {
      await prisma.review.deleteMany({ where: { borrowRequestId: { in: createdBorrowIds } } });
      await prisma.borrowStatusHistory.deleteMany({
        where: { borrowRequestId: { in: createdBorrowIds } }
      });
      await prisma.borrowRequest.deleteMany({ where: { id: { in: createdBorrowIds } } });
    }
    if (createdItemIds.length) {
      await prisma.itemImage.deleteMany({ where: { itemId: { in: createdItemIds } } });
      await prisma.item.deleteMany({ where: { id: { in: createdItemIds } } });
    }
    if (createdUserIds.length) {
      await prisma.notification.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.refreshToken.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.passwordResetToken.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.$disconnect();
  });

  describe("1. Authentication & Sessions", () => {
    it("rejects invalid registration input with field-level 422 errors", async () => {
      const res = await request(app).post("/api/v1/auth/register").send({
        fullName: "123",
        email: "not-an-email",
        password: "short"
      });

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
      expect(Array.isArray(res.body.errors)).toBe(true);
      expect(res.body.errors.some((e) => e.field === "email")).toBe(true);
    });

    it("registers owner and borrower, sets httpOnly cookies, and omits passwordHash", async () => {
      const resOwner = await ownerAgent.post("/api/v1/auth/register").send(ownerPayload);
      expect(resOwner.status).toBe(201);
      expect(resOwner.body.success).toBe(true);
      expect(resOwner.body.data.user.passwordHash).toBeUndefined();
      expect(resOwner.headers["set-cookie"].join(";")).toContain("HttpOnly");
      ownerId = resOwner.body.data.user.id;
      createdUserIds.push(ownerId);

      const resBorrower = await borrowerAgent.post("/api/v1/auth/register").send(borrowerPayload);
      expect(resBorrower.status).toBe(201);
      borrowerId = resBorrower.body.data.user.id;
      createdUserIds.push(borrowerId);
    });

    it("rejects duplicate email registration with 409", async () => {
      const res = await request(app).post("/api/v1/auth/register").send({
        ...ownerPayload,
        studentId: `OTHER_${suffix}`
      });
      expect(res.status).toBe(409);
      expect(res.body.errors[0].field).toBe("email");
    });

    it("returns current user on /auth/me, rotates refresh token, and logs out", async () => {
      const meRes = await ownerAgent.get("/api/v1/auth/me");
      expect(meRes.status).toBe(200);
      expect(meRes.body.data.user.email).toBe(ownerPayload.email.toLowerCase());

      const refreshRes = await ownerAgent.post("/api/v1/auth/refresh");
      expect(refreshRes.status).toBe(200);

      const tempAgent = request.agent(app);
      await tempAgent.post("/api/v1/auth/login").send({
        email: ownerPayload.email,
        password: ownerPayload.password
      });
      const logoutRes = await tempAgent.post("/api/v1/auth/logout");
      expect(logoutRes.status).toBe(200);

      const afterLogoutMe = await tempAgent.get("/api/v1/auth/me");
      expect(afterLogoutMe.status).toBe(401);
    });
  });

  describe("2. Items CRUD & Browse", () => {
    it("creates items, increments viewCount on details, and blocks unauthorized edits/deletes", async () => {
      const createRes = await ownerAgent
        .post("/api/v1/items")
        .field("title", `Oscilloscope ${suffix}`)
        .field("category", "Electronics")
        .field("description", "Portable digital oscilloscope for lab experiments.")
        .field("condition", "Good")
        .field("availableFrom", dayOffsetISO(-1))
        .field("availableUntil", dayOffsetISO(30))
        .field("maxBorrowDays", "5");

      expect(createRes.status).toBe(201);
      itemId = createRes.body.data.item.id;
      createdItemIds.push(itemId);

      // Create an unavailable item for guard test
      const unavailRes = await ownerAgent
        .post("/api/v1/items")
        .field("title", `Unavailable Multimeter ${suffix}`)
        .field("category", "Electronics")
        .field("description", "Currently under calibration and unavailable.")
        .field("condition", "Fair")
        .field("availableFrom", dayOffsetISO(-1))
        .field("availableUntil", dayOffsetISO(30))
        .field("maxBorrowDays", "3");
      unavailableItemId = unavailRes.body.data.item.id;
      createdItemIds.push(unavailableItemId);

      await ownerAgent
        .patch(`/api/v1/items/${unavailableItemId}/availability`)
        .send({ availabilityStatus: "unavailable" });

      // Unauthorized edit by borrower -> 403
      const unauthEdit = await borrowerAgent
        .patch(`/api/v1/items/${itemId}`)
        .send({ title: "Hijacked Item" });
      expect(unauthEdit.status).toBe(403);

      // Unauthorized delete by borrower -> 403
      const unauthDel = await borrowerAgent.delete(`/api/v1/items/${itemId}`);
      expect(unauthDel.status).toBe(403);

      // Details increments viewCount
      const detail1 = await borrowerAgent.get(`/api/v1/items/${itemId}`);
      expect(detail1.status).toBe(200);
      expect(detail1.body.data.item.viewCount).toBe(1);

      const detail2 = await borrowerAgent.get(`/api/v1/items/${itemId}`);
      expect(detail2.body.data.item.viewCount).toBe(2);

      // Browse search finds item
      const browseRes = await borrowerAgent.get(`/api/v1/items?q=${encodeURIComponent(suffix)}`);
      expect(browseRes.status).toBe(200);
      expect(browseRes.body.data.items.some((i) => i.id === itemId)).toBe(true);
    });
  });

  describe("3. Full Borrow Lifecycle, Edge Cases & Overdue Cron", () => {
    it("blocks borrowing own item and unavailable item", async () => {
      const ownRes = await ownerAgent.post("/api/v1/borrowings").send({
        itemId,
        startDate: dayOffsetISO(1),
        expectedReturnDate: dayOffsetISO(3),
        message: "Self borrow test"
      });
      expect(ownRes.status).toBe(400);

      const unavailBorrowRes = await borrowerAgent.post("/api/v1/borrowings").send({
        itemId: unavailableItemId,
        startDate: dayOffsetISO(1),
        expectedReturnDate: dayOffsetISO(2)
      });
      expect(unavailBorrowRes.status).toBe(409);
    });

    it("rejects dates exceeding maxBorrowDays", async () => {
      const res = await borrowerAgent.post("/api/v1/borrowings").send({
        itemId,
        startDate: dayOffsetISO(1),
        expectedReturnDate: dayOffsetISO(10)
      });
      expect(res.status).toBe(422);
    });

    it("prevents overlapping approved bookings and blocks deleting item with active borrowing", async () => {
      const req1 = await borrowerAgent.post("/api/v1/borrowings").send({
        itemId,
        startDate: dayOffsetISO(1),
        expectedReturnDate: dayOffsetISO(4),
        message: "Need for lab"
      });
      expect(req1.status).toBe(201);
      borrowId = req1.body.data.borrowing.id;
      createdBorrowIds.push(borrowId);

      // Second overlapping pending request created before approval
      const req2 = await borrowerAgent.post("/api/v1/borrowings").send({
        itemId,
        startDate: dayOffsetISO(2),
        expectedReturnDate: dayOffsetISO(5),
        message: "Overlapping request"
      });
      expect(req2.status).toBe(201);
      const overlapId = req2.body.data.borrowing.id;
      createdBorrowIds.push(overlapId);

      // Approve first request
      const approve1 = await ownerAgent.patch(`/api/v1/borrowings/${borrowId}/approve`).send({});
      expect(approve1.status).toBe(200);
      expect(approve1.body.data.borrowing.status).toBe("approved");

      // Approving overlapping second request must fail with 409
      const approve2 = await ownerAgent.patch(`/api/v1/borrowings/${overlapId}/approve`).send({});
      expect(approve2.status).toBe(409);

      // Reject the overlapping request cleanly
      const reject2 = await ownerAgent
        .patch(`/api/v1/borrowings/${overlapId}/reject`)
        .send({ reason: "Dates already booked" });
      expect(reject2.status).toBe(200);

      // Owner cannot delete item while approved/active borrowing exists
      const deleteBlocked = await ownerAgent.delete(`/api/v1/items/${itemId}`);
      expect(deleteBlocked.status).toBe(409);
    });

    it("executes pickup -> initiate-return -> confirm-return -> timeline & borrower-only review", async () => {
      // Confirm pickup
      const pickupRes = await ownerAgent.patch(`/api/v1/borrowings/${borrowId}/pickup`).send({});
      expect(pickupRes.status).toBe(200);
      expect(pickupRes.body.data.borrowing.status).toBe("borrowed");

      // Initiate return (borrower)
      const initReturnRes = await borrowerAgent
        .patch(`/api/v1/borrowings/${borrowId}/initiate-return`)
        .send({ note: "Placed on lab desk" });
      expect(initReturnRes.status).toBe(200);
      expect(initReturnRes.body.data.borrowing.status).toBe("return_requested");

      // Confirm return (owner)
      const confirmReturnRes = await ownerAgent
        .patch(`/api/v1/borrowings/${borrowId}/confirm-return`)
        .send({ returnConditionNote: "Returned in perfect condition" });
      expect(confirmReturnRes.status).toBe(200);
      expect(confirmReturnRes.body.data.borrowing.status).toBe("returned");

      // Timeline has all 5 transitions
      const timelineRes = await borrowerAgent.get(`/api/v1/borrowings/${borrowId}/timeline`);
      expect(timelineRes.status).toBe(200);
      expect(timelineRes.body.data.history.length).toBe(5);

      // Owner cannot review the borrower -> 403
      const ownerReviewRes = await ownerAgent.post("/api/v1/reviews").send({
        borrowRequestId: borrowId,
        rating: 5,
        comment: "Owner attempting review"
      });
      expect(ownerReviewRes.status).toBe(403);

      // Borrower can review -> 201
      const borrowerReviewRes = await borrowerAgent.post("/api/v1/reviews").send({
        borrowRequestId: borrowId,
        rating: 5,
        comment: "Very helpful owner and clean instrument."
      });
      expect(borrowerReviewRes.status).toBe(201);

      // Duplicate review blocked -> 409
      const dupReviewRes = await borrowerAgent.post("/api/v1/reviews").send({
        borrowRequestId: borrowId,
        rating: 4,
        comment: "Second review attempt"
      });
      expect(dupReviewRes.status).toBe(409);
    });

    it("marks past-due borrowed items as OVERDUE via cron job", async () => {
      const overdueBorrow = await prisma.borrowRequest.create({
        data: {
          itemId: unavailableItemId,
          borrowerId,
          ownerId,
          startDate: new Date(dayOffsetISO(-10)),
          expectedReturnDate: new Date(dayOffsetISO(-2)),
          borrowDate: new Date(dayOffsetISO(-10)),
          dueDate: new Date(dayOffsetISO(-2)),
          status: "BORROWED"
        }
      });
      createdBorrowIds.push(overdueBorrow.id);

      const jobResult = await runOverdueAndDueSoonCheck();
      expect(jobResult.markedOverdueCount).toBeGreaterThanOrEqual(1);

      const updated = await prisma.borrowRequest.findUnique({ where: { id: overdueBorrow.id } });
      expect(updated.status).toBe("OVERDUE");
    });
  });

  describe("4. Admin Role & Moderation", () => {
    it("blocks student users from admin routes and allows admin moderation", async () => {
      const studentAdminAttempt = await borrowerAgent.get("/api/v1/admin/stats");
      expect(studentAdminAttempt.status).toBe(403);

      const loginAdmin = await adminAgent.post("/api/v1/auth/login").send({
        email: adminEmail,
        password: "Admin@123"
      });
      expect(loginAdmin.status).toBe(200);

      const statsRes = await adminAgent.get("/api/v1/admin/stats");
      expect(statsRes.status).toBe(200);
      expect(statsRes.body.data.totalUsers).toBeGreaterThanOrEqual(3);

      // Deactivate borrower and verify login is blocked
      const deactivateRes = await adminAgent
        .patch(`/api/v1/admin/users/${borrowerId}/status`)
        .send({ isActive: false });
      expect(deactivateRes.status).toBe(200);
      expect(deactivateRes.body.data.user.isActive).toBe(false);

      const blockedLogin = await request(app).post("/api/v1/auth/login").send({
        email: borrowerPayload.email,
        password: borrowerPayload.password
      });
      expect(blockedLogin.status).toBe(403);

      // Admin removes the completed test item
      const removeRes = await adminAgent
        .delete(`/api/v1/admin/items/${itemId}`)
        .send({ reason: "End of test cleanup" });
      expect(removeRes.status).toBe(200);
    });
  });
});

