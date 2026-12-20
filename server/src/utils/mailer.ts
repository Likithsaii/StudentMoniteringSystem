import nodemailer from 'nodemailer'
import { env } from '../config/env'

const transport = env.SMTP_HOST
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    })
  : null

/**
 * Sends the password reset email. Without SMTP configured, development prints the link to the
 * server console so the flow can still be used; production never logs it (it is a credential).
 */
export const sendPasswordResetEmail = async (to: string, name: string, link: string): Promise<void> => {
  if (!transport) {
    if (env.NODE_ENV === 'production') {
      console.error(`Password reset requested for ${to}, but SMTP is not configured, so no email was sent.`)
    } else {
      console.log(`\n[dev] Password reset link for ${to} (valid 30 minutes):\n${link}\n`)
    }
    return
  }

  await transport.sendMail({
    from: env.MAIL_FROM,
    to,
    subject: 'Reset your Student Monitoring password',
    text:
      `Hi ${name},\n\nSomeone asked to reset the password for this account. ` +
      `Open this link within 30 minutes to choose a new one:\n\n${link}\n\n` +
      'If you did not ask for this, ignore this email. Your password has not changed.',
  })
}
