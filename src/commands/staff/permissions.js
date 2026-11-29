const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    EmbedBuilder
} = require('discord.js');
const {
    getRoleCapabilities,
    setRoleCapability,
    removeRoleCapability
} = require('../../utils/database');

const CAPABILITY_LABELS = {
    support: 'Atendimento de tickets',
    whitelist: 'Atendimento de whitelist',
    supervisor: 'Supervisão (tickets, whitelist e equipe)'
};

module.exports = {
    data: new SlashCommandBuilder()
        .setName('staff-permission')
        .setDescription('Define permissões da equipe por cargo.')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand(subcommand => subcommand
            .setName('set')
            .setDescription('Concede uma permissão a um cargo.')
            .addRoleOption(option => option
                .setName('cargo')
                .setDescription('Cargo da equipe')
                .setRequired(true))
            .addStringOption(option => option
                .setName('permissao')
                .setDescription('Área que o cargo poderá acessar')
                .setRequired(true)
                .addChoices(
                    { name: CAPABILITY_LABELS.support, value: 'support' },
                    { name: CAPABILITY_LABELS.whitelist, value: 'whitelist' },
                    { name: CAPABILITY_LABELS.supervisor, value: 'supervisor' }
                )))
        .addSubcommand(subcommand => subcommand
            .setName('remove')
            .setDescription('Remove uma permissão de um cargo.')
            .addRoleOption(option => option
                .setName('cargo')
                .setDescription('Cargo da equipe')
                .setRequired(true))
            .addStringOption(option => option
                .setName('permissao')
                .setDescription('Permissão a remover')
                .setRequired(true)
                .addChoices(
                    { name: CAPABILITY_LABELS.support, value: 'support' },
                    { name: CAPABILITY_LABELS.whitelist, value: 'whitelist' },
                    { name: CAPABILITY_LABELS.supervisor, value: 'supervisor' }
                )))
        .addSubcommand(subcommand => subcommand
            .setName('list')
            .setDescription('Lista as permissões configuradas por cargo.')),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();
        await interaction.deferReply({ ephemeral: true });

        if (subcommand === 'list') {
            const permissions = getRoleCapabilities(interaction.guildId);
            const description = permissions.length
                ? permissions.map(item =>
                    `<@&${item.role_id}> — ${CAPABILITY_LABELS[item.capability]}`
                ).join('\n')
                : 'Nenhuma permissão de equipe personalizada. O cargo configurado em `/ticket setup` continua autorizado a atender tickets.';

            return interaction.editReply({
                embeds: [new EmbedBuilder()
                    .setTitle('Permissões da equipe')
                    .setDescription(description)
                    .setColor(0x3498db)]
            });
        }

        const role = interaction.options.getRole('cargo');
        const capability = interaction.options.getString('permissao');
        if (role.id === interaction.guildId) {
            return interaction.editReply({ content: 'Não é permitido atribuir permissões de equipe ao @everyone.' });
        }

        if (subcommand === 'set') {
            setRoleCapability(interaction.guildId, role.id, capability);
            return interaction.editReply({
                content: `Permissão **${CAPABILITY_LABELS[capability]}** concedida a ${role}.`
            });
        }

        removeRoleCapability(interaction.guildId, role.id, capability);
        return interaction.editReply({
            content: `Permissão **${CAPABILITY_LABELS[capability]}** removida de ${role}.`
        });
    }
};
