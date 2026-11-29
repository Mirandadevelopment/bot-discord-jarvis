const { PermissionFlagsBits } = require('discord.js');
const { getRoleCapabilities, getTicketConfig } = require('./database');
const { getStaffConfig } = require('./staffDatabase');

const VALID_CAPABILITIES = new Set(['support', 'whitelist', 'supervisor']);

function getCapabilityRoles(guildId, capability) {
    if (!VALID_CAPABILITIES.has(capability)) {
        throw new Error(`Unknown staff capability: ${capability}`);
    }

    const inherited = capability === 'supervisor'
        ? ['supervisor']
        : [capability, 'supervisor'];
    const roles = getRoleCapabilities(guildId, inherited).map(entry => entry.role_id);
    const staffConfig = getStaffConfig(guildId);

    if (staffConfig?.admin_role_id) roles.push(staffConfig.admin_role_id);
    if (capability === 'support') {
        const ticketConfig = getTicketConfig(guildId);
        if (ticketConfig?.staff_role_id) roles.push(ticketConfig.staff_role_id);
    }

    return [...new Set(roles)];
}

function hasCapability(member, capability) {
    if (!member || !member.guild) return false;
    if (member.permissions?.has(PermissionFlagsBits.Administrator)) return true;

    const staffConfig = getStaffConfig(member.guild.id);
    if (staffConfig?.admin_role_id && member.roles?.cache?.has(staffConfig.admin_role_id)) {
        return true;
    }

    const accepted = capability === 'supervisor'
        ? ['supervisor']
        : [capability, 'supervisor'];
    const assigned = getRoleCapabilities(member.guild.id, accepted);
    if (capability === 'support') {
        const ticketConfig = getTicketConfig(member.guild.id);
        if (ticketConfig?.staff_role_id && member.roles?.cache?.has(ticketConfig.staff_role_id)) {
            return true;
        }
    }

    return assigned.some(entry => member.roles?.cache?.has(entry.role_id));
}

module.exports = {
    VALID_CAPABILITIES,
    getCapabilityRoles,
    hasCapability
};
