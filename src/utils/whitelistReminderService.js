const {
    PermissionFlagsBits,
    ChannelType,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    EmbedBuilder
} = require('discord.js');
const {
    getDueWhitelistReminders,
    getGuildConfig,
    getWhitelistConfig,
    hasApprovedWhitelist,
    getPendingWhitelistByUser,
    getWhitelistReminder,
    registerWhitelistReminder,
    createPendingWhitelist,
    deletePendingWhitelistByChannel,
    updatePendingWhitelist,
    recordWhitelistReminderAttempt,
    saveWhitelistReminderMessage,
    completeWhitelistReminder,
    stopWhitelistReminder
} = require('./database');
const logger = require('./system-logs');
const { whitelistStartedEmbedDynamic } = require('./dynamicEmbeds');
const { getCapabilityRoles } = require('./permissionService');

const SWEEP_INTERVAL_MS = 60 * 1000;
const userLocks = new Map();
let reminderTimer = null;
let sweepRunning = false;

const REMINDER_MESSAGES = [
    {
        title: 'Que bom ter você por aqui! 🌟',
        body: name => `Oi, ${name}! Quando puder, conclua sua whitelist para entrar na cidade. Vai ser muito legal ter você somando com a gente!`
    },
    {
        title: 'Seu lugar na cidade está esperando 🏙️',
        body: name => `Olá, ${name}! Ainda falta concluir a whitelist. É só seguir as instruções do painel e validar seu ID. Estamos esperando você para somar com a cidade!`
    },
    {
        title: 'Vamos dar o próximo passo? 😊',
        body: name => `${name}, sua jornada pode começar assim que a whitelist estiver concluída. Acesse o painel quando for um bom momento; a equipe fica feliz em receber você na cidade!`
    },
    {
        title: 'Um convite especial para você 🤝',
        body: name => `Oi, ${name}! Queremos muito contar com você na cidade. Faça sua whitelist pelo painel e, se surgir alguma dúvida, as instruções estão por lá para ajudar.`
    },
    {
        title: 'A cidade fica melhor com você! ✨',
        body: name => `Olá, ${name}! Este é só um lembrete amigável para concluir sua whitelist. Quando estiver pronto, siga o passo a passo e venha somar com a gente!`
    },
    {
        title: 'Quando quiser, estamos por aqui 💙',
        body: name => `${name}, ainda dá tempo de concluir sua whitelist e fazer parte da cidade. Abra o painel, siga as instruções e conte com a equipe se precisar de orientação.`
    },
    {
        title: 'Bora conhecer a cidade? 🌆',
        body: name => `Oi, ${name}! Para entrar na cidade, falta apenas concluir a whitelist pelo painel. Vai ser ótimo receber você e construir essa experiência junto com a comunidade!`
    }
];

function withUserLock(guildId, userId, operation) {
    const key = `${guildId}:${userId}`;
    const previous = userLocks.get(key) || Promise.resolve();
    let release;
    const current = new Promise(resolve => {
        release = resolve;
    });
    const queued = previous.then(() => current);
    userLocks.set(key, queued);

    return previous.then(operation).finally(() => {
        release();
        if (userLocks.get(key) === queued) userLocks.delete(key);
    });
}

function buildWhitelistReminderPayload(member, config, reminderCount) {
    const copy = REMINDER_MESSAGES[reminderCount % REMINDER_MESSAGES.length];
    const name = member.displayName || member.user.globalName || member.user.username;
    const embed = new EmbedBuilder()
        .setTitle(copy.title)
        .setDescription(copy.body(name))
        .setColor(0x3498db)
        .setFooter({ text: 'A aprovação acontece automaticamente após a validação do ID.' });

    const components = [];
    if (config.panel_channel_id) {
        components.push(new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setLabel('Fazer minha whitelist')
                .setStyle(ButtonStyle.Link)
                .setURL(`https://discord.com/channels/${member.guild.id}/${config.panel_channel_id}`)
        ));
    }

    return { embeds: [embed], components, allowedMentions: { parse: [] } };
}

