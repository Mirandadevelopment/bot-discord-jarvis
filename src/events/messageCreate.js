const logger = require('../utils/system-logs');
const { handleWhitelistMessage } = require('../handlers/whitelistHandler');
const { isGuildAllowed } = require('../utils/instanceGuard');
const { getTicketByChannel, getTicketConfig } = require('../utils/database');
const { answerQuestion } = require('../utils/aiService');

const assistantCooldowns = new Map();
const ASSISTANT_COOLDOWN_MS = 15000;

async function handleTicketAssistant(message, ticket) {
  if (!process.env.OPENAI_API_KEY || ticket.user_id !== message.author.id) return;

  const now = Date.now();
  const lastResponseAt = assistantCooldowns.get(message.channel.id) || 0;
  if (now - lastResponseAt < ASSISTANT_COOLDOWN_MS) return;
  assistantCooldowns.set(message.channel.id, now);

  const config = getTicketConfig(message.guildId);
  try {
    const recentMessages = await message.channel.messages.fetch({ limit: 8 });
    const history = [...recentMessages.values()]
      .filter(item => item.id !== message.id && item.content?.trim())
      .sort((left, right) => left.createdTimestamp - right.createdTimestamp)
      .map(item => ({
        role: item.author.bot ? 'assistant' : 'user',
        content: item.content
      }));

    const response = await answerQuestion({
      guildId: message.guildId,
      question: message.content,
      scope: 'support',
      category: ticket.category,
      history
    });
    await message.reply({ content: response, allowedMentions: { parse: [] } });
  } catch (error) {
    assistantCooldowns.delete(message.channel.id);
    throw error;
  }

  if (assistantCooldowns.size > 2000) {
    for (const [channelId, createdAt] of assistantCooldowns) {
      if (now - createdAt > ASSISTANT_COOLDOWN_MS * 10) assistantCooldowns.delete(channelId);
    }
  }
}

module.exports = {
  name: 'messageCreate',
  async execute(message, client) {
    // Ignora mensagens de bots
    if (message.author.bot) return;

    // Ignora mensagens em DM
    if (!message.guild) return;
    if (!isGuildAllowed(message.guild.id)) return;

    try {
      // Verifica se é um canal de whitelist privado
      const { getPendingWhitelistByChannel } = require('../utils/database');
      const pendingWhitelist = getPendingWhitelistByChannel(message.channel.id);

      if (pendingWhitelist && pendingWhitelist.user_id === message.author.id) {
        await handleWhitelistMessage(message, client, pendingWhitelist);
        return;
      }

      const ticket = getTicketByChannel(message.channel.id);
      if (ticket) {
        await handleTicketAssistant(message, ticket);
      }
    } catch (error) {
      logger.consoleLog('error', `Erro ao processar mensagem: ${error.message}`);
      console.error(error);
    }
  }
};
