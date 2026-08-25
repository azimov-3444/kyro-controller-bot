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

  // Health check endpoint for Render.com health checks
  app.get('/', (req, res) => {
    res.send('🤖 Telegram Controller Bot is active and running.');
  });

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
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
    console.log(`🌐 Web Admin Panel REST API listening on 0.0.0.0:${serverPort}`);
  });
}