async function getDirectMessageChannel(client, user, reminder) {
    if (reminder?.dm_channel_id) {
        try {
            const existing = await client.channels.fetch(reminder.dm_channel_id);
            if (existing) return existing;
        } catch (error) {
            if (Number(error.code) !== 10003) throw error;
        }
    }

    return user.dmChannel || user.createDM();
}

async function replaceDirectMessage(client, user, reminder, payload) {
    const channel = await getDirectMessageChannel(client, user, reminder);
    if (reminder?.message_id) {
        let previousMessage;
        try {
            previousMessage = await channel.messages.fetch(reminder.message_id);
        } catch (error) {
            if (Number(error.code) !== 10008) throw error;
        }
        if (previousMessage) await previousMessage.delete();
    }

    const message = await channel.send(payload);
    return { channel, message };
}

async function openPrivateWhitelistChannel(member, client, config) {
    const existing = getPendingWhitelistByUser(member.guild.id, member.id);
    if (existing) {
        const existingChannel = await member.guild.channels.fetch(existing.channel_id).catch(error => {
            if (Number(error.code) === 10003) return null;
            throw error;
        });
        if (existingChannel) return existingChannel;
    }

    const reviewerRoles = getCapabilityRoles(member.guild.id, 'whitelist');
    const channel = await member.guild.channels.create({
        name: `whitelist-${member.user.username}`.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 90),
        type: ChannelType.GuildText,
        parent: config.category_id,
        permissionOverwrites: [
            {
                id: member.guild.id,
                deny: [PermissionFlagsBits.ViewChannel]
            },
            {
                id: member.id,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory
                ]
            },
            {
                id: client.user.id,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory,
                    PermissionFlagsBits.ManageChannels
                ]
            },
            ...reviewerRoles.map(roleId => ({
                id: roleId,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory
                ]
            }))
        ]
    });

    try {
        if (existing) {
            updatePendingWhitelist(existing.id, { channel_id: channel.id });
        } else {
            createPendingWhitelist(member.guild.id, member.id, channel.id);
        }
        await channel.send({
            content: `${member}`,
            embeds: [whitelistStartedEmbedDynamic(member.user, member.guild.id)],
            allowedMentions: { users: [member.id] }
        });
        return channel;
    } catch (error) {
        deletePendingWhitelistByChannel(channel.id);
        await channel.delete().catch(() => {});
        throw error;
    }
}

async function sendReminder(member, client) {
    const guildId = member.guild.id;
    const userId = member.id;

    return withUserLock(guildId, userId, async () => {
        const reminder = getWhitelistReminder(guildId, userId);
        if (!reminder || reminder.status !== 'pending') return false;

        recordWhitelistReminderAttempt(guildId, userId);
        try {
            const config = getWhitelistConfig(guildId);
            const { channel, message } = await replaceDirectMessage(
                client,
                member.user,
                reminder,
                buildWhitelistReminderPayload(member, config || {}, reminder.reminder_count)
            );
            return saveWhitelistReminderMessage(guildId, userId, channel.id, message.id);
        } catch (error) {
            if (Number(error.code) === 50007) {
                const config = getWhitelistConfig(guildId);
                if (!config?.category_id) {
                    stopWhitelistReminder(guildId, userId, 'blocked');
                    logger.consoleLog('warning', `DM indisponível e categoria de whitelist não configurada para ${userId} em ${guildId}.`);
                    return false;
                }
                const channel = await openPrivateWhitelistChannel(member, client, config);
                stopWhitelistReminder(guildId, userId, 'blocked');
                logger.consoleLog('info', `DM indisponível; canal privado de whitelist criado para ${userId} em ${guildId}: ${channel.id}.`);
                return false;
            }
            throw error;
        }
    });
}

