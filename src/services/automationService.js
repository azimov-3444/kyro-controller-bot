import { UserRepo } from '../database/repositories/userRepo.js';
import { GroupRepo } from '../database/repositories/groupRepo.js';
import { ModerationRepo } from '../database/repositories/moderationRepo.js';
import { AutomationRepo } from '../database/repositories/automationRepo.js';
import { StatsRepo } from '../database/repositories/statsRepo.js';
import { PermissionService } from './permissionService.js';
import { AIService } from './aiService.js';
import { LoggingService } from './loggingService.js';
import { TriggerTypes, ActionTypes, ModerationActions, AICategories } from '../utils/constants.js';
import { formatUserMention } from '../utils/formatters.js';

// Anti-spam tracker: userId -> array of timestamps
const userMessageTimes = new Map();
const FLOOD_WINDOW_MS = 5000;
const FLOOD_MAX_MESSAGES = 5;

const LINK_REGEX = /(https?:\/\/|www\.|t\.me\/|telegram\.me\/)[^\s]+/i;

export class AutomationService {
  static async processIncomingMessage(ctx) {
    const message = ctx.message;
    if (!message || !message.from || !ctx.chat) return false;

    const chatId = ctx.chat.id;
    const user = message.from;
    const userId = user.id;
    const username = user.username;
    const firstName = user.first_name;
    const telegram = ctx.telegram;

    // Only process group/supergroup chats
    if (!['group', 'supergroup'].includes(ctx.chat.type)) {
      return false;
    }

    // 1. Update user & group member profile in DB
    UserRepo.upsertUser(userId, username, firstName);
    UserRepo.upsertGroupMember(chatId, userId, username, firstName);
    StatsRepo.incrementStat(chatId, 'messages_count');

    // 2. IGNORE LIST CHECK (CRITICAL)
    if (ModerationRepo.isIgnored(chatId, userId)) {
      console.log(`Ignored user ${userId} message in chat ${chatId}. Deleting silently.`);
      try {
        if (await PermissionService.canBotDelete(telegram, chatId)) {
          await ctx.deleteMessage();
          StatsRepo.incrementStat(chatId, 'deleted_count');
        }
      } catch (err) {
        console.error('Error deleting ignored user message:', err.message);
      }
      // SILENT HALT: Do not reply, do not warn, do not pass to AI, do not trigger rules
      return true;
    }

    // Check admin status for exemption from anti-link, anti-spam, and AI filters
    const isAdmin = await PermissionService.isAdmin(telegram, chatId, userId);
    const groupSettings = GroupRepo.getGroup(chatId);
    const text = message.text || message.caption || '';

    // 3. Anti-Link Protection (for non-admins)
    if (!isAdmin && groupSettings.antilink_enabled) {
      if (LINK_REGEX.test(text)) {
        console.log(`Link detected from non-admin ${userId} in ${chatId}. Deleting.`);
        try {
          if (await PermissionService.canBotDelete(telegram, chatId)) {
            await ctx.deleteMessage();
            StatsRepo.incrementStat(chatId, 'deleted_count');
            const mention = formatUserMention(userId, username, firstName);
            await telegram.sendMessage(chatId, `⚠️ ${mention}, links are not allowed in this group.`);
          }
        } catch (err) {
          console.error('Error executing anti-link action:', err.message);
        }
        return true;
      }
    }

    // 4. Anti-Spam / Flood Protection (for non-admins)
    if (!isAdmin && groupSettings.antispam_enabled) {
      const now = Date.now();
      let timestamps = userMessageTimes.get(userId) || [];
      timestamps = timestamps.filter(t => now - t <= FLOOD_WINDOW_MS);
      timestamps.push(now);
      userMessageTimes.set(userId, timestamps);

      if (timestamps.length > FLOOD_MAX_MESSAGES) {
        console.warn(`Flood spam detected from user ${userId} in ${chatId}.`);
        try {
          if (await PermissionService.canBotDelete(telegram, chatId)) {
            await ctx.deleteMessage();
            StatsRepo.incrementStat(chatId, 'deleted_count');
            StatsRepo.incrementStat(chatId, 'spam_count');
          }
          ModerationRepo.addWarning(chatId, userId, 'Anti-Spam Flood Detection');
          const mention = formatUserMention(userId, username, firstName);
          await telegram.sendMessage(chatId, `⚠️ ${mention}, please slow down! Excessive message frequency detected.`);
        } catch (err) {
          console.error('Error handling anti-spam flood:', err.message);
        }
        return true;
      }
    }

    // 5. AI Moderation Guard (for non-admins)
    if (!isAdmin && groupSettings.ai_moderation_enabled && text) {
      const aiResult = await AIService.classifyMessage(text);
      const { category, confidence, reason } = aiResult;

      if ([AICategories.SPAM, AICategories.ABUSE, AICategories.ADVERTISEMENT].includes(category) && confidence >= 0.90) {
        console.log(`AI Moderation flagged message from ${userId}: ${category} (${confidence})`);
        try {
          if (await PermissionService.canBotDelete(telegram, chatId)) {
            await ctx.deleteMessage();
            StatsRepo.incrementStat(chatId, 'deleted_count');
            StatsRepo.incrementStat(chatId, 'spam_count');
          }

          const warnCount = ModerationRepo.addWarning(chatId, userId, `AI Mod Flag: ${category}`);
          const mention = formatUserMention(userId, username, firstName);
          const threshold = groupSettings.warn_threshold || 3;

          await telegram.sendMessage(
            chatId,
            `🤖 [AI Guard] ${mention}'s message was removed (${category}). Warning ${warnCount}/${threshold}.`
          );

          await LoggingService.logAction({
            telegram,
            chatId,
            adminId: (await telegram.getMe()).id,
            targetId: userId,
            action: ModerationActions.AI_MODERATION,
            reason: `Category: ${category}, Confidence: ${(confidence * 100).toFixed(0)}%, Details: ${reason}`,
            targetUsername: username
          });
        } catch (err) {
          console.error('Error executing AI moderation action:', err.message);
        }
        return true;
      }
    }

    // 6. Custom Automation Rules Engine
    const rules = AutomationRepo.getRulesForChat(chatId);
    for (const rule of rules) {
      const trigType = rule.trigger_type;
      const trigVal = rule.trigger_value;
      const actType = rule.action_type;
      const actVal = rule.action_value;

      let matched = false;
      if (trigType === TriggerTypes.EXACT && text.trim().toLowerCase() === trigVal.trim().toLowerCase()) {
        matched = true;
      } else if (trigType === TriggerTypes.KEYWORD && text.toLowerCase().includes(trigVal.toLowerCase())) {
        matched = true;
      } else if (trigType === TriggerTypes.REGEX) {
        try {
          const reg = new RegExp(trigVal, 'i');
          if (reg.test(text)) matched = true;
        } catch {}
      }

      if (matched) {
        console.log(`Automation rule #${rule.id} matched in chat ${chatId}`);
        await AutomationService.executeRuleAction(ctx, actType, actVal);
        return true;
      }
    }

    return false;
  }

