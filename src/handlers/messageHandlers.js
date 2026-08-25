import { AutomationService } from '../services/automationService.js';
import { GroupRepo } from '../database/repositories/groupRepo.js';
import { UserRepo } from '../database/repositories/userRepo.js';
import { formatUserMention } from '../utils/formatters.js';

export async function handleGroupMessage(ctx) {
  if (!ctx.message) return;
  // Route update through automation pipeline
  await AutomationService.processIncomingMessage(ctx);
}

export async function handleNewMembers(ctx) {
  const message = ctx.message;
  if (!message || !message.new_chat_members) return;

  const chatId = ctx.chat.id;
  const group = GroupRepo.getGroup(chatId);

  for (const member of message.new_chat_members) {
    if (member.is_bot) continue;

    UserRepo.upsertUser(member.id, member.username, member.first_name);
    UserRepo.upsertGroupMember(chatId, member.id, member.username, member.first_name);

    if (group.welcome_enabled) {
      const template = group.welcome_message || 'Welcome to {group}, {user}!';
      const mention = formatUserMention(member.id, member.username, member.first_name);
      const welcomeText = template
        .replace('{user}', mention)
        .replace('{group}', ctx.chat.title || 'the group');

      try {
        await ctx.reply(welcomeText, { parse_mode: 'Markdown' });
      } catch (err) {
        console.error(`Failed to send welcome message in ${chatId}:`, err.message);
      }
    }
  }
}
