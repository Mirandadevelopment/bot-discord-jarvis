const {
    createAIConversation,
    getActiveAIConversation,
    updateAIConversation,
    getTicketCategories,
    getWhitelistConfig,
    saveAILearningData,
    getTopCategories,
    getRecentMemories,
    trackUserIdentity,
    getAIKnowledge,
    addRecentMemory,
    toggleUserVoice
} = require('../utils/database');
const { errorEmbed } = require('../utils/embeds');
const { createWelcomeEmbed, createWelcomeComponents } = require('./conversationPresentation');

async function handleAIStart(interaction) {
    await interaction.deferReply({ ephemeral: true });

    let conversation = getActiveAIConversation(interaction.guildId, interaction.user.id);
    if (!conversation) {
        const id = createAIConversation(interaction.guildId, interaction.user.id);
        conversation = {
            id,
            current_state: JSON.stringify({ step: 'welcome' })
        };
    }

    const state = typeof conversation.current_state === 'string'
        ? JSON.parse(conversation.current_state)
        : conversation.current_state;

    if (state?.step !== 'welcome') {
        return interaction.editReply({
            embeds: [errorEmbed(
                'Atendimento em Curso',
                'Você já possui um atendimento iniciado. Por favor, siga as instruções no canal correspondente.'
            )]
        });
    }

    await sendWelcomeMessage(interaction, conversation.id);
}

async function sendWelcomeMessage(interaction, conversationId) {
    const guildId = interaction.guildId;
    const userId = interaction.user.id;
    const identity = trackUserIdentity(userId, guildId, interaction.member.displayName);
    const memories = getRecentMemories(userId, guildId, 1);
    const categories = getTicketCategories(guildId);
    const topCategories = getTopCategories(guildId, 3);
    const whitelistConfig = getWhitelistConfig(guildId);
    const knowledge = getAIKnowledge('ajuda');
    const welcomeText = knowledge?.response_data ||
        'Estou aqui para unificar e facilitar o seu atendimento. Como posso ajudar você hoje?';

    await interaction.editReply({
        embeds: [createWelcomeEmbed({ identity, memories, welcomeText, topCategories })],
        components: createWelcomeComponents({
            identity,
            conversationId,
            categories,
            whitelistEnabled: Boolean(whitelistConfig?.category_id)
        })
    });

    const voiceChannel = interaction.member.voice.channel;
    if (voiceChannel && identity.voice_enabled === 1) {
        const voiceSystem = require('../utils/voice-system');
        const speechText = `Olá ${identity.current}. ${welcomeText.replace(/<@!?\d+>/g, '')}`;
        await voiceSystem.speak(speechText, voiceChannel);
    }
}

async function handleAIChoice(interaction, client) {
    const { type, value, conversationId } = parseAIChoice(interaction.customId);
    const selectedCategory = type === 'ticket'
        ? getTicketCategories(interaction.guildId)
            .find(category => String(category.id) === value || category.name === value)
        : null;
    const categoryName = selectedCategory?.name || value;

    await interaction.deferUpdate();

    updateAIConversation(conversationId, {
        current_state: { step: 'routing', choice: type, value: categoryName }
    });
    saveAILearningData({
        guild_id: interaction.guildId,
        conversation_id: conversationId,
        category_chosen: type === 'whitelist' ? 'Whitelist' : categoryName,
        resolution_status: 'routing'
    });

    const interactionType = type === 'whitelist' ? 'Whitelist' : `Ticket (${categoryName})`;
    addRecentMemory(
        interaction.user.id,
        interaction.guildId,
        interactionType,
        `O usuário escolheu ${interactionType}.`
    );

    if (type === 'whitelist') {
        const { handleWhitelistButton } = require('./whitelistHandler');
        await handleWhitelistButton(interaction, client, true);
    } else if (type === 'ticket') {
        const { handleTicketOpen } = require('./ticketHandler');
        await handleTicketOpen(interaction, client, categoryName, true);
    }
}

function parseAIChoice(customId) {
    const match = /^ai_choice_(whitelist|ticket)_(.+)$/.exec(customId);
    if (!match) throw new Error('Invalid AI choice interaction identifier.');

    const parts = match[2].split('_');
    const conversationId = parts.pop();
    const value = match[1] === 'whitelist' ? null : parts.join('_');
    if (!/^\d+$/.test(conversationId) || (match[1] === 'ticket' && !value)) {
        throw new Error('Invalid AI choice interaction identifier.');
    }

    return { type: match[1], value, conversationId };
}

async function handleAIVoiceToggle(interaction) {
    toggleUserVoice(interaction.user.id, interaction.guildId);
    const conversationId = interaction.customId.split('_').at(-1);

    await interaction.deferUpdate();
    await sendWelcomeMessage(interaction, conversationId);
}

module.exports = {
    handleAIStart,
    handleAIChoice,
    handleAIVoiceToggle,
    parseAIChoice
};
