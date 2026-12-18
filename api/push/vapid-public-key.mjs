import { handleGetVapidPublicKey } from '../../server/pushService.mjs';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.status(405).json({ success: false, error: 'Method not allowed' });
    return;
  }

  try {
    const result = await handleGetVapidPublicKey();
    res.status(result.status).json(result.data);
  } catch (err) {
    console.warn('[Push] Unhandled /api/push/vapid-public-key error:', err instanceof Error ? err.message : err);
    res.status(500).json({ success: false, error: 'Push notification key is currently unavailable.' });
  }
}
