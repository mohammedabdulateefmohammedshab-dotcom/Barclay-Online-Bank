import { auth } from './firebase';

export type TransactionalEmailPayload =
  | {
      type: 'registration';
      toEmail: string;
      fullName: string;
      accountNumber: string;
      idempotencyKey?: string;
    }
  | {
      type: 'deposit_submitted';
      toEmail: string;
      fullName: string;
      accountNumber: string;
      amount: number;
      currency?: string;
      reference: string;
      method?: string;
      status?: string;
      transactionDate?: string;
      depositId?: string;
      idempotencyKey?: string;
    }
  | {
      type: 'deposit_confirmed';
      toEmail: string;
      fullName: string;
      accountNumber: string;
      amount: number;
      currency?: string;
      reference: string;
      method?: string;
      balanceAfter?: number;
      status: string;
      transactionDate?: string;
      depositId?: string;
      txId?: string;
      idempotencyKey?: string;
    }
  | {
      type: 'deposit_cancelled';
      toEmail: string;
      fullName: string;
      accountNumber: string;
      amount: number;
      currency?: string;
      reference: string;
      method?: string;
      reason?: string;
      status: string;
      transactionDate?: string;
      depositId?: string;
      txId?: string;
      idempotencyKey?: string;
    }
  | {
      type: 'withdrawal_confirmed';
      toEmail: string;
      fullName: string;
      accountNumber: string;
      amount: number;
      currency?: string;
      reference: string;
      destination?: string;
      method?: string;
      reason?: string;
      status: string;
      transactionDate?: string;
      withdrawalId?: string;
      txId?: string;
      idempotencyKey?: string;
    }
  | {
      type: 'withdrawal_cancelled';
      toEmail: string;
      fullName: string;
      accountNumber: string;
      amount: number;
      currency?: string;
      reference: string;
      destination?: string;
      method?: string;
      balanceAfter?: number;
      reason?: string;
      status: string;
      transactionDate?: string;
      withdrawalId?: string;
      txId?: string;
      idempotencyKey?: string;
    }
  | {
      type: 'tier_upgrade_submitted';
      toEmail: string;
      fullName: string;
      accountNumber: string;
      targetTier: 'Tier 2' | 'Tier 3';
      verificationType?: 'facial' | 'government_id';
      documentType?: string;
      requestId?: string;
      idempotencyKey?: string;
    }
  | {
      type: 'tier_upgrade_approved';
      toEmail: string;
      fullName: string;
      accountNumber: string;
      previousTier?: string;
      newTier: string;
      requestId?: string;
      idempotencyKey?: string;
    }
  | {
      type: 'tier_upgrade_rejected';
      toEmail: string;
      fullName: string;
      accountNumber: string;
      targetTier: string;
      reason?: string;
      requestId?: string;
      idempotencyKey?: string;
    }
  | {
      type: 'account_suspended';
      toEmail: string;
      fullName: string;
      accountNumber?: string;
      userId?: string;
      reason?: string;
      idempotencyKey?: string;
    }
  | {
      type: 'security_alert';
      toEmail: string;
      fullName?: string;
      accountNumber?: string;
      title: string;
      message: string;
      idempotencyKey?: string;
    }
  | {
      type: 'card_issued';
      toEmail: string;
      fullName: string;
      accountNumber: string;
      cardId?: string;
      cardLast4: string;
      cardType?: string;
      expiryDate?: string;
      issuedAt?: string;
      idempotencyKey?: string;
    }
  | {
      type: 'card_status_updated';
      toEmail: string;
      fullName: string;
      accountNumber: string;
      cardLast4: string;
      cardType?: string;
      status: 'Active' | 'Frozen' | 'Blocked';
      reason?: string;
      updatedAt?: string;
      idempotencyKey?: string;
    };

const inFlightEmailRequests = new Map<string, Promise<{ success: boolean; messageId?: string; deduplicated?: boolean; error?: string }>>();
const completedEmailRequests = new Map<string, { messageId?: string; expiresAt: number }>();

async function parseApiResponse<T extends { success?: boolean; error?: string }>(
  res: Response,
  fallbackError: string
): Promise<T> {
  const raw = await res.text();
  if (!raw) {
    return {
      success: false,
      error: fallbackError,
    } as T;
  }
  try {
    const parsed = JSON.parse(raw) as T;
    if (!res.ok && !parsed.error) {
      parsed.error = fallbackError;
    }
    return parsed;
  } catch {
    return {
      success: false,
      error: `${fallbackError} (HTTP ${res.status})`,
    } as T;
  }
}

