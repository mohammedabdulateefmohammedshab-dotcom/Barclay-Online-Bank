import { auth } from './firebase';

export type TransactionalEmailPayload =
  | {
      type: 'registration';
      toEmail: string;
      fullName: string;
      accountNumber: string;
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
      depositId?: string;
    }
  | {
      type: 'security_alert';
      toEmail: string;
      fullName?: string;
      accountNumber?: string;
      title: string;
      message: string;
    };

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
    const data = (await res.json()) as {
      success: boolean;
      challengeToken?: string;
      maskedEmail?: string;
      expiresInSeconds?: number;
      message?: string;
      error?: string;
    };
    return data;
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
  message?: string;
  error?: string;
}> {
  try {
    const res = await fetch('/api/auth/verify-recovery-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challengeToken, code }),
    });
    const data = (await res.json()) as {
      success: boolean;
      verifiedEmail?: string;
      message?: string;
      error?: string;
    };
    return data;
  } catch {
    return {
      success: false,
      error: 'Unable to verify recovery code right now. Please try again.',
    };
  }
}

export async function dispatchTransactionalEmail(
  payload: TransactionalEmailPayload
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    const user = auth.currentUser;
    if (!user) {
      return { success: false, error: 'Authenticated session required.' };
    }
    const idToken = await user.getIdToken();
    const res = await fetch('/api/email/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as {
      success: boolean;
      messageId?: string;
      error?: string;
    };
    return data;
  } catch {
    return {
      success: false,
      error: 'Transactional email delivery could not be completed.',
    };
  }
}
