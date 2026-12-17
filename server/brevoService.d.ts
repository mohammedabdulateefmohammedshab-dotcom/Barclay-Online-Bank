export const DEFAULT_SENDER_EMAIL: string;
export const DEFAULT_SENDER_NAME: string;

export interface GmailSmtpVerificationStatus {
  emailConfigured: boolean;
  provider: 'gmail_smtp';
  gmailUserConfigured: boolean;
  gmailAppPasswordConfigured: boolean;
  smtpVerified: boolean;
  senderAuthorized: boolean;
  smtpHost: string;
  smtpPort: number;
  activeSenderDomain: string;
  error?: string;
}

export interface FirebaseAdminAuthVerificationStatus {
  firebaseAdminConfigured: boolean;
  firebaseAdminCredentialMode: 'service_account_json' | 'split_env_vars' | 'adc';
  firebaseAuthVerified: boolean;
  firebaseAuthError?: string;
}

export type TransactionalEmailRequest =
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
    };

export function verifyFirebaseIdToken(idToken: string): Promise<{ uid: string; email?: string }>;
export function escapeHtml(value: unknown): string;
export function isValidEmail(email: string): boolean;
export function isGmailSmtpConfigured(): boolean;
export function isBrevoConfigured(): boolean;
export function maskEmailAddress(email: string): string;
export function resolveEmailFromIdentifier(identifier: string): Promise<string | null>;

export function verifyGmailSmtpConfiguration(forceRefresh?: boolean): Promise<GmailSmtpVerificationStatus>;
export function verifyBrevoConfiguration(forceRefresh?: boolean): Promise<GmailSmtpVerificationStatus>;
export function verifyFirebaseAdminAuthConfiguration(forceRefresh?: boolean): Promise<FirebaseAdminAuthVerificationStatus>;

export function sendGmailEmail(params: {
  toEmail: string;
  toName?: string;
  subject: string;
  htmlContent: string;
  textContent: string;
}): Promise<{ ok: boolean; messageId?: string; statusCode?: number; error?: string }>;

export function sendBrevoEmail(params: {
  toEmail: string;
  toName?: string;
  subject: string;
  htmlContent: string;
  textContent: string;
}): Promise<{ ok: boolean; messageId?: string; statusCode?: number; error?: string }>;

export function handleSendRecoveryCode(body: { identifier?: string }): Promise<{
  status: number;
  data: {
    success: boolean;
    challengeToken?: string;
    maskedEmail?: string;
    expiresInSeconds?: number;
    message?: string;
    error?: string;
  };
}>;

export function handleVerifyRecoveryCode(body: { challengeToken?: string; code?: string }): Promise<{
  status: number;
  data: {
    success: boolean;
    verifiedEmail?: string;
    resetToken?: string;
    message?: string;
    error?: string;
  };
}>;

export function handleCompletePasswordReset(body: {
  resetToken?: string;
  newPassword?: string;
}): Promise<{
  status: number;
  data: {
    success: boolean;
    email?: string;
    message?: string;
    error?: string;
  };
}>;

export function handleAuthenticatedEmailSend(
  authHeader: string | undefined,
  body: TransactionalEmailRequest
): Promise<{
  status: number;
  data: { success: boolean; messageId?: string; deduplicated?: boolean; error?: string };
}>;
