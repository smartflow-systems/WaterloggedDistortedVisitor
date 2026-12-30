const crypto = require("crypto");

// Reset tokens live for at most 1 hour.
const TOKEN_TTL_MS = 60 * 60 * 1000;

function generateResetToken() {
  return crypto.randomBytes(32).toString("hex");
}

// Only the SHA-256 hash of a token is ever stored in the database,
// so a database leak does not hand out working reset links.
function hashResetToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

function tokenExpiry(from = new Date()) {
  return new Date(from.getTime() + TOKEN_TTL_MS);
}

function isTokenExpired(expiresAt, now = new Date()) {
  return new Date(expiresAt).getTime() <= now.getTime();
}

module.exports = { TOKEN_TTL_MS, generateResetToken, hashResetToken, tokenExpiry, isTokenExpired };
