import { handleAuthenticatedEmailSend } from '../../server/brevoService.js';

export default async function handler(req: any, res: any) {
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
  } catch {
    res.status(500).json({ success: false, error: 'Unable to dispatch email notification.' });
  }
}
