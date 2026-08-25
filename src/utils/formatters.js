/**
 * Formats a user reference as a clickable markdown mention or @username.
 */
export function formatUserMention(userId, username = null, firstName = null) {
  if (username) {
    const cleanUsername = username.replace(/^@/, '');
    return `@${cleanUsername}`;
  }
  const name = firstName || `User ${userId}`;
  return `[${name}](tg://user?id=${userId})`;
}

/**
 * Formats a Date object or ISO string to readable UTC string.
 */
export function formatDateTime(dateInput) {
  if (!dateInput) return 'N/A';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return String(dateInput);
  return d.toISOString().replace('T', ' ').substring(0, 19) + ' UTC';
}
