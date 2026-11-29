const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { test } = require('node:test');

process.env.BOT_CONFIG_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
const { encryptSecret, decryptSecret } = require('./secretEncryption');

test('encrypted secrets round-trip without storing plaintext', () => {
    const secret = 'mysql-password-123';
    const encrypted = encryptSecret(secret);

    assert.notEqual(encrypted, secret);
    assert.match(encrypted, /^enc:v1:/);
    assert.equal(decryptSecret(encrypted), secret);
});

test('tampering with an encrypted secret is rejected', () => {
    const encrypted = encryptSecret('sensitive-value');
    const parts = encrypted.split(':');
    parts[3] = `${parts[3][0] === '0' ? '1' : '0'}${parts[3].slice(1)}`;

    assert.throws(() => decryptSecret(parts.join(':')));
});

test('legacy plaintext remains readable during migration', () => {
    assert.equal(decryptSecret('legacy-password'), 'legacy-password');
});

test('encrypted values cannot be read without the encryption key', () => {
    const encrypted = encryptSecret('sensitive-value');
    const key = process.env.BOT_CONFIG_ENCRYPTION_KEY;
    delete process.env.BOT_CONFIG_ENCRYPTION_KEY;

    assert.throws(() => decryptSecret(encrypted), /BOT_CONFIG_ENCRYPTION_KEY/);
    process.env.BOT_CONFIG_ENCRYPTION_KEY = key;
});
