const cron = require("node-cron");
const db = require("../config/db");
const env = require("../config/env");
const logger = require("../utils/logger");
const { createNotification } = require("../services/notification.service");
const { generateId } = require("../utils/id");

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

  const overdueRes = await db.query(
    `SELECT br.*,
            i.\`title\` AS itemTitle,
            b.\`fullName\` AS borrowerName, b.\`email\` AS borrowerEmail,
            o.\`fullName\` AS ownerName, o.\`email\` AS ownerEmail
     FROM \`BorrowRequest\` br
     JOIN \`Item\` i ON i.\`id\` = br.\`itemId\`
     JOIN \`User\` b ON b.\`id\` = br.\`borrowerId\`
     JOIN \`User\` o ON o.\`id\` = br.\`ownerId\`
     WHERE br.\`status\` = 'BORROWED' AND br.\`dueDate\` < ?`,
    [todayStart]
  );

  let markedOverdueCount = 0;

  for (const br of overdueRes.rows) {
    await db.withTransaction(async (client) => {
      await client.query(
        `UPDATE \`BorrowRequest\`
         SET \`status\` = 'OVERDUE', \`overdueNotifiedAt\` = CURRENT_TIMESTAMP(3), \`updatedAt\` = CURRENT_TIMESTAMP(3)
         WHERE \`id\` = ?`,
        [br.id]
      );

      await client.query(
        `INSERT INTO \`BorrowStatusHistory\` (\`id\`, \`borrowRequestId\`, \`fromStatus\`, \`toStatus\`, \`changedById\`, \`note\`)
         VALUES (?, ?, 'BORROWED', 'OVERDUE', NULL, 'Automatically marked overdue after due date passed.')`,
        [generateId("bsh"), br.id]
      );
    });

    await Promise.all([
      createNotification({
        userId: br.borrowerId,
        type: "OVERDUE",
        title: "Borrowed Item Overdue",
        message: `"${br.itemTitle}" is overdue. Please return it to ${br.ownerName} immediately.`,
        link: "returns.html",
        emailTo: br.borrowerEmail
      }),
      createNotification({
        userId: br.ownerId,
        type: "OVERDUE",
        title: "Lent Item Overdue",
        message: `"${br.itemTitle}" borrowed by ${br.borrowerName} is past its due date.`,
        link: "returns.html",
        emailTo: br.ownerEmail
      })
    ]);

    markedOverdueCount += 1;
  }

  const dueSoonRes = await db.query(
    `SELECT br.*,
            i.\`title\` AS itemTitle,
            b.\`email\` AS borrowerEmail
     FROM \`BorrowRequest\` br
     JOIN \`Item\` i ON i.\`id\` = br.\`itemId\`
     JOIN \`User\` b ON b.\`id\` = br.\`borrowerId\`
     WHERE br.\`status\` = 'BORROWED'
       AND br.\`dueSoonNotifiedAt\` IS NULL
       AND br.\`dueDate\` >= ?
       AND br.\`dueDate\` <= ?`,
    [todayStart, tomorrowEnd]
  );

  let dueSoonNotifiedCount = 0;
  for (const br of dueSoonRes.rows) {
    await db.query(
      `UPDATE \`BorrowRequest\`
       SET \`dueSoonNotifiedAt\` = CURRENT_TIMESTAMP(3), \`updatedAt\` = CURRENT_TIMESTAMP(3)
       WHERE \`id\` = ?`,
      [br.id]
    );

    await createNotification({
      userId: br.borrowerId,
      type: "DUE_SOON",
      title: "Return Due Soon",
      message: `Reminder: "${br.itemTitle}" is due back by ${new Date(br.dueDate).toISOString().slice(0, 10)}.`,
      link: "returns.html",
      emailTo: br.borrowerEmail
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
