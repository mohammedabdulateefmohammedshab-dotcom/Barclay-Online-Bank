import { handleSendRecoveryCode } from '../../server/brevoService.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({ success: false, error: 'Method not allowed' });
    return;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const result = await handleSendRecoveryCode(body);
    res.status(result.status).json(result.data);
  } catch {
    res.status(500).json({ success: false, error: 'Unable to process verification code request.' });
  }
}