async function startWhitelistRemindersForMember(member, client) {
    if (member.user.bot) return false;

    const guildConfig = getGuildConfig(member.guild.id);
    const whitelistConfig = getWhitelistConfig(member.guild.id);
    if (!guildConfig?.whitelist_enabled || !whitelistConfig?.approved_role_id) return false;
    if (member.roles.cache.has(whitelistConfig.approved_role_id)) return false;
    if (hasApprovedWhitelist(member.guild.id, member.id)) return false;

    registerWhitelistReminder(member.guild.id, member.id);
    const reminder = getWhitelistReminder(member.guild.id, member.id);
    if (reminder?.status !== 'pending' || reminder.reminder_count > 0) return false;

    return sendReminder(member, client);
}

async function endWhitelistReminder(client, guildId, user, status = 'completed', approvalEmbed = null) {
    return withUserLock(guildId, user.id, async () => {
        const reminder = getWhitelistReminder(guildId, user.id);
        let channel = null;
        let message = null;

        if (approvalEmbed) {
            const sent = await replaceDirectMessage(
                client,
                user,
                reminder,
                { embeds: [approvalEmbed], allowedMentions: { parse: [] } }
            );
            channel = sent.channel;
            message = sent.message;
        } else if (reminder?.message_id) {
            try {
                const dm = await getDirectMessageChannel(client, user, reminder);
                let previousMessage;
                try {
                    previousMessage = await dm.messages.fetch(reminder.message_id);
                } catch (error) {
                    if (Number(error.code) !== 10008) throw error;
                }
                if (previousMessage) await previousMessage.delete();
            } finally {
                stopWhitelistReminder(guildId, user.id, status);
            }
            return true;
        }

        if (status === 'completed') {
            completeWhitelistReminder(guildId, user.id, channel?.id, message?.id);
        } else {
            stopWhitelistReminder(guildId, user.id, status);
        }
        return true;
    });
}

async function processDueReminders(client) {
    if (sweepRunning) return;
    sweepRunning = true;
    try {
        for (const reminder of getDueWhitelistReminders()) {
            const guild = client.guilds.cache.get(reminder.guild_id);
            if (!guild) {
                stopWhitelistReminder(reminder.guild_id, reminder.user_id, 'left');
                continue;
            }

            let member;
            try {
                member = await guild.members.fetch(reminder.user_id);
            } catch (error) {
                if (Number(error.code) === 10007) {
                    stopWhitelistReminder(reminder.guild_id, reminder.user_id, 'left');
                    continue;
                }
                recordWhitelistReminderAttempt(reminder.guild_id, reminder.user_id);
                logger.consoleLog('warning', `Não foi possível verificar membro pendente ${reminder.user_id}: ${error.message}`);
                continue;
            }

            const config = getWhitelistConfig(reminder.guild_id);
            const guildConfig = getGuildConfig(reminder.guild_id);
            if (!guildConfig?.whitelist_enabled || !config?.approved_role_id) {
                await endWhitelistReminder(client, reminder.guild_id, member.user, 'completed');
                continue;
            }
            if (member.roles.cache.has(config.approved_role_id) || hasApprovedWhitelist(reminder.guild_id, reminder.user_id)) {
                await endWhitelistReminder(client, reminder.guild_id, member.user, 'completed');
                continue;
            }

            try {
                await sendReminder(member, client);
            } catch (error) {
                logger.consoleLog('warning', `Falha ao atualizar lembrete de whitelist de ${reminder.user_id}: ${error.message}`);
            }
        }
    } catch (error) {
        logger.consoleLog('error', `Erro ao verificar lembretes de whitelist: ${error.message}`);
    } finally {
        sweepRunning = false;
    }
}

function startWhitelistReminderLoop(client) {
    if (reminderTimer) return;
    reminderTimer = setInterval(() => {
        processDueReminders(client);
    }, SWEEP_INTERVAL_MS);
    reminderTimer.unref?.();
    processDueReminders(client);
}

module.exports = {
    buildWhitelistReminderPayload,
    replaceDirectMessage,
    openPrivateWhitelistChannel,
    sendReminder,
    startWhitelistRemindersForMember,
    endWhitelistReminder,
    startWhitelistReminderLoop
};
