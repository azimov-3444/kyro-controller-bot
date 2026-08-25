/**
 * Formats a user reference as a clickable markdown mention or @username.
 * If user has username: returns @username
 * If no username: returns [FirstName](tg://user?id=12345) (never @123456789)
 */
export function formatUserMention(userId, username = null, firstName = null) {
  if (username) {
    const cleanUsername = username.replace(/^@/, '');
    return `@${cleanUsername}`;
  }
  const name = firstName ? firstName.replace(/[[\]()]/g, '') : `User ${userId}`;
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
