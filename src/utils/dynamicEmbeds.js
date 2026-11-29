const { EmbedBuilder } = require('discord.js');
const { getWhitelistConfig } = require('./database');

/**
 * Embed de whitelist iniciada (dinâmico baseado na configuração)
 */
function whitelistStartedEmbedDynamic(user, guildId) {
  const config = getWhitelistConfig(guildId) || {};
  const idType = config.db_id_type || 'numeric';
  
  let instructions = '';
  let footerText = '';
  
  if (config.instructions) {
    instructions = config.instructions;
    footerText = idType === 'numeric'
      ? 'Envie somente seu ID numérico. Nunca envie senha ou token.'
      : 'Envie seu Steam ID no formato indicado. Nunca envie senha ou token.';
  } else if (idType === 'numeric') {
    instructions = `**Como obter seu ID:**\n1. Conecte no servidor e crie seu personagem (se ainda não tiver)\n2. No jogo, vai abrir uma tela apos criar o personagem, façao seu registro e e copie o seu ID(Ex: \`/id\`)\n3. **Copie apenas o número do seu ID** (Ex: \`2010\`, \`1\`, \`4\`, etc.)\n\n**Envie seu ID de Personagem abaixo:** (Apenas o número)`;
    footerText = 'Formato correto: Apenas números (ex: 2025)';
  } else if (idType === 'steam') {
    instructions = '**Como obter seu Steam ID:**\n1. Abra o Steam e consulte seu identificador Steam.\n2. Envie o valor no formato `steam:11000013c14b01f`.\n\nEnvie somente o identificador solicitado. O bot verificará no banco do servidor.';
    footerText = 'Formato: steam: seguido de 15 caracteres hexadecimais';
  }
  
  return new EmbedBuilder()
    .setTitle('📝 Whitelist Iniciada')
    .setDescription(
      `Olá ${user}, bem-vindo ao processo de whitelist!\n\n${instructions}\n\n` +
      'A IA pode orientar sobre as etapas. Depois que você enviar o ID, o bot valida o formato e consulta o banco; ' +
      'se o registro estiver correto e ainda não aprovado, a whitelist é aprovada automaticamente. ' +
      'Mensagens podem ser processadas pela OpenAI; não envie senhas, tokens ou dados de pagamento.'
    )
    .setColor(0xf1c40f)
    .setFooter({ text: footerText })
    .setTimestamp();
}

module.exports = {
  whitelistStartedEmbedDynamic
};
