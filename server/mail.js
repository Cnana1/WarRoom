// Outgoing email (password reset) through Resend's HTTP API.
// Set RESEND_API_KEY and MAIL_FROM (e.g. "War Room <noreply@yourdomain.com>") to enable.
"use strict";
function enabled() { return !!(process.env.RESEND_API_KEY && process.env.MAIL_FROM); }
async function send(to, subject, text, html) {
  if (!enabled()) return { ok: false, error: "mail_disabled" };
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + process.env.RESEND_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject, text, html })
    });
    if (!r.ok) return { ok: false, error: "mail_failed", status: r.status };
    return { ok: true };
  } catch (e) { return { ok: false, error: "mail_failed", message: String(e.message || e) }; }
}
module.exports = { enabled, send };
