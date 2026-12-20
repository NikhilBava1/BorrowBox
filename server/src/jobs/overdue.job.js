const cron = require("node-cron");
const prisma = require("../config/db");
const env = require("../config/env");
const logger = require("../utils/logger");
const { createNotification } = require("../services/notification.service");

function utcDayBounds(offsetDays = 0) {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  const start = new Date(d);
  const end = new Date(d);
  end.setUTCHours(23, 59, 59, 999);
  return { start, end };
}

async function runOverdueAndDueSoonCheck() {
  const { start: todayStart } = utcDayBounds(0);
  const { end: tomorrowEnd } = utcDayBounds(1);

  const overdueCandidates = await prisma.borrowRequest.findMany({
    where: {
      status: "BORROWED",
      dueDate: { lt: todayStart }
    },
    include: {
      item: { select: { id: true, title: true } },
      borrower: { select: { id: true, fullName: true, email: true } },
      owner: { select: { id: true, fullName: true, email: true } }
    }
  });

  let markedOverdueCount = 0;

  for (const br of overdueCandidates) {
    await prisma.$transaction(async (tx) => {
      await tx.borrowRequest.update({
        where: { id: br.id },
        data: {
          status: "OVERDUE",
          overdueNotifiedAt: new Date()
        }
      });

      await tx.borrowStatusHistory.create({
        data: {
          borrowRequestId: br.id,
          fromStatus: "BORROWED",
          toStatus: "OVERDUE",
          changedById: null,
          note: "Automatically marked overdue after due date passed."
        }
      });
    });

    await Promise.all([
      createNotification({
        userId: br.borrowerId,
        type: "OVERDUE",
        title: "Borrowed Item Overdue",
        message: `"${br.item.title}" is overdue. Please return it to ${br.owner.fullName} immediately.`,
        link: "returns.html",
        emailTo: br.borrower.email
      }),
      createNotification({
        userId: br.ownerId,
        type: "OVERDUE",
        title: "Lent Item Overdue",
        message: `"${br.item.title}" borrowed by ${br.borrower.fullName} is past its due date.`,
        link: "returns.html",
        emailTo: br.owner.email
      })
    ]);

    markedOverdueCount += 1;
  }

  const dueSoonCandidates = await prisma.borrowRequest.findMany({
    where: {
      status: "BORROWED",
      dueSoonNotifiedAt: null,
      dueDate: {
        gte: todayStart,
        lte: tomorrowEnd
      }
    },
    include: {
      item: { select: { id: true, title: true } },
      borrower: { select: { id: true, fullName: true, email: true } }
    }
  });

  let dueSoonNotifiedCount = 0;
  for (const br of dueSoonCandidates) {
    await prisma.borrowRequest.update({
      where: { id: br.id },
      data: { dueSoonNotifiedAt: new Date() }
    });

    await createNotification({
      userId: br.borrowerId,
      type: "DUE_SOON",
      title: "Return Due Soon",
      message: `Reminder: "${br.item.title}" is due back by ${new Date(br.dueDate).toISOString().slice(0, 10)}.`,
      link: "returns.html",
      emailTo: br.borrower.email
    });

    dueSoonNotifiedCount += 1;
  }

  return { markedOverdueCount, dueSoonNotifiedCount };
}

function startOverdueCronJob() {
  if (!env.enableCron || env.isTest) return null;

  const task = cron.schedule(env.cronOverdueSchedule, async () => {
    try {
      const result = await runOverdueAndDueSoonCheck();
      logger.info("Scheduled overdue/due-soon check finished", result);
    } catch (error) {
      logger.error("Scheduled overdue check failed", { error: error.message });
    }
  });

  logger.info("Overdue cron job scheduled", { schedule: env.cronOverdueSchedule });
  return task;
}

module.exports = {
  runOverdueAndDueSoonCheck,
  startOverdueCronJob
};

