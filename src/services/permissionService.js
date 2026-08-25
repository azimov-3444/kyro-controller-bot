export class PermissionService {
  static async isAdmin(telegram, chatId, userId) {
    try {
      const member = await telegram.getChatMember(chatId, userId);
      return ['administrator', 'creator'].includes(member.status);
    } catch (err) {
      console.error(`Error checking admin status for user ${userId} in ${chatId}:`, err.message);
      return false;
    }
  }

  static async isOwner(telegram, chatId, userId) {
    try {
      const member = await telegram.getChatMember(chatId, userId);
      return member.status === 'creator';
    } catch (err) {
      console.error(`Error checking owner status for user ${userId} in ${chatId}:`, err.message);
      return false;
    }
  }

  static async canBotRestrict(telegram, chatId) {
    try {
      const me = await telegram.getMe();
      const botMember = await telegram.getChatMember(chatId, me.id);
      if (botMember.status !== 'administrator') return false;
      return botMember.can_restrict_members !== false;
    } catch (err) {
      console.error(`Error checking bot restrict rights in ${chatId}:`, err.message);
      return false;
    }
  }

  static async canBotDelete(telegram, chatId) {
    try {
      const me = await telegram.getMe();
      const botMember = await telegram.getChatMember(chatId, me.id);
      if (botMember.status !== 'administrator') return false;
      return botMember.can_delete_messages !== false;
    } catch (err) {
      console.error(`Error checking bot delete rights in ${chatId}:`, err.message);
      return false;
    }
  }

  static async validateModerationTarget(telegram, chatId, adminId, targetId) {
    if (adminId === targetId) {
      return { valid: false, reason: '❌ You cannot perform moderation actions on yourself.' };
    }

    try {
      const me = await telegram.getMe();
      if (targetId === me.id) {
        return { valid: false, reason: '❌ I cannot perform moderation actions on myself.' };
      }

      const targetMember = await telegram.getChatMember(chatId, targetId);
      if (targetMember.status === 'creator') {
        return { valid: false, reason: '❌ Target user is the group owner and cannot be moderated.' };
      }

      if (targetMember.status === 'administrator') {
        const adminMember = await telegram.getChatMember(chatId, adminId);
        if (adminMember.status !== 'creator') {
          return { valid: false, reason: '❌ Administrators cannot perform moderation actions on other administrators.' };
        }
      }
    } catch (err) {
      console.warn(`Could not verify target member ${targetId} in ${chatId}:`, err.message);
    }

    return { valid: true, reason: null };
  }
}
