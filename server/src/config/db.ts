import mongoose from 'mongoose'
import { env } from './env'

const MAX_ATTEMPTS = 5
const BASE_DELAY_MS = 2000

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const isAuthFailure = (message: string) => /bad auth|authentication failed/i.test(message)

// Connection events are only interesting after the first successful connect. During the startup
// retries below they would repeat every failure the retry loop already reports.
let connectedOnce = false
mongoose.connection.on('disconnected', () => connectedOnce && console.warn('MongoDB disconnected'))
mongoose.connection.on('reconnected', () => console.log('MongoDB reconnected'))
mongoose.connection.on('error', (err: Error) => connectedOnce && console.error('MongoDB error:', err.message))

/**
 * Connects to MongoDB, retrying with exponential backoff (2s, 4s, 8s, 16s).
 * Wrong credentials fail immediately because retrying cannot fix them.
 */
export const connectDB = async (): Promise<void> => {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 })
      connectedOnce = true
      console.log(`MongoDB connected: ${mongoose.connection.name}`)
      return
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)

      if (isAuthFailure(message) || attempt === MAX_ATTEMPTS) {
        throw new Error(`MongoDB connection failed (attempt ${attempt}/${MAX_ATTEMPTS}): ${message}`)
      }

      const delay = BASE_DELAY_MS * 2 ** (attempt - 1)
      console.warn(
        `MongoDB connection failed (attempt ${attempt}/${MAX_ATTEMPTS}): ${message}. Retrying in ${delay / 1000}s...`
      )
      await sleep(delay)
    }
  }
}

export const disconnectDB = (): Promise<void> => mongoose.disconnect()
