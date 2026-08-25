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

  // REST API Endpoints for Web Dashboard
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.get('/api/group/:chatId/overview', (req, res) => {
    const chatId = parseInt(req.params.chatId, 10);
    const group = GroupRepo.getGroup(chatId);
    const stats = StatsRepo.getStatsForChat(chatId);
    const ignoredCount = ModerationRepo.getIgnoredCount(chatId);

    res.json({
      group,
      stats,
      ignoredCount
    });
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

  app.listen(PORT, () => {
    console.log(`🌐 Web Admin Panel REST API listening on port ${PORT}`);
  });
}
