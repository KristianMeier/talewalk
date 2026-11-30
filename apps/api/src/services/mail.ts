export type Mailer = (mail: { to: string; subject: string; text: string }) => Promise<void>;

/** Resend (https://resend.com/docs/api-reference/emails/send-email). Nothing is ever logged but a status. */
export function mailerFromEnv(env: NodeJS.ProcessEnv = process.env): Mailer {
  const key = env['RESEND_API_KEY'];
  const from = env['MAIL_FROM'] ?? 'Talewalk <onboarding@resend.dev>';
  return async (mail) => {
    if (!key) {
      console.error('Mail is not configured');
      return;
    }
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [mail.to], subject: mail.subject, text: mail.text }),
    });
    if (!res.ok) console.error(`Mail failed: ${res.status}`);
  };
}

export function resetMail(locale: string, otp: string) {
  return locale === 'da'
    ? {
        subject: 'Din kode til Talewalk',
        text: `Din kode er ${otp}. Den virker i 5 minutter.\n\nSkriv den i appen for at vælge et nyt kodeord. Har du ikke bedt om den, kan du se bort fra mailen.`,
      }
    : {
        subject: 'Your Talewalk code',
        text: `Your code is ${otp}. It works for 5 minutes.\n\nEnter it in the app to choose a new password. If you did not ask for it, ignore this email.`,
      };
}
