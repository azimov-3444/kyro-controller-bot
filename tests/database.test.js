import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';
import os from 'os';

import { getDatabase } from '../src/database/db.js';
import { UserRepo } from '../src/database/repositories/userRepo.js';
import { GroupRepo } from '../src/database/repositories/groupRepo.js';
import { ModerationRepo } from '../src/database/repositories/moderationRepo.js';
import { AutomationRepo } from '../src/database/repositories/automationRepo.js';
import { LogRepo } from '../src/database/repositories/logRepo.js';
import { StatsRepo } from '../src/database/repositories/statsRepo.js';

let tempDbPath = '';

beforeEach(() => {
  tempDbPath = path.join(os.tmpdir(), `test_bot_${Date.now()}_${Math.random().toString(36).slice(2)}.db`);
  getDatabase(tempDbPath);
});

afterEach(() => {
  if (fs.existsSync(tempDbPath)) {
    try { fs.unlinkSync(tempDbPath); } catch {}
  }
});

test('UserRepo - upsert & query user and group_members', () => {
  UserRepo.upsertUser(12345, 'john_doe', 'John');
  const user = UserRepo.getUserById(12345);
  assert.ok(user);
  assert.strictEqual(user.username, 'john_doe');

  const userByName = UserRepo.getUserByUsername('@john_doe');
  assert.ok(userByName);
  assert.strictEqual(userByName.telegram_user_id, 12345);

  // Group members test for mass operations
  const chatId = -1001122;
  UserRepo.upsertGroupMember(chatId, 12345, 'john_doe', 'John');
  UserRepo.upsertGroupMember(chatId, 67890, 'alice', 'Alice');

  const members = UserRepo.getGroupMembers(chatId);
  assert.strictEqual(members.length, 2);
});

test('GroupRepo - get & update group settings', () => {
  const group = GroupRepo.getGroup(-1001234);
  assert.ok(group);
  assert.strictEqual(group.warn_threshold, 3);

  GroupRepo.updateGroupSetting(-1001234, 'antilink_enabled', 1);
  const updated = GroupRepo.getGroup(-1001234);
  assert.strictEqual(updated.antilink_enabled, 1);
});

test('ModerationRepo - warnings, mutes, ignores', () => {
  const chatId = -100999;
  const userId = 777;

  // Warnings
  assert.strictEqual(ModerationRepo.addWarning(chatId, userId, 'Spam'), 1);
  assert.strictEqual(ModerationRepo.addWarning(chatId, userId, 'Link'), 2);
  assert.strictEqual(ModerationRepo.getWarnings(chatId, userId), 2);
  ModerationRepo.resetWarnings(chatId, userId);
  assert.strictEqual(ModerationRepo.getWarnings(chatId, userId), 0);

  // Ignores
  assert.strictEqual(ModerationRepo.addIgnore(chatId, userId, 111), true);
  assert.strictEqual(ModerationRepo.isIgnored(chatId, userId), true);
  assert.strictEqual(ModerationRepo.removeIgnore(chatId, userId), true);
  assert.strictEqual(ModerationRepo.isIgnored(chatId, userId), false);

  // Mutes
  const untilIso = new Date(Date.now() + 3600000).toISOString().replace('T', ' ').substring(0, 19);
  const muteId = ModerationRepo.addMute(chatId, userId, untilIso, 'Test mute');
  assert.ok(muteId > 0);
  const activeMutes = ModerationRepo.getActiveMutes();
  assert.ok(activeMutes.length > 0);
});

test('AutomationRepo - add, list, delete rules', () => {
  const chatId = -100888;
  const ruleId = AutomationRepo.addRule(chatId, 'keyword', 'price', 'reply', 'Contact admin');
  assert.ok(ruleId > 0);

  const rules = AutomationRepo.getRulesForChat(chatId);
  assert.strictEqual(rules.length, 1);
  assert.strictEqual(rules[0].trigger_value, 'price');

  const deleted = AutomationRepo.deleteRule(chatId, ruleId);
  assert.strictEqual(deleted, true);
  assert.strictEqual(AutomationRepo.getRulesForChat(chatId).length, 0);
});

test('LogRepo & StatsRepo - audit log & stats', () => {
  const chatId = -100555;
  const logId = LogRepo.addLog(chatId, 111, 222, 'MUTE', 'Reason text');
  assert.ok(logId > 0);

  const logs = LogRepo.getRecentLogs(chatId, 5);
  assert.strictEqual(logs.length, 1);
  assert.strictEqual(logs[0].action, 'MUTE');

  StatsRepo.incrementStat(chatId, 'messages_count', 5);
  const stats = StatsRepo.getStatsForChat(chatId);
  assert.strictEqual(stats.today.messages_count, 5);
});
