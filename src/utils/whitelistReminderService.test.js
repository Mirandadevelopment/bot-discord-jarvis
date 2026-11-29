const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
    buildWhitelistReminderPayload,
    replaceDirectMessage
} = require('./whitelistReminderService');

const member = {
    id: 'user-id',
    displayName: 'Player',
    user: { username: 'player', globalName: null },
    guild: { id: 'guild-id' }
};

test('hourly whitelist reminders rotate friendly copy and link to the panel', () => {
    const first = buildWhitelistReminderPayload(member, { panel_channel_id: 'panel-id' }, 0);
    const second = buildWhitelistReminderPayload(member, { panel_channel_id: 'panel-id' }, 1);

    assert.notEqual(first.embeds[0].toJSON().description, second.embeds[0].toJSON().description);
    assert.equal(
        first.components[0].toJSON().components[0].url,
        'https://discord.com/channels/guild-id/panel-id'
    );
    assert.deepEqual(first.allowedMentions, { parse: [] });
});

test('a previous reminder is deleted before its replacement is sent', async () => {
    const operations = [];
    const channel = {
        id: 'dm-channel',
        messages: {
            fetch: async messageId => {
                assert.equal(messageId, 'old-message');
                return { delete: async () => operations.push('delete') };
            }
        },
        send: async payload => {
            operations.push('send');
            assert.deepEqual(payload, { content: 'new reminder' });
            return { id: 'new-message' };
        }
    };
    const client = {
        channels: { fetch: async () => channel }
    };
    const user = { createDM: async () => channel };

    const result = await replaceDirectMessage(
        client,
        user,
        { dm_channel_id: 'dm-channel', message_id: 'old-message' },
        { content: 'new reminder' }
    );

    assert.deepEqual(operations, ['delete', 'send']);
    assert.equal(result.message.id, 'new-message');
});
