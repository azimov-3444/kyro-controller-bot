import { UserRepo } from '../database/repositories/userRepo.js';
import { ModerationRepo } from '../database/repositories/moderationRepo.js';
import { PermissionService } from '../services/permissionService.js';
import { ModerationService } from '../services/moderationService.js';
import { parseDuration } from '../utils/durationParser.js';
import { formatUserMention } from '../utils/formatters.js';

async function resolveTarget(ctx) {
  const message = ctx.message;
  if (!message) return { targetId: null, targetUsername: null };

  // 1. Reply-to message target
  if (message.reply_to_message && message.reply_to_message.from) {
    const targetUser = message.reply_to_message.from;
    UserRepo.upsertUser(targetUser.id, targetUser.username, targetUser.first_name);
    return { targetId: targetUser.id, targetUsername: targetUser.username };
  }

  // 2. Text Mention entity target
  if (message.entities) {
    const textMention = message.entities.find(e => e.type === 'text_mention' && e.user);
    if (textMention) {
      const targetUser = textMention.user;
      UserRepo.upsertUser(targetUser.id, targetUser.username, targetUser.first_name);
      return { targetId: targetUser.id, targetUsername: targetUser.username };
    }
  }

  // 3. Command argument target (@username or numeric user ID)
  const args = ctx.args || [];
  for (const arg of args) {
    const cleanArg = arg.trim();
    if (/^\d+$/.test(cleanArg)) {
      const userId = parseInt(cleanArg, 10);
      const user = UserRepo.getUserById(userId);
      return { targetId: userId, targetUsername: user ? user.username : null };
    } else if (cleanArg.startsWith('@')) {
      const user = UserRepo.getUserByUsername(cleanArg);
      if (user) {
        return { targetId: user.telegram_user_id, targetUsername: user.username };
      } else {
        return { targetId: null, targetUsername: cleanArg.replace(/^@/, '') };
      }
    }
  }

  return { targetId: null, targetUsername: null };
}

export async function handleMute(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!['group', 'supergroup'].includes(ctx.chat.type)) {
    return ctx.reply('❌ Moderation commands can only be used inside groups.');
  }

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  let targetId = null;
  let targetUsername = null;
  let durationStr = null;
  let reason = null;

  const message = ctx.message;
  const args = ctx.args || [];

  // 1. Reply-to message handling
  if (message && message.reply_to_message && message.reply_to_message.from) {
    const targetUser = message.reply_to_message.from;
    targetId = targetUser.id;
    targetUsername = targetUser.username;
    UserRepo.upsertUser(targetUser.id, targetUser.username, targetUser.first_name);

    if (args.length > 0 && parseDuration(args[0])) {
      durationStr = args[0];
      reason = args.slice(1).join(' ') || null;
    } else if (args.length > 1 && (args[0].startsWith('@') || /^\d+$/.test(args[0])) && parseDuration(args[1])) {
      durationStr = args[1];
      reason = args.slice(2).join(' ') || null;
    } else if (args.length > 0 && parseDuration(args[args.length - 1])) {
      durationStr = args[args.length - 1];
      reason = args.slice(0, -1).join(' ') || null;
    } else {
      durationStr = '10m';
      reason = args.join(' ') || null;
    }
  } else {
    // 2. Mention / Argument target handling
    if (message && message.entities) {
      const textMention = message.entities.find(e => e.type === 'text_mention' && e.user);
      if (textMention) {
        targetId = textMention.user.id;
        targetUsername = textMention.user.username;
        UserRepo.upsertUser(textMention.user.id, textMention.user.username, textMention.user.first_name);
      }
    }

    let foundTargetArgIndex = -1;
    let foundDurationArgIndex = -1;

    for (let i = 0; i < args.length; i++) {
      const arg = args[i].trim();
      if (foundDurationArgIndex === -1 && parseDuration(arg)) {
        foundDurationArgIndex = i;
      } else if (!targetId && foundTargetArgIndex === -1) {
        if (/^\d+$/.test(arg)) {
          const uId = parseInt(arg, 10);
          const u = UserRepo.getUserById(uId);
          targetId = uId;
          targetUsername = u ? u.username : null;
          foundTargetArgIndex = i;
        } else if (arg.startsWith('@')) {
          const u = UserRepo.getUserByUsername(arg);
          if (u) {
            targetId = u.telegram_user_id;
            targetUsername = u.username;
          } else {
            targetUsername = arg.replace(/^@/, '');
          }
          foundTargetArgIndex = i;
        }
      }
    }

    if (foundDurationArgIndex !== -1) {
      durationStr = args[foundDurationArgIndex];
    } else {
      durationStr = '10m';
    }

    const reasonArgs = args.filter((_, idx) => idx !== foundTargetArgIndex && idx !== foundDurationArgIndex);
    reason = reasonArgs.join(' ') || null;
  }

  if (!targetId && targetUsername) {
    return ctx.reply(`❌ User @${targetUsername} was not found in database. The target user must reply to a message or send a message in the group first.`, { parse_mode: 'Markdown' });
  }

  if (!targetId) {
    return ctx.reply(
      'ℹ️ **Usage:**\n' +
      '• Reply to user\'s message: `/mute 10m [reason]`\n' +
      '• By username/ID: `/mute @username 10m [reason]`\n' +
      '• Example durations: `10m`, `1h`, `2d`',
      { parse_mode: 'Markdown' }
    );
  }

  const result = await ModerationService.muteUser({
    telegram: ctx.telegram,
    chatId,
    adminId: user.id,
    adminUsername: user.username,
    targetId,
    targetUsername,
    durationStr,
    reason
  });

  await ctx.reply(result.text, { parse_mode: 'Markdown' });
}

