const crypto = require('node:crypto');

const ENCRYPTED_PREFIX = 'enc:v1:';
const ASSOCIATED_DATA = Buffer.from('jarvis-whitelist-password:v1');

function getEncryptionKey() {
  const value = process.env.BOT_CONFIG_ENCRYPTION_KEY;
  if (!value || !/^[a-fA-F0-9]{64}$/.test(value)) {
    throw new Error('BOT_CONFIG_ENCRYPTION_KEY must be configured as 64 hexadecimal characters.');
  }
  return Buffer.from(value, 'hex');
}

function isEncryptedSecret(value) {
  return typeof value === 'string' && value.startsWith('enc:');
}

function encryptSecret(plaintext) {
  if (typeof plaintext !== 'string') {
    throw new TypeError('Secret must be a string.');
  }

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  cipher.setAAD(ASSOCIATED_DATA);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);

  return `${ENCRYPTED_PREFIX}${iv.toString('hex')}:${cipher.getAuthTag().toString('hex')}:${ciphertext.toString('hex')}`;
}

function decryptSecret(value) {
  if (typeof value !== 'string') {
    throw new TypeError('Secret must be a string.');
  }

  if (!isEncryptedSecret(value)) return value;

  const [prefix, version, ivHex, tagHex, ciphertextHex, ...extra] = value.split(':');
  if (prefix !== 'enc' || version !== 'v1' || extra.length > 0 ||
      !/^[a-fA-F0-9]{24}$/.test(ivHex || '') ||
      !/^[a-fA-F0-9]{32}$/.test(tagHex || '') ||
      !/^(?:[a-fA-F0-9]{2})*$/.test(ciphertextHex || '')) {
    throw new Error('Encrypted secret has an invalid format or unsupported version.');
  }

  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getEncryptionKey(),
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAAD(ASSOCIATED_DATA);
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));

  return Buffer.concat([
    decipher.update(Buffer.from(ciphertextHex, 'hex')),
    decipher.final()
  ]).toString('utf8');
}

module.exports = {
  encryptSecret,
  decryptSecret,
  isEncryptedSecret,
  getEncryptionKey
};
