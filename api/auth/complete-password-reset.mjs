import { handleCompletePasswordReset } from '../../server/brevoService.mjs';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ success: false, error: 'Method not allowed' });
    return;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const result = await handleCompletePasswordReset(body);
    res.status(result.status).json(result.data);
  } catch (err) {
    console.error('[Auth] Unhandled /api/auth/complete-password-reset error:', err instanceof Error ? err.message : err);
    res.status(500).json({ success: false, error: 'Unable to update your password right now.' });
  }
}
