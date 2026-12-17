import { isGmailSmtpConfigured, verifyGmailSmtpConfiguration } from '../server/brevoService.mjs';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  try {
    const forceRefresh = req.query?.refresh === '1';
    const configured = isGmailSmtpConfigured();
    const status = await verifyGmailSmtpConfiguration(forceRefresh);

    res.status(200).json({
      ok: true,
      provider: status.provider,
      smtpConfigured: configured && status.emailConfigured,
      emailConfigured: configured && status.emailConfigured,
      gmailUserConfigured: status.gmailUserConfigured,
      gmailAppPasswordConfigured: status.gmailAppPasswordConfigured,
      smtpVerified: status.smtpVerified,
      senderAuthorized: status.senderAuthorized,
      smtpHost: status.smtpHost,
      smtpPort: status.smtpPort,
      activeSenderDomain: status.activeSenderDomain,
      ...(status.error ? { error: status.error } : {}),
    });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to check transactional email configuration.' });
  }
}
