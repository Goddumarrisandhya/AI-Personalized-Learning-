import { env } from '../config/env.ts';

export interface EmailPreviewItem {
  id: string;
  to: string;
  subject: string;
  previewText: string;
  kind: 'password-reset' | 'weekly-digest' | 'streak-reminder';
  sentVia: 'resend' | 'preview';
  sentAt: string;
}

const emailLog: EmailPreviewItem[] = [];

export function getEmailLogForAddress(email: string): EmailPreviewItem[] {
  const normalized = email.trim().toLowerCase();
  return emailLog
    .filter((item) => item.to === normalized)
    .sort((a, b) => b.sentAt.localeCompare(a.sentAt))
    .slice(0, 10);
}

export async function sendEmailNotification(params: {
  to: string;
  subject: string;
  text: string;
  kind: EmailPreviewItem['kind'];
}): Promise<{ delivered: boolean; sentVia: 'resend' | 'preview' }> {
  const to = params.to.trim().toLowerCase();

  if (env.RESEND_API_KEY) {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: env.EMAIL_FROM,
          to: [to],
          subject: params.subject,
          text: params.text,
        }),
      });

      if (response.ok) {
        emailLog.unshift({
          id: `mail-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          to,
          subject: params.subject,
          previewText: params.text.slice(0, 220),
          kind: params.kind,
          sentVia: 'resend',
          sentAt: new Date().toISOString(),
        });
        return { delivered: true, sentVia: 'resend' };
      }
      console.warn('[Email] Resend rejected email with status:', response.status);
    } catch (err) {
      console.warn('[Email] Resend send failed:', err instanceof Error ? err.message : String(err));
    }
  }

  // Transparent preview mode when no transactional email provider is configured
  emailLog.unshift({
    id: `mail-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    to,
    subject: params.subject,
    previewText: params.text.slice(0, 280),
    kind: params.kind,
    sentVia: 'preview',
    sentAt: new Date().toISOString(),
  });
  return { delivered: false, sentVia: 'preview' };
}
