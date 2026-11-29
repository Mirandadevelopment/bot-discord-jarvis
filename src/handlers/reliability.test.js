const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-reliability-'));
process.env.BOT_CONFIG_DB_PATH = path.join(tempDir, 'configs.db');
process.env.BOT_CONFIG_ENCRYPTION_KEY = require('node:crypto').randomBytes(32).toString('hex');

const database = require('../utils/database');
const { decryptSecret, isEncryptedSecret } = require('../utils/secretEncryption');
const { parseAIChoice } = require('./conversationHandler');
const learningModule = require('../utils/learningModule');

test('active tickets are loaded from persistent storage and scoped by guild/user', t => {
    database.initializeDatabase();
    t.after(() => {
        database.getDatabase().close();
        fs.rmSync(tempDir, { recursive: true, force: true });
    });

    database.getGuildConfig('guild-a');
    database.getGuildConfig('guild-b');
    let identity = database.trackUserIdentity('user-a', 'guild-a', 'User One');
    assert.equal(identity.voice_enabled, 1);
    database.toggleUserVoice('user-a', 'guild-a');
    identity = database.trackUserIdentity('user-a', 'guild-a', 'User One');
    assert.equal(identity.voice_enabled, 0);
    identity = database.trackUserIdentity('user-a', 'guild-a', 'User Renamed');
    assert.equal(identity.changed, true);
    assert.equal(identity.previous, 'User One');
    assert.equal(identity.voice_enabled, 0);

    database.saveWhitelistConfig('guild-a', { mysql_password: 'legacy-password' });
    database.initializeDatabase();
    const migratedPassword = database.getWhitelistConfig('guild-a').mysql_password;
    assert.equal(isEncryptedSecret(migratedPassword), true);
    assert.equal(decryptSecret(migratedPassword), 'legacy-password');

    database.createAILearningSuggestion({
        guild_id: 'guild-a',
        ticket_id: 14,
        question: 'Como redefino minha senha?',
        answer: 'Use o formulário oficial de recuperação de conta.',
        category: 'conta'
    });
    assert.equal(database.getPendingAILearningSuggestions('guild-a').length, 1);
    assert.equal(database.approveAILearningSuggestion('guild-a', 1, 'supervisor-user'), true);
    assert.equal(database.getPendingAILearningSuggestions('guild-a').length, 0);
    assert.equal(
        database.getRelevantAIFaqs('guild-a', 'redefinir senha', 'conta')[0].answer,
        'Use o formulário oficial de recuperação de conta.'
    );

    const ticketId = database.createTicket('guild-a', 'channel-a', 'user-a', 'Support');
    database.createTicket('guild-b', 'channel-b', 'user-a', 'Support');
    database.createTicket('guild-a', 'channel-c', 'user-b', 'Support');

    assert.deepEqual(
        database.getUserTickets('guild-a', 'user-a').map(ticket => ticket.id),
        [ticketId]
    );

    database.closeTicket('channel-a', 'bot');
    assert.deepEqual(database.getUserTickets('guild-a', 'user-a'), []);
});

test('AI ticket choices preserve category values containing separators', () => {
    assert.deepEqual(
        parseAIChoice('ai_choice_ticket_12_345'),
        { type: 'ticket', value: '12', conversationId: '345' }
    );
    assert.deepEqual(
        parseAIChoice('ai_choice_ticket_Suporte_Técnico_345'),
        { type: 'ticket', value: 'Suporte_Técnico', conversationId: '345' }
    );
});

test('ticket FAQ learning labels messages from configured support roles', () => {
    const messages = new Map([
        ['customer', {
            createdTimestamp: 1,
            author: { id: 'customer', bot: false },
            member: { roles: { cache: { some: () => false } } },
            content: 'Meu acesso não funciona'
        }],
        ['support', {
            createdTimestamp: 2,
            author: { id: 'agent', bot: false },
            member: { roles: { cache: { some: predicate => predicate({ id: 'support-role' }) } } },
            content: 'Abra o aplicativo e refaça a autenticação.'
        }]
    ]);

    assert.equal(
        learningModule.formatTicketMessages(messages, 'customer', ['support-role']),
        'CLIENTE: Meu acesso não funciona\nSUPORTE: Abra o aplicativo e refaça a autenticação.'
    );
});
