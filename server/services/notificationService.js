/**
 * notificationService.js
 *
 * Central orchestrator for all outbound notifications.
 * To add SMS/WhatsApp/push: import the channel and call it below.
 *
 * Usage:
 *   const { notifyRewardUnlocked } = require('../services/notificationService');
 *   await notifyRewardUnlocked({ business, customer, rewardName, redemptionCode });
 */

const Notification    = require('../models/Notification');
const { sendEmail }   = require('./channels/emailChannel');

// ── Email HTML template ───────────────────────────────────────────────────────
function buildRewardUnlockedEmail({ businessName, customerName, customerContact, rewardName, redemptionCode }) {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Reward Unlocked</title>
</head>
<body style="margin:0;padding:0;background:#f4f6f8;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f8;padding:32px 0;">
    <tr><td align="center">
      <table width="580" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,0.1);">
        <!-- Header -->
        <tr>
          <td style="background:linear-gradient(135deg,#7c3aed,#4f46e5);padding:28px 36px;text-align:center;">
            <div style="font-size:36px;margin-bottom:8px;">🎁</div>
            <h1 style="color:#ffffff;margin:0;font-size:22px;font-weight:800;letter-spacing:-0.5px;">Reward Unlocked!</h1>
          </td>
        </tr>
        <!-- Body -->
        <tr>
          <td style="padding:32px 36px;color:#374151;">
            <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#6b7280;">
              Hi <strong style="color:#111827;">${businessName}</strong>,
            </p>
            <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#6b7280;">
              A customer has just collected enough stamps to unlock a reward at your business!
            </p>

            <!-- Customer card -->
            <table width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:10px;overflow:hidden;margin-bottom:24px;">
              <tr>
                <td style="padding:20px 24px;">
                  <table cellpadding="0" cellspacing="0">
                    <tr>
                      <td style="padding:5px 0;width:130px;color:#9ca3af;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;">Customer</td>
                      <td style="padding:5px 0;color:#111827;font-size:14px;font-weight:700;">${customerName}</td>
                    </tr>
                    <tr>
                      <td style="padding:5px 0;color:#9ca3af;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;">Contact</td>
                      <td style="padding:5px 0;color:#374151;font-size:14px;">${customerContact || '—'}</td>
                    </tr>
                    <tr>
                      <td style="padding:5px 0;color:#9ca3af;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;">Reward</td>
                      <td style="padding:5px 0;color:#374151;font-size:14px;">${rewardName}</td>
                    </tr>
                    <tr>
                      <td style="padding:5px 0;color:#9ca3af;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;">Code</td>
                      <td style="padding:5px 0;">
                        <span style="font-family:monospace;font-size:18px;font-weight:800;color:#7c3aed;letter-spacing:4px;">${redemptionCode || '—'}</span>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>

            <p style="margin:0 0 8px;font-size:14px;line-height:1.6;color:#6b7280;">
              The customer's redemption code is shown in their StampCard app. To redeem it, go to your <strong>Business Dashboard → Stamps → Redeem Reward</strong> and enter your staff PIN.
            </p>
          </td>
        </tr>
        <!-- Footer -->
        <tr>
          <td style="background:#f9fafb;padding:18px 36px;border-top:1px solid #e5e7eb;text-align:center;">
            <p style="margin:0;font-size:12px;color:#9ca3af;">
              You're receiving this because you're a registered business on <strong>StampCard</strong>.
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ── Public notification functions ─────────────────────────────────────────────

/**
 * Notify the business owner that a customer's reward was unlocked.
 * Saves an in-dashboard Notification record AND fires email (non-blocking).
 *
 * @param {object} opts
 * @param {object}  opts.business        Mongoose Business document
 * @param {object}  opts.customer        Mongoose Customer document
 * @param {string}  opts.rewardName      Name of the reward
 * @param {string}  opts.redemptionCode  8-char code
 * @param {string}  [opts.staffName]     Staff member who triggered the unlock
 */
async function notifyRewardUnlocked({ business, customer, rewardName, redemptionCode, staffName }) {
  const customerContact = customer.email || customer.phone || '';
  const title   = `🎁 Reward unlocked — ${customer.name}`;
  const message = `${customer.name} collected all stamps and unlocked "${rewardName}". Code: ${redemptionCode}.`;

  // ── 1. Save in-dashboard notification ────────────────────────────────────
  try {
    await Notification.create({
      businessId: business._id,
      customerId: customer._id,
      type:       'reward_unlocked',
      title,
      message,
      metadata: {
        customerName:    customer.name,
        customerContact,
        rewardName,
        redemptionCode,
        staffName: staffName || null,
      },
    });
  } catch (err) {
    console.error('[notificationService] Failed to save notification:', err.message);
  }

  // ── 2. Send email (fire-and-forget — never block the HTTP response) ───────
  const html = buildRewardUnlockedEmail({
    businessName:    business.name,
    customerName:    customer.name,
    customerContact,
    rewardName,
    redemptionCode,
  });

  sendEmail({
    to:      business.email,
    subject: `🎁 Reward unlocked — ${customer.name} at ${business.name}`,
    html,
  }).catch((err) =>
    console.error('[notificationService] Email send failed:', err.message)
  );

  // ── 3. Future channels (SMS, WhatsApp, push) ──────────────────────────────
  // Example: await smsChannel.send({ to: business.phone, body: message });
}

module.exports = { notifyRewardUnlocked };
