import 'dotenv/config';
import path from 'node:path';
import express from 'express';
import {
  handleAuthenticatedEmailSend,
  handleSendRecoveryCode,
  handleVerifyRecoveryCode,
  isBrevoConfigured,
  verifyBrevoConfiguration,
} from './server/brevoService.mjs';

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', async (req, res) => {
    const configured = isBrevoConfigured();
    if (!configured) {
      res.json({
        ok: true,
        emailConfigured: false,
        brevoAuthenticated: false,
        senderAuthorized: false,
      });
      return;
    }
    const forceRefresh = req.query?.refresh === '1';
    const status = await verifyBrevoConfiguration(forceRefresh);
    res.json({
      ok: true,
      emailConfigured: status.emailConfigured,
      brevoAuthenticated: status.brevoAuthenticated,
      senderAuthorized: status.senderAuthorized,
      keyScope: status.keyScope,
      activeSenderDomain: status.activeSenderDomain,
      deliverySummary: status.deliverySummary,
      ...(status.error ? { error: status.error } : {}),
    });
  });

  app.post('/api/auth/send-recovery-code', async (req, res) => {
    try {
      const result = await handleSendRecoveryCode(req.body || {});
      res.status(result.status).json(result.data);
    } catch {
      res.status(500).json({ success: false, error: 'Unable to process verification code request.' });
    }
  });

  app.post('/api/auth/verify-recovery-code', async (req, res) => {
    try {
      const result = await handleVerifyRecoveryCode(req.body || {});
      res.status(result.status).json(result.data);
    } catch {
      res.status(500).json({ success: false, error: 'Unable to verify recovery code.' });
    }
  });

  app.post('/api/email/send', async (req, res) => {
    try {
      const result = await handleAuthenticatedEmailSend(req.headers.authorization, req.body);
      res.status(result.status).json(result.data);
    } catch {
      res.status(500).json({ success: false, error: 'Unable to dispatch email notification.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup error:', err);
  process.exit(1);
});
