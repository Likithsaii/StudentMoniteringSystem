import { env } from './config/env' // first import: exits with a clear message if configuration is invalid
import app from './app'
import { connectDB, disconnectDB } from './config/db'

const start = async (): Promise<void> => {
  await connectDB()

  const server = app.listen(env.PORT, () => {
    console.log(`Server listening on http://localhost:${env.PORT} (${env.NODE_ENV})`)
  })

  const shutdown = (reason: string, exitCode = 0) => {
    console.log(`${reason}: shutting down`)
    // Force exit if connections do not drain in time
    setTimeout(() => process.exit(1), 10_000).unref()
    server.close(async () => {
      await disconnectDB()
      process.exit(exitCode)
    })
  }

  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('unhandledRejection', (reason) => {
    console.error('Unhandled rejection:', reason)
    shutdown('unhandledRejection', 1)
  })
}

start().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
