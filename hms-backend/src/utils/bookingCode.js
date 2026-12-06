const crypto = require('node:crypto');

/**
 * Generates a readable confirmation / reference code with a given prefix.
 * Example: AUR-8F3K2P
 */
function generateCode(prefix = 'AUR', length = 6) {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const bytes = crypto.randomBytes(length);
  let suffix = '';
  for (let i = 0; i < length; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `${prefix}-${suffix}`;
}

function generateFolioNumber() {
  const year = new Date().getFullYear();
  return generateCode(`INV-${year}`, 5);
}

function generateOrderNumber() {
  return generateCode('POS', 5);
}

function generateTicketNumber() {
  return generateCode('MNT', 5);
}

module.exports = {
  generateCode,
  generateFolioNumber,
  generateOrderNumber,
  generateTicketNumber,
};
