import { handleVerifyRecoveryCode } from '../../server/brevoService.mjs';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ success: false, error: 'Method not allowed' });
    return;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const result = await handleVerifyRecoveryCode(body);
    res.status(result.status).json(result.data);
  } catch {
    res.status(500).json({ success: false, error: 'Unable to verify recovery code.' });
  }
}
