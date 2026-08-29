import { ModerationRepo } from '../database/repositories/moderationRepo.js';
import { GroupRepo } from '../database/repositories/groupRepo.js';
import { UserRepo } from '../database/repositories/userRepo.js';
import { PermissionService } from './permissionService.js';
import { SchedulerService } from './schedulerService.js';
import { LoggingService } from './loggingService.js';
import { StatsRepo } from '../database/repositories/statsRepo.js';
import { parseDuration } from '../utils/durationParser.js';
import { formatUserMention, formatDateTime } from '../utils/formatters.js';
import { ModerationActions } from '../utils/constants.js';

const MUTE_PERMISSIONS = {
  can_send_messages: false,
  can_send_audios: false,
  can_send_documents: false,
  can_send_photos: false,
  can_send_videos: false,
  can_send_video_notes: false,
  can_send_voice_notes: false,
  can_send_polls: false,
  can_send_other_messages: false,
  can_add_web_page_previews: false
};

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

export class ModerationService {
  static async muteUser({ telegram, chatId, adminId, adminUsername, targetId, targetUsername, durationStr, reason = null }) {
    // 1. Permission Guard
    const { valid, reason: errReason } = await PermissionService.validateModerationTarget(telegram, chatId, adminId, targetId);
    if (!valid) {
      return { success: false, text: errReason };
    }

    if (!(await PermissionService.canBotRestrict(telegram, chatId))) {
      return { success: false, text: '❌ I do not have permission to restrict members in this chat.' };
    }

    // 2. Parse duration
    const parsed = parseDuration(durationStr);
    if (!parsed) {
      return {
        success: false,
        text: '❌ Invalid duration.\nUse:\n10m = 10 minutes\n1h = 1 hour\n2d = 2 days'
      };
    }

    const { ms, humanReadable } = parsed;
    const muteUntilDate = new Date(Date.now() + ms);
    const muteUntilIso = muteUntilDate.toISOString().replace('T', ' ').substring(0, 19);

    // 3. Telegram API restriction
    try {
      await telegram.restrictChatMember(chatId, targetId, {
        permissions: MUTE_PERMISSIONS,
        use_independent_chat_permissions: true,
        until_date: Math.floor(muteUntilDate.getTime() / 1000)
      });
    } catch (err) {
      console.error(`Failed to restrict member ${targetId} in ${chatId}:`, err.message);
      if (err.message && err.message.includes('supergroups')) {
        return {
          success: false,
          text: '❌ **Superguruh (Supergroup) talab qilinadi!**\n\n' +
                'Telegramda foydalanuvchini mute/kick qilish faqat **Superguruh**larda ishlaydi.\n\n' +
                '💡 **Guruhni Superguruhga o\'tkazish oson:**\n' +
                'Telegram guruh sozlamalariga kirib **Chat history for new members** (Yangi a\'zolar uchun chat tarixi) bo\'limini **Visible** (Ko\'rinadigan) qiling!'
        };
      }
      return { success: false, text: `❌ Failed to mute user: ${err.message}` };
    }

    // 4. Save to DB & Schedule auto-unmute
    ModerationRepo.addMute(chatId, targetId, muteUntilIso, reason);
    SchedulerService.scheduleUnmute(telegram, chatId, targetId, muteUntilDate);

    // 5. Stats & Audit Log
    StatsRepo.incrementStat(chatId, 'mutes_count');
    await LoggingService.logAction({
      telegram,
      chatId,
      adminId,
      targetId,
      action: ModerationActions.MUTE,
      reason,
      adminUsername,
      targetUsername,
      durationStr: humanReadable
    });

    const mention = formatUserMention(targetId, targetUsername);
    return { success: true, text: `🔇 ${mention} has been muted for ${humanReadable}.` };
  }

  static async unmuteUser({ telegram, chatId, adminId, adminUsername, targetId, targetUsername }) {
    const { valid, reason: errReason } = await PermissionService.validateModerationTarget(telegram, chatId, adminId, targetId);
    if (!valid) {
      return { success: false, text: errReason };
    }

    if (!(await PermissionService.canBotRestrict(telegram, chatId))) {
      return { success: false, text: '❌ I do not have permission to restrict members in this chat.' };
    }

    try {
      await telegram.restrictChatMember(chatId, targetId, {
        permissions: UNMUTE_PERMISSIONS,
        use_independent_chat_permissions: true
      });
    } catch (err) {
      console.error(`Failed to unmute member ${targetId} in ${chatId}:`, err.message);
      if (err.message && err.message.includes('supergroups')) {
        return {
          success: false,
          text: '❌ **Superguruh (Supergroup) talab qilinadi!**\n\n' +
                'Guruh sozlamalaridan **Chat history for new members** ni **Visible** qiling!'
        };
      }
      return { success: false, text: `❌ Failed to unmute user: ${err.message}` };
    }

    ModerationRepo.deactivateMute(chatId, targetId);

    await LoggingService.logAction({
      telegram,
      chatId,
      adminId,
      targetId,
      action: ModerationActions.UNMUTE,
      adminUsername,
      targetUsername
    });

    const mention = formatUserMention(targetId, targetUsername);
    return { success: true, text: `🔊 ${mention} has been unmuted.` };
  }