  static async executeRuleAction(ctx, actionType, actionValue) {
    const chatId = ctx.chat.id;
    const user = ctx.from;
    const telegram = ctx.telegram;

    if (actionType === ActionTypes.REPLY) {
      const replyText = actionValue.replace('{user}', user ? user.first_name : 'user');
      await ctx.reply(replyText);
    } else if (actionType === ActionTypes.DELETE) {
      if (await PermissionService.canBotDelete(telegram, chatId)) {
        await ctx.deleteMessage();
        StatsRepo.incrementStat(chatId, 'deleted_count');
      }
    } else if (actionType === ActionTypes.WARN) {
      if (user) {
        ModerationRepo.addWarning(chatId, user.id, 'Automation Rule Trigger');
        const mention = formatUserMention(user.id, user.username, user.first_name);
        await telegram.sendMessage(chatId, `⚠️ ${mention} triggered a warning rule: ${actionValue}`);
      }
    } else if (actionType === ActionTypes.NOTIFY_ADMIN) {
      const mention = user ? formatUserMention(user.id, user.username, user.first_name) : 'Unknown';
      await telegram.sendMessage(
        chatId,
        `🔔 **[ADMIN NOTIFICATION]** User ${mention} triggered notification: ${actionValue}`,
        { parse_mode: 'Markdown' }
      );
    }
  }
}
