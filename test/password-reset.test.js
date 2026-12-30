const { test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");

const {
  TOKEN_TTL_MS,
  generateResetToken,
  hashResetToken,
  tokenExpiry,
  isTokenExpired,
} = require("../password-reset");
const mail = require("../mail");

test("generateResetToken returns a long random hex token", () => {
  const a = generateResetToken();
  const b = generateResetToken();
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.match(b, /^[0-9a-f]{64}$/);
  assert.notEqual(a, b);
});

test("hashResetToken is SHA-256 of the token, never the token itself", () => {
  const token = generateResetToken();
  const expected = crypto.createHash("sha256").update(token).digest("hex");
  assert.equal(hashResetToken(token), expected);
  assert.notEqual(hashResetToken(token), token);
  // Deterministic: the same token always looks up the same stored hash.
  assert.equal(hashResetToken(token), hashResetToken(token));
  // A wrong token hashes to a different value, so it cannot match.
  assert.notEqual(hashResetToken(token), hashResetToken(generateResetToken()));
});

test("token expiry is at most 1 hour and expiry checks work", () => {
  assert.ok(TOKEN_TTL_MS <= 60 * 60 * 1000);
  const start = new Date("2026-01-01T00:00:00Z");
  const expiry = tokenExpiry(start);
  assert.equal(expiry.getTime() - start.getTime(), TOKEN_TTL_MS);
  assert.equal(isTokenExpired(expiry, new Date(expiry.getTime() - 1000)), false);
  assert.equal(isTokenExpired(expiry, expiry), true);
  assert.equal(isTokenExpired(new Date(Date.now() - 1000)), true);
  assert.equal(isTokenExpired(new Date(Date.now() + 60_000)), false);
});

/* ── Mail layer: mocked, no real email is ever sent ── */

function withEnv(vars, fn) {
  const saved = {};
  for (const k of ["RESEND_API_KEY", "MAIL_FROM"]) {
    saved[k] = process.env[k];
    if (vars[k] === undefined) delete process.env[k];
    else process.env[k] = vars[k];
  }
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const k of Object.keys(saved)) {
        if (saved[k] === undefined) delete process.env[k];
        else process.env[k] = saved[k];
      }
    });
}

test("mail fails safe and honest when not configured", async () => {
  await withEnv({}, async () => {
    assert.equal(mail.isMailConfigured(), false);
    const result = await mail.sendPasswordResetEmail({
      to: "someone@example.com",
      resetUrl: "https://example.com/reset-password.html?token=abc",
    });
    assert.deepEqual(result, { sent: false, reason: "mail_not_configured" });
  });
});

test("mail sends via the provider API when configured (fetch stubbed)", async () => {
  const realFetch = global.fetch;
  let captured = null;
  global.fetch = async (url, options) => {
    captured = { url, options };
    return { ok: true, status: 200 };
  };
  try {
    await withEnv({ RESEND_API_KEY: "test-key-not-a-real-secret", MAIL_FROM: "Toolkit <no-reply@example.com>" }, async () => {
      assert.equal(mail.isMailConfigured(), true);
      const result = await mail.sendPasswordResetEmail({
        to: "someone@example.com",
        resetUrl: "https://example.com/reset-password.html?token=abc123",
      });
      assert.deepEqual(result, { sent: true });
      assert.equal(captured.url, "https://api.resend.com/emails");
      assert.equal(captured.options.headers.Authorization, "Bearer test-key-not-a-real-secret");
      const body = JSON.parse(captured.options.body);
      assert.equal(body.from, "Toolkit <no-reply@example.com>");
      assert.deepEqual(body.to, ["someone@example.com"]);
      assert.ok(body.text.includes("https://example.com/reset-password.html?token=abc123"));
    });
  } finally {
    global.fetch = realFetch;
  }
});

test("mail reports failure instead of throwing when the provider errors", async () => {
  const realFetch = global.fetch;
  global.fetch = async () => ({ ok: false, status: 500 });
  try {
    await withEnv({ RESEND_API_KEY: "test-key-not-a-real-secret", MAIL_FROM: "Toolkit <no-reply@example.com>" }, async () => {
      const result = await mail.sendPasswordResetEmail({
        to: "someone@example.com",
        resetUrl: "https://example.com/reset-password.html?token=abc123",
      });
      assert.deepEqual(result, { sent: false, reason: "provider_error" });
    });
  } finally {
    global.fetch = realFetch;
  }

  global.fetch = async () => {
    throw new Error("network down");
  };
  try {
    await withEnv({ RESEND_API_KEY: "test-key-not-a-real-secret", MAIL_FROM: "Toolkit <no-reply@example.com>" }, async () => {
      const result = await mail.sendPasswordResetEmail({
        to: "someone@example.com",
        resetUrl: "https://example.com/reset-password.html?token=abc123",
      });
      assert.deepEqual(result, { sent: false, reason: "send_failed" });
    });
  } finally {
    global.fetch = realFetch;
  }
});
