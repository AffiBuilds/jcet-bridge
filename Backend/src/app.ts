/**
 * Main Express & WebSocket Application Entry Point
 *
 * Configured for high traffic (3,000+ simultaneous student/faculty users),
 * real-time announcements via Socket.io, and secure REST routing.
 */

import express, { Request, Response, NextFunction } from 'express';
import http from 'http';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';

import { ENV } from './config/env.js';
import { initSocket } from './config/socket.js';
import { startLibraryWorker } from './jobs/library.worker.js';
import { rootApiRouter } from './routes/index.js';
import {
  generalTrafficLimiter,
  performanceTimingMiddleware,
} from './middleware/traffic.middleware.js';
import { expirePendingBookings } from './services/booking.service.js';

// 1. Create HTTP & Express instances
const app = express();
const server = http.createServer(app);

// 2. Initialize Real-Time WebSocket Server (Socket.io)
initSocket(server);

const bookingExpiryTimer = setInterval(() => {
  void expirePendingBookings().catch(() => {
    console.error('Library booking expiry sweep failed.');
  });
}, 60 * 1000);
bookingExpiryTimer.unref();

// 3. High-Concurrency Security & Performance Middleware
// Helmet sets HTTP security headers to prevent web exploits during traffic surges
app.use(
  helmet({
    contentSecurityPolicy: false, // Allows cross-origin asset loading for Vite frontend
    crossOriginEmbedderPolicy: false,
  })
);

// Compression shrinks response payloads by ~70%, reducing network latency for 3,000 active users
app.use(compression());

// Performance monitoring tracks response latency per request
app.use(performanceTimingMiddleware);

// CORS configuration to allow local & network frontend clients
app.use(
  cors({
    origin: [ENV.CLIENT_URL, 'http://localhost:3000'],
    credentials: true,
  })
);

// Body parsing with safe size limits to prevent payload exhaustion
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 4. Rate Limiting for All API Routes (Spike Smoothing)
app.use('/api', generalTrafficLimiter);

// 5. Mount API Routes
app.use('/api', rootApiRouter);

// Root Welcome Endpoint
app.get('/', (_req: Request, res: Response) => {
  res.json({
    portal: 'JCET Bridge Unified Academic API',
    status: 'online',
    concurrencyTarget: '3000+ simultaneous users',
    healthCheck: '/api/health',
  });
});

// 6. 404 Route Not Found Handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    error: 'Not Found',
    message: `The endpoint ${req.method} ${req.originalUrl} does not exist on JCET Bridge API.`,
  });
});

// 7. Global Centralized Error Handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('💥 [Server Error]:', err.message);
  res.status(500).json({
    error: 'Internal Server Error',
    message:
      ENV.NODE_ENV === 'development'
        ? err.message
        : 'An unexpected error occurred. Please contact the JCET IT administrator.',
  });
});

// 8. Server Bootstrapping
const PORT = ENV.PORT;
server.listen(PORT, () => {
  console.log(`🚀 [JCET Bridge Backend] Server running at http://localhost:${PORT}`);
  console.log(`📡 [Socket.io] Ready for real-time announcements & alerts`);
  console.log(`🩺 [Health Check] Visit http://localhost:${PORT}/api/health`);
  console.log(`⚡ [Traffic Management] Optimized for 3,000+ simultaneous user sign-ins`);
  startLibraryWorker();
});

export { app, server };
