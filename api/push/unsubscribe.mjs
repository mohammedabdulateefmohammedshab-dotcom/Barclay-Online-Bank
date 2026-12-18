import { handlePushUnsubscribe } from '../../server/pushService.mjs';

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
    const result = await handlePushUnsubscribe(authHeader, body);
    res.status(result.status).json(result.data);
  } catch (err) {
    console.warn('[Push] Unhandled /api/push/unsubscribe error:', err instanceof Error ? err.message : err);
    res.status(500).json({ success: false, error: 'Unable to update notification subscription right now.' });
  }
}
