export const DEFAULT_SENDER_EMAIL: string;
export const DEFAULT_SENDER_NAME: string;

export interface BrevoDeliverySummary {
  smtpLogsStatus: number;
  eventsStatus: number;
  recentEmailsCount: number;
  eventCounts: Record<string, number>;
  lastEvent?: string;
  lastEventDate?: string;
  lastBounceOrBlockReason?: string;
  senderDomainsSeen: string[];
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
export function isBrevoConfigured(): boolean;
export function maskEmailAddress(email: string): string;
export function resolveEmailFromIdentifier(identifier: string): Promise<string | null>;

export function verifyBrevoConfiguration(forceRefresh?: boolean): Promise<{
  emailConfigured: boolean;
  brevoAuthenticated: boolean;
  senderAuthorized: boolean;
  keyScope: 'full_or_senders' | 'restricted_transactional' | 'unauthorized' | 'error';
  activeSenderDomain: string;
  activeSendersCount: number;
  deliverySummary?: BrevoDeliverySummary;
  error?: string;
}>;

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
