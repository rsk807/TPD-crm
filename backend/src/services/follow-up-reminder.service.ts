import prisma from '../prisma/index.js';

export interface FollowUpReminderResult {
  processed: number;
  remindersSent: {
    followUpId: string;
    userId: string;
    reminderType: string;
    notificationId?: string;
    timestamp: string;
  }[];
}

/**
 * Enterprise Automated Follow-Up Reminder Notification Engine
 * 
 * Performance Optimized: Scans ONLY follow-ups within the active reminder time window
 * (scheduled between now - 75 minutes and now + 75 minutes).
 * 
 * Deduplication Guaranteed: Uses FollowUpReminderLog with a unique constraint on
 * (followUpId, userId, reminderType) so each reminder stage is triggered exactly once.
 */
export async function processDueFollowUpReminders(): Promise<FollowUpReminderResult> {
  const now = new Date();
  // Window: 75 minutes into future (covers 1H, 30M, 10M) and 75 minutes into past (covers overdue escalation)
  const minScheduledAt = new Date(now.getTime() - 75 * 60 * 1000);
  const maxScheduledAt = new Date(now.getTime() + 75 * 60 * 1000);

  const activeFollowUps = await prisma.followUp.findMany({
    where: {
      scheduledAt: { gte: minScheduledAt, lte: maxScheduledAt },
      status: { in: ['PENDING', 'IN_PROGRESS', 'DUE_TODAY', 'OVERDUE'] },
      assignedTo: { not: null }
    },
    include: {
      lead: {
        select: { id: true, title: true, companyName: true, contactPerson: true }
      },
      assignee: {
        select: { id: true, firstName: true, lastName: true, email: true }
      },
      creator: {
        select: { id: true, firstName: true, lastName: true, email: true }
      },
      reminderLogs: {
        select: { reminderType: true, userId: true }
      }
    }
  });

  const remindersSent: FollowUpReminderResult['remindersSent'] = [];

  for (const followUp of activeFollowUps) {
    if (!followUp.assignedTo) continue;

    const assignedUserId = followUp.assignedTo;
    const diffMs = followUp.scheduledAt.getTime() - now.getTime();
    const diffMinutes = Math.floor(diffMs / (60 * 1000));

    const leadName = followUp.lead?.contactPerson || followUp.lead?.companyName || followUp.lead?.title || 'Lead';
    const scheduledTimeStr = followUp.scheduledAt.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
    const priorityStr = followUp.priority || 'Medium';

    // Helper to evaluate and trigger a single reminder tier atomically
    const triggerReminder = async (
      reminderType: string,
      targetUserId: string,
      title: string,
      dueInText: string
    ) => {
      const alreadySent = followUp.reminderLogs.some(
        (log) => log.reminderType === reminderType && log.userId === targetUserId
      );
      if (alreadySent) return;

      try {
        await prisma.$transaction(async (tx) => {
          // Concurrency safety check inside transaction
          const existing = await tx.followUpReminderLog.findUnique({
            where: {
              followUpId_userId_reminderType: {
                followUpId: followUp.id,
                userId: targetUserId,
                reminderType
              }
            }
          });
          if (existing) return;

          await tx.followUpReminderLog.create({
            data: {
              followUpId: followUp.id,
              userId: targetUserId,
              reminderType
            }
          });

          const notification = await tx.notification.create({
            data: {
              userId: targetUserId,
              title,
              message: `Lead:\n${leadName}\n\nTask:\n${followUp.title}\n\nDue In:\n${dueInText}\n\nScheduled Time:\n${scheduledTimeStr}\n\nPriority:\n${priorityStr}`,
              type: reminderType,
              requestId: followUp.id
            }
          });

          remindersSent.push({
            followUpId: followUp.id,
            userId: targetUserId,
            reminderType,
            notificationId: notification.id,
            timestamp: new Date().toISOString()
          });
        });
      } catch (err: any) {
        // P2002 is Prisma unique constraint violation (safe race-condition suppression)
        if (err.code !== 'P2002') {
          console.error(`[FollowUpReminder] Failed to send ${reminderType} for followUp ${followUp.id}:`, err);
        }
      }
    };

    // 1. Reminder: 1 Hour Before (diffMinutes between 31 and 60)
    if (diffMinutes <= 60 && diffMinutes > 30) {
      await triggerReminder(
        'followup_reminder_1h',
        assignedUserId,
        'Upcoming Follow-Up Reminder',
        '1 Hour'
      );
    }

    // 2. Reminder: 30 Minutes Before (diffMinutes between 11 and 30)
    if (diffMinutes <= 30 && diffMinutes > 10) {
      await triggerReminder(
        'followup_reminder_30m',
        assignedUserId,
        'Upcoming Follow-Up Reminder',
        '30 Minutes'
      );
    }

    // 3. Reminder: 10 Minutes Before (diffMinutes between 0 and 10)
    if (diffMinutes <= 10 && diffMinutes >= 0) {
      await triggerReminder(
        'followup_reminder_10m',
        assignedUserId,
        'Upcoming Follow-Up Reminder',
        '10 Minutes'
      );
    }

    // 4. Escalated Missed Follow-Up: 15 to 60 Minutes Past Scheduled Time
    if (diffMinutes <= -15 && diffMinutes >= -60) {
      // Notify the assigned user
      await triggerReminder(
        'followup_overdue',
        assignedUserId,
        'Escalated: Missed Follow-Up',
        'Overdue (15+ Minutes)'
      );

      // Also escalate to creator if different from assigned user
      if (followUp.createdBy && followUp.createdBy !== assignedUserId) {
        await triggerReminder(
          'followup_overdue',
          followUp.createdBy,
          'Escalated: Team Follow-Up Overdue',
          'Overdue (15+ Minutes)'
        );
      }
    }
  }

  return {
    processed: activeFollowUps.length,
    remindersSent
  };
}

/**
 * Resets reminder logs when a follow-up is rescheduled or reassigned.
 * This guarantees the new assignee or new scheduled time window receives all appropriate reminders.
 */
export async function resetFollowUpReminderLogs(tx: any, followUpId: string): Promise<void> {
  await tx.followUpReminderLog.deleteMany({
    where: { followUpId }
  });
}
