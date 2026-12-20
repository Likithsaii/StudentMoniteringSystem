import dotenv from 'dotenv'

/**
 * Runs before every test file and before src/config/env.ts is imported.
 * Points the app at a throwaway database on the same cluster, never the real one,
 * so the suite can create and delete whatever it likes.
 */
dotenv.config({ quiet: true })

process.env.NODE_ENV = 'test'

const baseUri = process.env.MONGODB_URI
if (!baseUri) {
  throw new Error('MONGODB_URI is not set. Create server/.env (see .env.example) before running the tests.')
}

export const TEST_DB_PREFIX = 'student_monitoring_vitest_'
const dbName = `${TEST_DB_PREFIX}${Date.now().toString(36)}`

const match = /^(mongodb(?:\+srv)?:\/\/[^/?]+)(\/[^?]*)?(\?.*)?$/.exec(baseUri)
if (!match) throw new Error('MONGODB_URI is not a valid MongoDB connection string.')

process.env.MONGODB_URI = `${match[1]}/${dbName}${match[3] ?? ''}`
