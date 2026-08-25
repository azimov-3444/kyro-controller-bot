import { Telegraf } from 'telegraf';
import { BOT_TOKEN } from './config.js';
import { getDatabase } from './database/db.js';
import { SchedulerService } from './services/schedulerService.js';
import { startWebServer } from './web/server.js';

import {
  handleMute, handleUnmute, handleKick, handleIgnore, handleUnignore,
  handleWarn, handleWarnings, handleResetWarns
} from './handlers/moderationHandlers.js';

import {
  handleTagAll, handleAllToggle, handleAllLimit, handleAllCooldown,
  handleRepeat, handleAntilink, handleAntispam, handleAimod,
  handleWelcomeToggle, handleSetWelcome, handleRules, handleSetRules, handleLogs
} from './handlers/adminHandlers.js';

import { handleAddRule, handleDelRule, handleRulesList } from './handlers/automationHandlers.js';
import { handleStats } from './handlers/statsHandlers.js';
import { handleStartMenu, handleMenuCallback } from './handlers/menuHandlers.js';
import { handleGroupMessage, handleNewMembers } from './handlers/messageHandlers.js';

if (!BOT_TOKEN) {
  console.warn('⚠️ TELEGRAM_BOT_TOKEN environment variable is not set in .env! Update .env before launching.');
}

// 1. Initialize SQLite Database
getDatabase();

const bot = new Telegraf(BOT_TOKEN || 'DUMMY_TOKEN');

// Global Error Handler to catch any update handling errors gracefully
bot.catch((err, ctx) => {
  console.error(`Telegraf error encountered for update ${ctx?.update?.update_id}:`, err.message || err);
});

// Helper to extract command args cleanly in Telegraf
bot.use((ctx, next) => {
  if (ctx.message && ctx.message.text && ctx.message.text.startsWith('/')) {
    const parts = ctx.message.text.split(/\s+/);
    ctx.args = parts.slice(1);
  }
  return next();
});

// Menu Commands
bot.command(['start', 'menu'], handleStartMenu);

// Moderation Commands
bot.command('mute', handleMute);
bot.command('unmute', handleUnmute);
bot.command('kick', handleKick);
bot.command('ignore', handleIgnore);
bot.command('unignore', handleUnignore);
bot.command('warn', handleWarn);
bot.command('warnings', handleWarnings);
bot.command('resetwarns', handleResetWarns);

// Tag All & Admin Configuration Commands
bot.command('all', (ctx) => {
  const arg0 = ctx.args && ctx.args[0] ? ctx.args[0].toLowerCase() : '';
  if (['on', 'off'].includes(arg0)) {
    return handleAllToggle(ctx);
  }
  return handleTagAll(ctx);
});
bot.command('tagall', handleTagAll);
bot.command('alllimit', handleAllLimit);
bot.command('allcooldown', handleAllCooldown);

bot.command('repeat', handleRepeat);
bot.command('antilink', handleAntilink);
bot.command('antispam', handleAntispam);
bot.command('aimod', handleAimod);
bot.command('welcome', handleWelcomeToggle);
bot.command('setwelcome', handleSetWelcome);
bot.command('rules', handleRules);
bot.command('setrules', handleSetRules);
bot.command('logs', handleLogs);
bot.command('stats', handleStats);

// Automation Rule Commands
bot.command('addrule', handleAddRule);
bot.command('delrule', handleDelRule);
bot.command('ruleslist', handleRulesList);

// Callback Query Handler for Interactive Keyboard Menu
bot.on('callback_query', handleMenuCallback);

// Event Handlers
bot.on('new_chat_members', handleNewMembers);
bot.on('text', handleGroupMessage);

// 2. Load active mutes from Database into Scheduler
SchedulerService.loadActiveMutes(bot.telegram)
  .then(() => {
    console.log('✅ Active mute timers rehydrated successfully.');
  })
  .catch(err => {
    console.error('Error rehydrating active mutes:', err.message);
  });

// 3. Start Web Admin Panel
startWebServer();

// 4. Launch Telegram Bot Polling (with dropPendingUpdates: true to clear stale updates)
console.log('🚀 Starting Node.js Telegram Controller & Moderation Bot...');
bot.launch({ dropPendingUpdates: true })
  .then(() => {
    console.log('🤖 Bot is online and listening for updates.');
  })
  .catch(err => {
    console.error('Bot launch error (Check TELEGRAM_BOT_TOKEN):', err.message);
  });

// Enable graceful stop
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
