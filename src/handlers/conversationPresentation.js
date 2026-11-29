const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');

function createWelcomeEmbed({ identity, memories, welcomeText, topCategories }) {
    let greeting = `Olá, **${identity.current}**!`;
    if (identity.changed) {
        greeting += `\nNotei sua mudança de nome (anteriormente **${identity.previous}**), ficou fantástico!`;
    }

    const embed = new EmbedBuilder()
        .setTitle('🤖 Protocolo Jarvis - Atendimento de Elite')
        .setDescription(
            `${greeting}\n\n` +
            '*É uma honra tê-lo conosco novamente. Estou processando sua solicitação com prioridade máxima.*\n\n' +
            `${welcomeText}\n\n` +
            (memories.length
                ? `*Lembro-me de nossa última interação sobre ${memories[0].interaction_type}. Gostaria de continuar ou iniciar algo novo?*\n\n`
                : '') +
            '**Em que posso ser útil neste momento? Por favor, selecione uma diretriz:**'
        )
        .setColor(0x00FFFF)
        .setTimestamp()
        .setFooter({ text: 'IA de Atendimento | Evoluindo sempre para melhor atendê-lo.' });

    if (topCategories.length) {
        embed.addFields({
            name: '🌟 Recomendações (Mais pedidos)',
            value: topCategories.map(category => `• ${category.category_chosen}`).join('\n')
        });
    }

    return embed;
}

function createWelcomeComponents({ identity, conversationId, categories, whitelistEnabled }) {
    const rows = [];
    let row = new ActionRowBuilder();
    const pushRow = () => {
        if (row.components.length) rows.push(row);
        row = new ActionRowBuilder();
    };

    const voiceEnabled = identity.voice_enabled === 1;
    row.addComponents(
        new ButtonBuilder()
            .setCustomId(`ai_toggle_voice_${conversationId}`)
            .setLabel(voiceEnabled ? 'Silenciar Jarvis' : 'Ativar Voz do Jarvis')
            .setEmoji(voiceEnabled ? '🔊' : '🔇')
            .setStyle(voiceEnabled ? ButtonStyle.Danger : ButtonStyle.Success)
    );

    if (whitelistEnabled) {
        row.addComponents(
            new ButtonBuilder()
                .setCustomId(`ai_choice_whitelist_${conversationId}`)
                .setLabel('Whitelist')
                .setEmoji('📝')
                .setStyle(ButtonStyle.Primary)
        );
    }

    for (const category of categories) {
        if (row.components.length === 5) pushRow();
        row.addComponents(
            new ButtonBuilder()
                .setCustomId(`ai_choice_ticket_${category.id}_${conversationId}`)
                .setLabel(category.name)
                .setEmoji(category.emoji || '🎫')
                .setStyle(ButtonStyle.Secondary)
        );
    }

    pushRow();
    return rows;
}

module.exports = {
    createWelcomeEmbed,
    createWelcomeComponents
};
