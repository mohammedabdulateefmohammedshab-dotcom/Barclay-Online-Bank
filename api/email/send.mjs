import { handleAuthenticatedEmailSend } from '../../server/brevoService.mjs';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ success: false, error: 'Method not allowed' });
    return;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const authHeader =
      typeof req.headers?.authorization === 'string'
        ? req.headers.authorization
        : typeof req.headers?.Authorization === 'string'
        ? req.headers.Authorization
        : undefined;
    const result = await handleAuthenticatedEmailSend(authHeader, body);
    res.status(result.status).json(result.data);
  } catch (err) {
    console.error('[Email] Unhandled /api/email/send error:', err instanceof Error ? err.message : err);
    res.status(500).json({ success: false, error: 'Unable to dispatch email notification.' });
  }
}
