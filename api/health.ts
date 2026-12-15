import { isBrevoConfigured, verifyBrevoConfiguration } from '../server/brevoService.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  try {
    const configured = isBrevoConfigured();
    if (!configured) {
      res.status(200).json({
        ok: true,
        emailConfigured: false,
        brevoAuthenticated: false,
        senderAuthorized: false,
      });
      return;
    }

    const forceRefresh = req.query?.refresh === '1';
    const status = await verifyBrevoConfiguration(forceRefresh);
    res.status(200).json({
      ok: true,
      emailConfigured: status.emailConfigured,
      brevoAuthenticated: status.brevoAuthenticated,
      senderAuthorized: status.senderAuthorized,
      keyScope: status.keyScope,
      activeSenderDomain: status.activeSenderDomain,
      deliverySummary: status.deliverySummary,
      ...(status.error ? { error: status.error } : {}),
    });
  } catch {
    res.status(500).json({ ok: false, error: 'Unable to check transactional email configuration.' });
  }
}
