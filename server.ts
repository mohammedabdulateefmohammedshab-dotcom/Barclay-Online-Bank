import 'dotenv/config';
import path from 'node:path';
import express from 'express';
import {
  handleAuthenticatedEmailSend,
  handleCompletePasswordReset,
  handleSendRecoveryCode,
  handleVerifyRecoveryCode,
  isGmailSmtpConfigured,
  verifyFirebaseAdminAuthConfiguration,
  verifyGmailSmtpConfiguration,
} from './server/brevoService.mjs';
import {
  handleGetVapidPublicKey,
  handlePushSubscribe,
  handlePushUnsubscribe,
  handleSupportPushNotify,
} from './server/pushService.mjs';

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', async (req, res) => {
    try {
      const forceRefresh = req.query?.refresh === '1';
      const configured = isGmailSmtpConfigured();
      const [status, firebaseAdminStatus] = await Promise.all([
        verifyGmailSmtpConfiguration(forceRefresh),
        verifyFirebaseAdminAuthConfiguration(forceRefresh),
      ]);
      res.json({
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
        firebaseAdminConfigured: firebaseAdminStatus.firebaseAdminConfigured,
        firebaseAdminCredentialMode: firebaseAdminStatus.firebaseAdminCredentialMode,
        firebaseAuthVerified: firebaseAdminStatus.firebaseAuthVerified,
        ...(firebaseAdminStatus.firebaseAuthError ? { firebaseAuthError: firebaseAdminStatus.firebaseAuthError } : {}),
        ...(status.error ? { error: status.error } : {}),
      });
    } catch {
      res.status(500).json({ ok: false, error: 'Unable to check transactional email configuration.' });
    }
  });

  app.post('/api/auth/send-recovery-code', async (req, res) => {
    try {
      const result = await handleSendRecoveryCode(req.body || {});
      res.status(result.status).json(result.data);
    } catch (err) {
      console.error('[Email] Unhandled /api/auth/send-recovery-code error:', err instanceof Error ? err.message : err);
      res.status(500).json({ success: false, error: 'Unable to process verification code request.' });
    }
  });

  app.post('/api/auth/verify-recovery-code', async (req, res) => {
    try {
      const result = await handleVerifyRecoveryCode(req.body || {});
      res.status(result.status).json(result.data);
    } catch (err) {
      console.error('[Email] Unhandled /api/auth/verify-recovery-code error:', err instanceof Error ? err.message : err);
      res.status(500).json({ success: false, error: 'Unable to verify recovery code.' });
    }
  });

  app.post('/api/auth/complete-password-reset', async (req, res) => {
    try {
      const result = await handleCompletePasswordReset(req.body || {});
      res.status(result.status).json(result.data);
    } catch (err) {
      console.error('[Auth] Unhandled /api/auth/complete-password-reset error:', err instanceof Error ? err.message : err);
      res.status(500).json({ success: false, error: 'Unable to update your password right now.' });
    }
  });

  app.post('/api/email/send', async (req, res) => {
    try {
      const result = await handleAuthenticatedEmailSend(req.headers.authorization, req.body);
      res.status(result.status).json(result.data);
    } catch (err) {
      console.error('[Email] Unhandled /api/email/send error:', err instanceof Error ? err.message : err);
      res.status(500).json({ success: false, error: 'Unable to dispatch email notification.' });
    }
  });

  app.get('/api/push/vapid-public-key', async (_req, res) => {
    try {
      const result = await handleGetVapidPublicKey();
      res.status(result.status ?? 200).json(result.data);
    } catch (err) {
      console.warn('[Push] Unhandled /api/push/vapid-public-key error:', err instanceof Error ? err.message : err);
      res.status(500).json({ success: false, error: 'Push notification key is currently unavailable.' });
    }
  });

  app.post('/api/push/subscribe', async (req, res) => {
    try {
      const result = await handlePushSubscribe(req.headers.authorization, req.body);
      res.status(result.status ?? 500).json(result.data);
    } catch (err) {
      console.warn('[Push] Unhandled /api/push/subscribe error:', err instanceof Error ? err.message : err);
      res.status(500).json({ success: false, error: 'Unable to save notification subscription right now.' });
    }
  });

  app.post('/api/push/unsubscribe', async (req, res) => {
    try {
      const result = await handlePushUnsubscribe(req.headers.authorization, req.body);
      res.status(result.status ?? 200).json(result.data);
    } catch (err) {
      console.warn('[Push] Unhandled /api/push/unsubscribe error:', err instanceof Error ? err.message : err);
      res.status(500).json({ success: false, error: 'Unable to update notification subscription right now.' });
    }
  });

  app.post('/api/push/support-notify', async (req, res) => {
    try {
      const result = await handleSupportPushNotify(req.headers.authorization, req.body);
      res.status(result.status ?? 200).json(result.data);
    } catch (err) {
      console.warn('[Push] Unhandled /api/push/support-notify error:', err instanceof Error ? err.message : err);
      res.status(200).json({ success: true, sent: 0, failed: 0, cleaned: 0 });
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
