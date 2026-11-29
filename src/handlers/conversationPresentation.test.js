const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createWelcomeComponents } = require('./conversationPresentation');

test('AI welcome controls use persistent category IDs and voice preference', () => {
    const rows = createWelcomeComponents({
        identity: { voice_enabled: 0 },
        conversationId: 42,
        categories: [{ id: 7, name: 'Suporte Técnico', emoji: '🛠️' }],
        whitelistEnabled: true
    });

    const components = rows.flatMap(row => row.toJSON().components);
    assert.equal(components[0].custom_id, 'ai_toggle_voice_42');
    assert.equal(components[0].label, 'Ativar Voz do Jarvis');
    assert.equal(components[1].custom_id, 'ai_choice_whitelist_42');
    assert.equal(components[2].custom_id, 'ai_choice_ticket_7_42');
    assert.equal(components[2].label, 'Suporte Técnico');
});
