const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    EmbedBuilder
} = require('discord.js');
const {
    addApprovedAIFAQ,
    getPendingAILearningSuggestions,
    approveAILearningSuggestion,
    rejectAILearningSuggestion
} = require('../../utils/database');
const { hasCapability } = require('../../utils/permissionService');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ai-knowledge')
        .setDescription('Revisa e atualiza respostas aprovadas da IA.')
        .setDefaultMemberPermissions(null)
        .addSubcommand(subcommand => subcommand
            .setName('pending')
            .setDescription('Lista sugestões de FAQ aguardando revisão.'))
        .addSubcommand(subcommand => subcommand
            .setName('approve')
            .setDescription('Aprova uma sugestão para uso futuro da IA.')
            .addIntegerOption(option => option
                .setName('id')
                .setDescription('ID da sugestão')
                .setRequired(true)
                .setMinValue(1)))
        .addSubcommand(subcommand => subcommand
            .setName('reject')
            .setDescription('Rejeita uma sugestão.')
            .addIntegerOption(option => option
                .setName('id')
                .setDescription('ID da sugestão')
                .setRequired(true)
                .setMinValue(1)))
        .addSubcommand(subcommand => subcommand
            .setName('add')
            .setDescription('Adiciona uma resposta oficial à base da IA.')
            .addStringOption(option => option
                .setName('pergunta')
                .setDescription('Pergunta que os clientes podem fazer')
                .setRequired(true)
                .setMaxLength(180))
            .addStringOption(option => option
                .setName('resposta')
                .setDescription('Resposta oficial aprovada pela equipe')
                .setRequired(true)
                .setMaxLength(1200))
            .addStringOption(option => option
                .setName('categoria')
                .setDescription('Categoria do assunto')
                .setRequired(false)
                .setMaxLength(80))),

    async execute(interaction) {
        await interaction.deferReply({ ephemeral: true });
        if (!hasCapability(interaction.member, 'supervisor')) {
            return interaction.editReply({ content: 'Apenas administradores e supervisores podem gerenciar a memória oficial da IA.' });
        }

        const subcommand = interaction.options.getSubcommand();
        if (subcommand === 'pending') {
            const suggestions = getPendingAILearningSuggestions(interaction.guildId, 8);
            if (!suggestions.length) {
                return interaction.editReply({ content: 'Não há sugestões aguardando revisão.' });
            }

            const embed = new EmbedBuilder()
                .setTitle('Sugestões de aprendizado pendentes')
                .setColor(0x3498db)
                .setDescription(suggestions.map(item =>
                    `**#${item.id} · ${item.category} · ticket #${item.ticket_id}**\n` +
                    `**Pergunta:** ${item.question}\n**Resposta sugerida:** ${item.answer}`
                ).join('\n\n').slice(0, 4000))
                .setFooter({ text: 'Use /ai-knowledge approve id:<ID> ou /ai-knowledge reject id:<ID>' });
            return interaction.editReply({ embeds: [embed] });
        }

        if (subcommand === 'approve' || subcommand === 'reject') {
            const suggestionId = interaction.options.getInteger('id');
            const changed = subcommand === 'approve'
                ? approveAILearningSuggestion(interaction.guildId, suggestionId, interaction.user.id)
                : rejectAILearningSuggestion(interaction.guildId, suggestionId, interaction.user.id);
            return interaction.editReply({
                content: changed
                    ? `Sugestão #${suggestionId} ${subcommand === 'approve' ? 'aprovada e adicionada à memória' : 'rejeitada'}.`
                    : `Sugestão #${suggestionId} não encontrada ou já revisada.`
            });
        }

        addApprovedAIFAQ(
            interaction.guildId,
            interaction.options.getString('pergunta'),
            interaction.options.getString('resposta'),
            interaction.options.getString('categoria') || 'general',
            interaction.user.id
        );
        return interaction.editReply({ content: 'Resposta oficial adicionada à memória da IA deste servidor.' });
    }
};
