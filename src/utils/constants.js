export const ModerationActions = {
  MUTE: 'MUTE',
  UNMUTE: 'UNMUTE',
  KICK: 'KICK',
  WARN: 'WARN',
  RESET_WARNS: 'RESET_WARNS',
  IGNORE: 'IGNORE',
  UNIGNORE: 'UNIGNORE',
  REPEAT: 'REPEAT',
  ANTILINK_DELETE: 'ANTILINK_DELETE',
  ANTISPAM_ACTION: 'ANTISPAM_ACTION',
  AI_MODERATION: 'AI_MODERATION',
  MASS_NOTIFICATION: 'MASS_NOTIFICATION'
};

export const TriggerTypes = {
  KEYWORD: 'keyword',
  EXACT: 'exact',
  REGEX: 'regex',
  WELCOME: 'welcome'
};

export const ActionTypes = {
  REPLY: 'reply',
  DELETE: 'delete',
  WARN: 'warn',
  NOTIFY_ADMIN: 'notify_admin'
};

export const AICategories = {
  NORMAL: 'NORMAL',
  SPAM: 'SPAM',
  ADVERTISEMENT: 'ADVERTISEMENT',
  ABUSE: 'ABUSE',
  SUSPICIOUS: 'SUSPICIOUS',
  OTHER: 'OTHER'
};
