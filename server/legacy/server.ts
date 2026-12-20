import { connectDB } from './config/db'
import app from './app'
import { env } from './config/env'
import http from 'http'

const startServer = async (): Promise<void> => {
  // Connect to MongoDB Atlas before accepting any requests
  await connectDB()

  const server = http.createServer(app)

  server.listen(parseInt(env.PORT, 10), () => {
    console.log(`🚀 Server running on http://localhost:${env.PORT} [${env.NODE_ENV}]`)
  })

  // ─── Graceful shutdown ────────────────────────────────────────────────────

  const shutdown = (signal: string) => {
    console.log(`\n${signal} received — shutting down gracefully`)
    server.close(() => {
      console.log('✅ HTTP server closed')
      process.exit(0)
    })

    // Force exit if graceful shutdown takes too long
    setTimeout(() => {
      console.error('⚠️  Forcing exit after timeout')
      process.exit(1)
    }, 10_000)
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('SIGINT',  () => shutdown('SIGINT'))

  process.on('unhandledRejection', (reason) => {
    console.error('Unhandled Rejection:', reason)
    shutdown('unhandledRejection')
  })
}

startServer()
