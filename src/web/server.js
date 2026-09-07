import express from 'express';
import { PORT } from '../config.js';
import { GroupRepo } from '../database/repositories/groupRepo.js';
import { ModerationRepo } from '../database/repositories/moderationRepo.js';
import { LogRepo } from '../database/repositories/logRepo.js';
import { AutomationRepo } from '../database/repositories/automationRepo.js';
import { StatsRepo } from '../database/repositories/statsRepo.js';

export function startWebServer() {
  const app = express();
  app.use(express.json());

  // Health check endpoints for UptimeRobot and Render (support HEAD, GET, etc. on /, /health, /api/health)
  app.all(['/', '/health', '/api/health'], (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.status(200).send('🤖 Telegram Controller Bot is active and running 24/7.');
  });

  app.get('/api/group/:chatId/overview', (req, res) => {
    const chatId = parseInt(req.params.chatId, 10);
    const group = GroupRepo.getGroup(chatId);
    const stats = StatsRepo.getStatsForChat(chatId);
    const ignoredCount = ModerationRepo.getIgnoredCount(chatId);

    res.json({ group, stats, ignoredCount });
  });

  app.get('/api/group/:chatId/logs', (req, res) => {
    const chatId = parseInt(req.params.chatId, 10);
    const logs = LogRepo.getRecentLogs(chatId, 50);
    res.json({ logs });
  });

  app.get('/api/group/:chatId/rules', (req, res) => {
    const chatId = parseInt(req.params.chatId, 10);
    const rules = AutomationRepo.getRulesForChat(chatId);
    res.json({ rules });
  });

  const serverPort = process.env.PORT || PORT || 3000;
  app.listen(serverPort, '0.0.0.0', () => {
    console.log(`🌐 Web Admin Panel & Uptime API listening on 0.0.0.0:${serverPort}`);
  });

  // Self-ping Keep-Alive mechanism (Saves server from sleeping)
  const externalUrl = process.env.RENDER_EXTERNAL_URL || 'https://kyro-controller-bot.onrender.com';
  console.log(`🔄 Self-ping keep-alive enabled for URL: ${externalUrl}`);
  setInterval(async () => {
    try {
      await fetch(`${externalUrl}/health`);
      console.log('⚡ Keep-alive self-ping successful.');
    } catch (err) {
      console.error('Self-ping error:', err.message);
    }
  }, 4 * 60 * 1000); // Self-ping every 4 minutes (before 15-min Render idle limit)
}
