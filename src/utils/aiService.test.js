const assert = require('node:assert/strict');
const { test } = require('node:test');
const { sanitizeForModel } = require('./aiService');

test('AI context strips private identifiers and credentials before processing', () => {
    const text = [
        'Use o usuário teste@example.com',
        'senha: super-secret',
        'Steam steam:11000013c14b01f',
        'token abcdefghijklmnopqrstuvwxyz.123456.abcdefghijklmnopqrstuvwxyz0123456789'
    ].join(' | ');
    const sanitized = sanitizeForModel(text);

    assert.doesNotMatch(sanitized, /teste@example\.com/);
    assert.doesNotMatch(sanitized, /super-secret/);
    assert.doesNotMatch(sanitized, /steam:11000013c14b01f/i);
    assert.doesNotMatch(sanitized, /abcdefghijklmnopqrstuvwxyz\.123456/);
    assert.match(sanitized, /segredo removido/);
});