export async function handleUnmute(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!['group', 'supergroup'].includes(ctx.chat.type)) {
    return ctx.reply('❌ Moderation commands can only be used inside groups.');
  }

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  const { targetId, targetUsername } = await resolveTarget(ctx);
  if (!targetId) {
    return ctx.reply('ℹ️ **Usage:** Reply to user or specify username:\n`/unmute @john`', { parse_mode: 'Markdown' });
  }

  const result = await ModerationService.unmuteUser({
    telegram: ctx.telegram,
    chatId,
    adminId: user.id,
    adminUsername: user.username,
    targetId,
    targetUsername
  });

  await ctx.reply(result.text, { parse_mode: 'Markdown' });
}

export async function handleKick(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!['group', 'supergroup'].includes(ctx.chat.type)) {
    return ctx.reply('❌ Moderation commands can only be used inside groups.');
  }

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  const { targetId, targetUsername } = await resolveTarget(ctx);
  if (!targetId) {
    return ctx.reply('ℹ️ **Usage:** Reply to user or specify username:\n`/kick @john`', { parse_mode: 'Markdown' });
  }

  const args = ctx.args || [];
  const reason = args.slice(1).join(' ') || null;

  const result = await ModerationService.kickUser({
    telegram: ctx.telegram,
    chatId,
    adminId: user.id,
    adminUsername: user.username,
    targetId,
    targetUsername,
    reason
  });

  await ctx.reply(result.text, { parse_mode: 'Markdown' });
}

export async function handleIgnore(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!['group', 'supergroup'].includes(ctx.chat.type)) {
    return ctx.reply('❌ Moderation commands can only be used inside groups.');
  }

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  const { targetId, targetUsername } = await resolveTarget(ctx);
  if (!targetId) {
    return ctx.reply('ℹ️ **Usage:** Reply to user or specify username:\n`/ignore @john`', { parse_mode: 'Markdown' });
  }

  const result = await ModerationService.ignoreUser({
    telegram: ctx.telegram,
    chatId,
    adminId: user.id,
    adminUsername: user.username,
    targetId,
    targetUsername
  });

  await ctx.reply(result.text, { parse_mode: 'Markdown' });
}

export async function handleUnignore(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!['group', 'supergroup'].includes(ctx.chat.type)) {
    return ctx.reply('❌ Moderation commands can only be used inside groups.');
  }

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  const { targetId, targetUsername } = await resolveTarget(ctx);
  if (!targetId) {
    return ctx.reply('ℹ️ **Usage:** Reply to user or specify username:\n`/unignore @john`', { parse_mode: 'Markdown' });
  }

  const result = await ModerationService.unignoreUser({
    telegram: ctx.telegram,
    chatId,
    adminId: user.id,
    adminUsername: user.username,
    targetId,
    targetUsername
  });

  await ctx.reply(result.text, { parse_mode: 'Markdown' });
}

export async function handleWarn(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!['group', 'supergroup'].includes(ctx.chat.type)) {
    return ctx.reply('❌ Moderation commands can only be used inside groups.');
  }

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  const { targetId, targetUsername } = await resolveTarget(ctx);
  if (!targetId) {
    return ctx.reply('ℹ️ **Usage:** Reply to user or specify username:\n`/warn @john [reason]`', { parse_mode: 'Markdown' });
  }

  const args = ctx.args || [];
  const reason = args.slice(1).join(' ') || null;

  const result = await ModerationService.warnUser({
    telegram: ctx.telegram,
    chatId,
    adminId: user.id,
    adminUsername: user.username,
    targetId,
    targetUsername,
    reason
  });

  await ctx.reply(result.text, { parse_mode: 'Markdown' });
}

export async function handleWarnings(ctx) {
  const chatId = ctx.chat?.id;
  if (!chatId) return;

  const { targetId, targetUsername } = await resolveTarget(ctx);
  if (!targetId) {
    return ctx.reply('ℹ️ **Usage:** Reply to user or specify username:\n`/warnings @john`', { parse_mode: 'Markdown' });
  }

  const count = ModerationRepo.getWarnings(chatId, targetId);
  const mention = formatUserMention(targetId, targetUsername);
  await ctx.reply(`⚠️ ${mention} has ${count} warning(s).`, { parse_mode: 'Markdown' });
}

export async function handleResetWarns(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!['group', 'supergroup'].includes(ctx.chat.type)) {
    return ctx.reply('❌ Moderation commands can only be used inside groups.');
  }

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  const { targetId, targetUsername } = await resolveTarget(ctx);
  if (!targetId) {
    return ctx.reply('ℹ️ **Usage:** Reply to user or specify username:\n`/resetwarns @john`', { parse_mode: 'Markdown' });
  }

  ModerationRepo.resetWarnings(chatId, targetId);
  const mention = formatUserMention(targetId, targetUsername);
  await ctx.reply(`✅ Warnings reset for ${mention}.`, { parse_mode: 'Markdown' });
}