  static async kickUser({ telegram, chatId, adminId, adminUsername, targetId, targetUsername, reason = null }) {
    const { valid, reason: errReason } = await PermissionService.validateModerationTarget(telegram, chatId, adminId, targetId);
    if (!valid) {
      return { success: false, text: errReason };
    }

    if (!(await PermissionService.canBotRestrict(telegram, chatId))) {
      return { success: false, text: '❌ I do not have permission to restrict members in this chat.' };
    }

    try {
      await telegram.banChatMember(chatId, targetId);
      await telegram.unbanChatMember(chatId, targetId);
    } catch (err) {
      console.error(`Failed to kick member ${targetId} in ${chatId}:`, err.message);
      if (err.message && err.message.includes('supergroups')) {
        return {
          success: false,
          text: '❌ **Superguruh (Supergroup) talab qilinadi!**\n\n' +
                'Guruh sozlamalaridan **Chat history for new members** ni **Visible** qiling!'
        };
      }
      return { success: false, text: `❌ Failed to remove user: ${err.message}` };
    }

    StatsRepo.incrementStat(chatId, 'kicks_count');
    await LoggingService.logAction({
      telegram,
      chatId,
      adminId,
      targetId,
      action: ModerationActions.KICK,
      reason,
      adminUsername,
      targetUsername
    });

    const mention = formatUserMention(targetId, targetUsername);
    return { success: true, text: `👢 ${mention} has been removed from the group.` };
  }

  static async warnUser({ telegram, chatId, adminId, adminUsername, targetId, targetUsername, reason = null }) {
    const { valid, reason: errReason } = await PermissionService.validateModerationTarget(telegram, chatId, adminId, targetId);
    if (!valid) {
      return { success: false, text: errReason };
    }

    const group = GroupRepo.getGroup(chatId);
    const threshold = group.warn_threshold || 3;
    const warnAction = group.warn_action || 'mute';

    const newCount = ModerationRepo.addWarning(chatId, targetId, reason);
    StatsRepo.incrementStat(chatId, 'warns_count');

    await LoggingService.logAction({
      telegram,
      chatId,
      adminId,
      targetId,
      action: ModerationActions.WARN,
      reason,
      adminUsername,
      targetUsername
    });

    const mention = formatUserMention(targetId, targetUsername);
    let responseMsg = `⚠️ ${mention} received warning ${newCount}/${threshold}.`;

    if (newCount >= threshold) {
      ModerationRepo.resetWarnings(chatId, targetId);
      if (warnAction === 'kick') {
        const { text: kickMsg } = await ModerationService.kickUser({
          telegram, chatId, adminId, adminUsername, targetId, targetUsername,
          reason: `Reached warning threshold (${threshold})`
        });
        responseMsg += `\n🚨 Warning threshold reached! ${kickMsg}`;
      } else {
        const { text: muteMsg } = await ModerationService.muteUser({
          telegram, chatId, adminId, adminUsername, targetId, targetUsername,
          durationStr: '10m', reason: `Reached warning threshold (${threshold})`
        });
        responseMsg += `\n🚨 Warning threshold reached! ${muteMsg}`;
      }
    }

    return { success: true, text: responseMsg };
  }

  static async ignoreUser({ telegram, chatId, adminId, adminUsername, targetId, targetUsername }) {
    const { valid, reason: errReason } = await PermissionService.validateModerationTarget(telegram, chatId, adminId, targetId);
    if (!valid) {
      return { success: false, text: errReason };
    }

    const added = ModerationRepo.addIgnore(chatId, targetId, adminId);
    const mention = formatUserMention(targetId, targetUsername);

    if (!added) {
      return { success: false, text: `⚠️ ${mention} is already ignored.` };
    }

    await LoggingService.logAction({
      telegram,
      chatId,
      adminId,
      targetId,
      action: ModerationActions.IGNORE,
      adminUsername,
      targetUsername
    });

    return { success: true, text: `🚫 ${mention} is now ignored.` };
  }

  static async unignoreUser({ telegram, chatId, adminId, adminUsername, targetId, targetUsername }) {
    const { valid, reason: errReason } = await PermissionService.validateModerationTarget(telegram, chatId, adminId, targetId);
    if (!valid) {
      return { success: false, text: errReason };
    }

    const removed = ModerationRepo.removeIgnore(chatId, targetId);
    const mention = formatUserMention(targetId, targetUsername);

    if (!removed) {
      return { success: false, text: `⚠️ ${mention} was not on the ignore list.` };
    }

    await LoggingService.logAction({
      telegram,
      chatId,
      adminId,
      targetId,
      action: ModerationActions.UNIGNORE,
      adminUsername,
      targetUsername
    });

    return { success: true, text: `✅ ${mention} has been removed from the ignore list.` };
  }
}

