// Password reset email delivery.
//
// Sends through the Resend HTTP API (built-in fetch, no extra dependency)
// when configured. To enable sending, set these Replit secrets:
//   RESEND_API_KEY — API key from resend.com
//   MAIL_FROM      — a sender address on a domain verified in Resend,
//                    e.g. "SmartFlow Systems <no-reply@smartflowsystems.live>"
//
// Fail-safe: when those secrets are missing (or the provider errors),
// nothing is sent and the function reports { sent: false } — callers must
// never tell the user an email was sent when it wasn't.

function isMailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);
}

async function sendPasswordResetEmail({ to, resetUrl }) {
  if (!isMailConfigured()) {
    console.warn(
      "[mail] Password reset email NOT sent: email is not configured " +
        "(set the RESEND_API_KEY and MAIL_FROM secrets to enable it)."
    );
    return { sent: false, reason: "mail_not_configured" };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.MAIL_FROM,
        to: [to],
        subject: "Reset your SFS Business Toolkit password",
        text: [
          "We received a request to reset the password for your SFS Business Toolkit account.",
          "",
          "Use this link to set a new password (it expires in 1 hour and can only be used once):",
          resetUrl,
          "",
          "If you didn't ask for this, you can ignore this email — your password won't change.",
        ].join("\n"),
        html:
          `<p>We received a request to reset the password for your SFS Business Toolkit account.</p>` +
          `<p><a href="${resetUrl}">Set a new password</a> — this link expires in 1 hour and can only be used once.</p>` +
          `<p>If you didn't ask for this, you can ignore this email — your password won't change.</p>`,
      }),
    });
    if (!res.ok) {
      console.error("[mail] Email provider rejected the password reset email, status:", res.status);
      return { sent: false, reason: "provider_error" };
    }
    return { sent: true };
  } catch (err) {
    console.error("[mail] Password reset email failed to send:", err.message);
    return { sent: false, reason: "send_failed" };
  }
}

module.exports = { isMailConfigured, sendPasswordResetEmail };
