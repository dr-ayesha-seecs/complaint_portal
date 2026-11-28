#!/usr/bin/env node
// Check the portal's SMTP settings from the server (cPanel Terminal, inside the app root,
// after "source" of the app's virtualenv or with the same env vars exported).
//   node smtp-check.cjs            -> login check only (nodemailer verify), sends nothing
//   node smtp-check.cjs --send     -> also sends ONE test message to SMTP_USER itself
// Never prints the password.
const nodemailer = require("nodemailer");

const host = process.env.SMTP_HOST;
const port = Number(process.env.SMTP_PORT || 587);
const secure = process.env.SMTP_SECURE === "true" || port === 465;
const user = (process.env.SMTP_USER || "").trim();
const from = (process.env.SMTP_FROM || "").trim();
if (!host || !user || !process.env.SMTP_PASSWORD) {
  console.error("SMTP_HOST, SMTP_USER and SMTP_PASSWORD must be set.");
  process.exit(2);
}
const transport = nodemailer.createTransport({
  host,
  port,
  secure,
  auth: { user, pass: process.env.SMTP_PASSWORD },
  connectionTimeout: 20000,
  greetingTimeout: 20000,
});
(async () => {
  try {
    await transport.verify();
    console.log(`SMTP login OK: ${user} via ${host}:${port} (${secure ? "SSL" : "STARTTLS"})`);
    if (process.argv.includes("--send")) {
      const info = await transport.sendMail({
        from: from || user,
        to: user,
        subject: "MNSUAM Complaints Portal SMTP test",
        text: "This is a one-off delivery test from the complaints portal server. No action is needed.",
      });
      console.log(`Test message accepted: ${info.messageId}`);
    }
  } catch (error) {
    const message = String((error && (error.response || error.message)) || error);
    console.error(`SMTP check failed (${(error && error.code) || "error"}): ${message.slice(0, 300)}`);
    if (/534|535|Application-specific password|BadCredentials/i.test(message)) {
      console.error("Google rejected the password. Turn on 2-Step Verification for this account and use a 16-character App Password as SMTP_PASSWORD.");
    }
    process.exit(1);
  }
})();
