const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-permissions-'));
process.env.BOT_CONFIG_DB_PATH = path.join(tempDir, 'configs.db');
process.env.BOT_CONFIG_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
const database = require('./database');
const { getCapabilityRoles, hasCapability } = require('./permissionService');

test('support roles do not inherit whitelist access, while supervisors do', t => {
    database.initializeDatabase();
    t.after(() => {
        database.getDatabase().close();
        fs.rmSync(tempDir, { recursive: true, force: true });
    });

    database.getGuildConfig('permission-guild');
    database.setRoleCapability('permission-guild', 'support-role', 'support');
    database.setRoleCapability('permission-guild', 'whitelist-role', 'whitelist');
    database.setRoleCapability('permission-guild', 'supervisor-role', 'supervisor');

    const memberWith = roleId => ({
        guild: { id: 'permission-guild' },
        permissions: { has: () => false },
        roles: { cache: { has: id => id === roleId } }
    });

    assert.equal(hasCapability(memberWith('support-role'), 'support'), true);
    assert.equal(hasCapability(memberWith('support-role'), 'whitelist'), false);
    assert.equal(hasCapability(memberWith('whitelist-role'), 'support'), false);
    assert.equal(hasCapability(memberWith('supervisor-role'), 'support'), true);
    assert.equal(hasCapability(memberWith('supervisor-role'), 'whitelist'), true);
    assert.deepEqual(getCapabilityRoles('permission-guild', 'whitelist').sort(), [
        'supervisor-role',
        'whitelist-role'
    ]);
});
