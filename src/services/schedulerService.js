import schedule from 'node-schedule';
import { ModerationRepo } from '../database/repositories/moderationRepo.js';
import { UserRepo } from '../database/repositories/userRepo.js';
import { formatUserMention } from '../utils/formatters.js';

const UNMUTE_PERMISSIONS = {
  can_send_messages: true,
  can_send_audios: true,
  can_send_documents: true,
  can_send_photos: true,
  can_send_videos: true,
  can_send_video_notes: true,
  can_send_voice_notes: true,
  can_send_polls: true,
  can_send_other_messages: true,
  can_add_web_page_previews: true
};

const activeJobs = new Map();

export class SchedulerService {
  static scheduleUnmute(telegram, chatId, userId, muteUntilDate) {
    const jobKey = `unmute_${chatId}_${userId}`;

    // Cancel existing job if present
    if (activeJobs.has(jobKey)) {
      activeJobs.get(jobKey).cancel();
      activeJobs.delete(jobKey);
    }

    const job = schedule.scheduleJob(muteUntilDate, async () => {
      console.log(`Mute timer expired for user ${userId} in chat ${chatId}. Auto-unmuting.`);
      try {
        await telegram.restrictChatMember(chatId, userId, { permissions: UNMUTE_PERMISSIONS });
        ModerationRepo.deactivateMute(chatId, userId);

        const user = UserRepo.getUserById(userId);
        const username = user ? user.username : null;
        const mention = formatUserMention(userId, username);

        await telegram.sendMessage(chatId, `🔊 ${mention} has been automatically unmuted.`, { parse_mode: 'Markdown' });
      } catch (err) {
        console.error(`Failed to auto-unmute user ${userId} in ${chatId}:`, err.message);
      } finally {
        activeJobs.delete(jobKey);
      }
    });

    if (job) {
      activeJobs.set(jobKey, job);
    }
  }

  static async loadActiveMutes(telegram) {
    const activeMutes = ModerationRepo.getActiveMutes();
    console.log(`Reloading ${activeMutes.length} active mutes from database.`);
    const now = new Date();

    for (const mute of activeMutes) {
      const chatId = mute.chat_id;
      const userId = mute.user_id;
      const muteUntil = new Date(mute.mute_until);

      if (muteUntil <= now) {
        // Expired offline -> Unmute immediately
        console.log(`Mute for user ${userId} in chat ${chatId} expired offline. Restoring permissions.`);
        try {
          await telegram.restrictChatMember(chatId, userId, { permissions: UNMUTE_PERMISSIONS });
          ModerationRepo.deactivateMute(chatId, userId);
        } catch (err) {
          console.error(`Failed to unmute user ${userId} on startup:`, err.message);
        }
      } else {
        SchedulerService.scheduleUnmute(telegram, chatId, userId, muteUntil);
      }
    }
  }
}
