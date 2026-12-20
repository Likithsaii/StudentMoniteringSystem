import dotenv from 'dotenv'
import { z } from 'zod'

dotenv.config({ quiet: true })

const required = (name: string) =>
  z.string({ error: `${name} is required` }).trim().min(1, `${name} is required`)

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    // pipe: the format is only checked once a value exists, so a missing URI reports one error, not two
    MONGODB_URI: required('MONGODB_URI').pipe(
      z.string().regex(/^mongodb(\+srv)?:\/\//, 'MONGODB_URI must start with mongodb:// or mongodb+srv://')
    ),
    JWT_SECRET: required('JWT_SECRET').min(32, 'JWT_SECRET must be at least 32 characters'),
    JWT_REFRESH_SECRET: required('JWT_REFRESH_SECRET').min(
      32,
      'JWT_REFRESH_SECRET must be at least 32 characters'
    ),
    JWT_EXPIRES_IN: z.string().default('15m'),
    JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
    CLIENT_URL: z.string().default('http://localhost:5173'),
    // Optional email delivery for password resets. Without SMTP_HOST, reset links are only
    // printed to the server console in development.
    SMTP_HOST: z.string().trim().optional(),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    MAIL_FROM: z.string().default('Student Monitoring <no-reply@school.local>'),
  })
  .refine((e) => e.JWT_SECRET !== e.JWT_REFRESH_SECRET, {
    path: ['JWT_REFRESH_SECRET'],
    message: 'JWT_REFRESH_SECRET must differ from JWT_SECRET',
  })

const fail = (problems: string[]): never => {
  console.error('\nInvalid server configuration:')
  problems.forEach((p) => console.error(`  - ${p}`))
  console.error('\nCopy server/.env.example to server/.env and fill in the values.\n')
  process.exit(1)
}

const parsed = envSchema.safeParse(process.env)
if (!parsed.success) {
  fail(parsed.error.issues.map((i) => `${i.path.join('.') || 'env'}: ${i.message}`))
}

export const env = parsed.data!

// ─── Placeholder detection ────────────────────────────────────────────────────
// A value that is present but still the template text is as bad as a missing one.

if (/<[^>]+>/.test(env.MONGODB_URI)) {
  fail([
    'MONGODB_URI still contains a <placeholder>. Put your real MongoDB Atlas connection string in server/.env.',
  ])
}

const looksLikePlaceholder = (v: string) => /^your_.*_here$/i.test(v)

if (looksLikePlaceholder(env.JWT_SECRET) || looksLikePlaceholder(env.JWT_REFRESH_SECRET)) {
  if (env.NODE_ENV === 'production') {
    fail(['JWT_SECRET and JWT_REFRESH_SECRET must be real random secrets in production.'])
  }
  console.warn(
    'Warning: JWT secrets are still the template values. Fine for local development only.\n' +
      '  Generate real ones with: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"'
  )
}
