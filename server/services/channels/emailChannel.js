const nodemailer = require('nodemailer');

/**
 * Lazy-initialise the Nodemailer transporter so the server starts even if
 * email env vars are not set (email simply won't send).
 */
let _transporter = null;

function getTransporter() {
  if (_transporter) return _transporter;

  if (!process.env.EMAIL_HOST || !process.env.EMAIL_USER) {
    console.warn('[emailChannel] EMAIL_HOST / EMAIL_USER not set — email notifications disabled.');
    return null;
  }

  _transporter = nodemailer.createTransport({
    host:   process.env.EMAIL_HOST,
    port:   Number(process.env.EMAIL_PORT) || 587,
    secure: process.env.EMAIL_SECURE === 'true', // true for port 465
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  return _transporter;
}

/**
 * Send an HTML email.
 *
 * @param {object} opts
 * @param {string}   opts.to        Recipient email
 * @param {string}   opts.subject   Subject line
 * @param {string}   opts.html      HTML body
 * @param {string}  [opts.text]     Plain-text fallback
 */
async function sendEmail({ to, subject, html, text }) {
  const transporter = getTransporter();
  if (!transporter) return; // email disabled — silently skip

  await transporter.sendMail({
    from: `"${process.env.EMAIL_FROM_NAME || 'StampCard'}" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    html,
    text: text || html.replace(/<[^>]+>/g, ''),
  });
}

module.exports = { sendEmail };
