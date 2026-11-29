const { getTopCategories } = require('./database');
const logger = require('./system-logs');
const { proposeFaqFromTicket } = require('./aiService');
const { getCapabilityRoles, hasCapability } = require('./permissionService');

/**
 * Módulo de Aprendizado Local da IA (Estilo Jarvis)
 */
class LearningModule {
    constructor() {
        this.knowledgeBase = new Map();
        this.patterns = [];
    }

    async captureTicketLearning(channel, ticket) {
        const messages = await channel.messages.fetch({ limit: 50 });
        const supportRoleIds = getCapabilityRoles(channel.guild.id, 'support');
        const transcript = formatTicketMessages(messages, ticket.user_id, supportRoleIds, hasCapability);
        if (!transcript || !transcript.includes('SUPORTE:')) return null;

        const suggestion = await proposeFaqFromTicket({
            guildId: ticket.guild_id || channel.guildId,
            ticketId: ticket.id,
            category: ticket.category,
            transcript
        });
        if (suggestion) {
            logger.consoleLog('info', `Sugestão de FAQ criada a partir do ticket #${ticket.id}; aguarda revisão da equipe.`);
        }
        return suggestion;
    }

    /**
     * Obtém as recomendações de atendimento baseadas no aprendizado
     */
    getRecommendations(guildId) {
        const top = getTopCategories(guildId, 3);
        return top.map(t => t.category_chosen);
    }

    /**
     * Simula a "Evolução" buscando novos padrões de atendimento (Jarvis-like)
     * No futuro, isso poderia ler arquivos de log ou FAQs externos
     */
    async evolve(client) {
        logger.consoleLog('info', 'A memória da IA é atualizada por sugestões de FAQ revisadas pela equipe.');
    }
}

function formatTicketMessages(messages, customerId, supportRoleIds = [], checkCapability = null) {
    return [...messages.values()]
        .sort((left, right) => left.createdTimestamp - right.createdTimestamp)
        .filter(message => !message.author.bot && message.content?.trim())
        .slice(-35)
        .map(message => {
            const isSupport = message.author.id !== customerId &&
                (checkCapability
                    ? checkCapability(message.member, 'support')
                        : message.member?.roles?.cache?.some(role => supportRoleIds.includes(role.id)));
            const speaker = isSupport ? 'SUPORTE' : 'CLIENTE';
            const content = message.content.replace(/<@!?\d+>/g, '[usuário]').slice(0, 600);
            return `${speaker}: ${content}`;
        })
        .join('\n')
        .slice(-9000);
}

const learningModule = new LearningModule();
learningModule.formatTicketMessages = formatTicketMessages;
module.exports = learningModule;
