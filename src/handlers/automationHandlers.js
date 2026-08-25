import { PermissionService } from '../services/permissionService.js';
import { AutomationRepo } from '../database/repositories/automationRepo.js';
import { TriggerTypes, ActionTypes } from '../utils/constants.js';

export async function handleAddRule(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  const text = (ctx.args || []).join(' ');
  if (!text.includes('->')) {
    return ctx.reply(
      'ℹ️ **Usage:** `/addrule <trigger_type> <trigger> -> <action_type> <action>`\n\n' +
      '**Trigger Types:** `keyword`, `exact`, `regex`\n' +
      '**Action Types:** `reply`, `delete`, `warn`, `notify_admin`\n\n' +
      '**Examples:**\n' +
      '`/addrule keyword price -> reply Contact support`\n' +
      '`/addrule exact hello -> reply Hello 👋`',
      { parse_mode: 'Markdown' }
    );
  }

  try {
    const [left, right] = text.split('->');
    const leftParts = left.trim().split(/\s+/);
    const rightParts = right.trim().split(/\s+/);

    if (leftParts.length < 2) {
      return ctx.reply('❌ Invalid trigger syntax. Specify trigger_type and trigger_value.');
    }

    const triggerType = leftParts[0].toLowerCase();
    const triggerValue = leftParts.slice(1).join(' ').trim();

    const actionType = rightParts[0].toLowerCase();
    const actionValue = rightParts.slice(1).join(' ').trim();

    const validTriggers = Object.values(TriggerTypes);
    const validActions = Object.values(ActionTypes);

    if (!validTriggers.includes(triggerType)) {
      return ctx.reply(`❌ Invalid trigger type '${triggerType}'. Must be one of: ${validTriggers.join(', ')}`);
    }

    if (!validActions.includes(actionType)) {
      return ctx.reply(`❌ Invalid action type '${actionType}'. Must be one of: ${validActions.join(', ')}`);
    }

    const ruleId = AutomationRepo.addRule(chatId, triggerType, triggerValue, actionType, actionValue);

    await ctx.reply(
      `⚡ **Automation Rule #${ruleId} Added!**\n` +
      `• **Trigger:** \`${triggerType}\` -> \`${triggerValue}\`\n` +
      `• **Action:** \`${actionType}\` -> \`${actionValue}\``,
      { parse_mode: 'Markdown' }
    );
  } catch (err) {
    console.error('Error adding rule:', err.message);
    await ctx.reply('❌ Error adding automation rule. Check syntax.');
  }
}

export async function handleDelRule(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  const args = ctx.args || [];
  if (args.length === 0 || isNaN(parseInt(args[0], 10))) {
    return ctx.reply('ℹ️ **Usage:** `/delrule <rule_id>`', { parse_mode: 'Markdown' });
  }

  const ruleId = parseInt(args[0], 10);
  const deleted = AutomationRepo.deleteRule(chatId, ruleId);
  if (deleted) {
    await ctx.reply(`✅ Automation rule #${ruleId} has been deleted.`);
  } else {
    await ctx.reply(`❌ Rule #${ruleId} not found.`);
  }
}

export async function handleRulesList(ctx) {
  const chatId = ctx.chat?.id;
  const user = ctx.from;
  if (!chatId || !user) return;

  if (!(await PermissionService.isAdmin(ctx.telegram, chatId, user.id))) {
    return ctx.reply('❌ You do not have permission to use this command.');
  }

  const rules = AutomationRepo.getRulesForChat(chatId);
  if (!rules || rules.length === 0) {
    return ctx.reply('⚡ No active automation rules for this group.');
  }

  const lines = ['⚡ **ACTIVE AUTOMATION RULES**\n'];
  for (const r of rules) {
    lines.push(`• **Rule #${r.id}**: \`[${r.trigger_type}]\` "${r.trigger_value}" ➔ \`[${r.action_type}]\` "${r.action_value}"`);
  }

  await ctx.reply(lines.join('\n'), { parse_mode: 'Markdown' });
}
