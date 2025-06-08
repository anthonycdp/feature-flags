/**
 * Feature Flag Platform - Main Server
 */

import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import path from 'path';
import { resetStore, initializeDefaultData } from './models/store';
import apiRoutes from './routes';
import { errorHandler, notFoundHandler } from './middleware';

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize data store
resetStore();
initializeDefaultData();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use((req: Request, _res: Response, next: NextFunction) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
  next();
});

// Serve static dashboard
app.use(express.static(path.join(__dirname, 'public')));

// Health check
app.get('/health', (_req: Request, res: Response): void => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  });
});

// API routes
app.use('/api', apiRoutes);

// SPA fallback - serve index.html for all non-API routes
app.get('*', (req: Request, res: Response, next: NextFunction): void => {
  if (req.path.startsWith('/api')) {
    next();
    return;
  }
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Error handlers
app.use(notFoundHandler);
app.use(errorHandler);

// Start server
app.listen(PORT, () => {
  console.log(`
  ╔════════════════════════════════════════════════════════════╗
  ║                                                            ║
  ║   🚩 Feature Flag Platform                                 ║
  ║                                                            ║
  ║   Server running at http://localhost:${PORT}                  ║
  ║   API endpoint: http://localhost:${PORT}/api                  ║
  ║   Dashboard:    http://localhost:${PORT}                      ║
  ║                                                            ║
  ╚════════════════════════════════════════════════════════════╝
  `);
});

export default app;