export async function requestRecoveryCodeApi(identifier: string): Promise<{
  success: boolean;
  challengeToken?: string;
  maskedEmail?: string;
  expiresInSeconds?: number;
  message?: string;
  error?: string;
}> {
  try {
    const res = await fetch('/api/auth/send-recovery-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier }),
    });
    return await parseApiResponse(
      res,
      'Unable to send verification code right now. Please try again shortly.'
    );
  } catch {
    return {
      success: false,
      error: 'Unable to reach verification service. Please check your internet connection and try again.',
    };
  }
}

export async function verifyRecoveryCodeApi(
  challengeToken: string,
  code: string
): Promise<{
  success: boolean;
  verifiedEmail?: string;
  resetToken?: string;
  message?: string;
  error?: string;
}> {
  try {
    const res = await fetch('/api/auth/verify-recovery-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challengeToken, code }),
    });
    return await parseApiResponse(
      res,
      'Unable to verify recovery code right now. Please try again.'
    );
  } catch {
    return {
      success: false,
      error: 'Unable to verify recovery code right now. Please try again.',
    };
  }
}

export async function completePasswordResetApi(
  resetToken: string,
  newPassword: string
): Promise<{
  success: boolean;
  email?: string;
  message?: string;
  error?: string;
  errorCode?: string;
}> {
  try {
    const res = await fetch('/api/auth/complete-password-reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resetToken, newPassword }),
    });
    const result = await parseApiResponse<{
      success: boolean;
      email?: string;
      message?: string;
      error?: string;
      errorCode?: string;
    }>(res, 'Unable to update your password right now. Please try again.');
    if (!result.success) {
      console.error('[Auth] Password reset completion failed:', {
        status: res.status,
        errorCode: result.errorCode,
        error: result.error,
      });
    }
    return result;
  } catch (err) {
    console.error('[Auth] Network error completing password reset:', err);
    return {
      success: false,
      errorCode: 'NETWORK_ERROR',
      error: 'Unable to reach password update service. Please check your connection and try again.',
    };
  }
}

export async function dispatchTransactionalEmail(
  payload: TransactionalEmailPayload,
  explicitIdToken?: string
): Promise<{ success: boolean; messageId?: string; deduplicated?: boolean; error?: string }> {
  const dedupKey = payload.idempotencyKey?.trim() || '';
  const now = Date.now();
  if (dedupKey) {
    const completed = completedEmailRequests.get(dedupKey);
    if (completed && completed.expiresAt > now) {
      return { success: true, deduplicated: true, messageId: completed.messageId };
    }
    const existing = inFlightEmailRequests.get(dedupKey);
    if (existing) {
      return existing;
    }
  }

  const sendTask = (async () => {
    try {
      let idToken = explicitIdToken?.trim() || '';
      if (!idToken) {
        const user = auth.currentUser;
        if (!user) {
          console.error(`[Email] Skipped ${payload.type}: no authenticated Firebase session.`);
          return { success: false, error: 'Authenticated session required.' };
        }
        idToken = await user.getIdToken();
      }
      const res = await fetch('/api/email/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify(payload),
      });
      const result = await parseApiResponse<{
        success: boolean;
        messageId?: string;
        deduplicated?: boolean;
        error?: string;
      }>(res, 'Transactional email delivery could not be completed.');
      if (!result.success) {
        console.error(`[Email] Server rejected ${payload.type} email (HTTP ${res.status}):`, result.error);
      } else if (dedupKey) {
        completedEmailRequests.set(dedupKey, {
          messageId: result.messageId,
          expiresAt: Date.now() + 15 * 60 * 1000,
        });
      }
      return result;
    } catch (err) {
      console.error(`[Email] Network error dispatching ${payload.type} email:`, err);
      return {
        success: false,
        error: 'Transactional email delivery could not be completed.',
      };
    }
  })();

  if (dedupKey) {
    inFlightEmailRequests.set(dedupKey, sendTask);
    try {
      return await sendTask;
    } finally {
      inFlightEmailRequests.delete(dedupKey);
    }
  }

  return sendTask;
}
