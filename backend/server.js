// backend/server.js
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './src/routes/authRoutes.js';
import shipmentRoutes from './src/routes/shipmentRoutes.js';
import syncRoutes from './src/routes/syncRoutes.js';
import logRoutes from './src/routes/logRoutes.js';

// Initialize and configure environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Enable Cross-Origin Resource Sharing (CORS)
app.use(cors());

// Parse incoming JSON payloads
app.use(express.json());

// Global request logging middleware
app.use((req, res, next) => {
  console.log(`📡 [Incoming Request] ${req.method} -> ${req.url}`);
  next();
});

// Mount authorization routes under /api/auth
app.use('/api/auth', authRoutes);

// Mount shipment routes under /api/shipments
app.use('/api/shipments', shipmentRoutes);

// Mount manual synchronization routes under /api/sync and /api/gmail/sync
app.use('/api/sync', syncRoutes);
app.use('/api/gmail/sync', syncRoutes);

// Mount logs routes under /api/logs
app.use('/api/logs', logRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'DockFlow Backend API is healthy and operational'
  });
});

// Root route welcome
app.get('/', (req, res) => {
  res.send('🚀 DockFlow Backend Service Active');
});

// Global 404 handler for unmatched routes
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Global error handler middleware
app.use((err, req, res, next) => {
  console.error('❌ Unhandled Server Error:', err);
  res.status(500).json({
    error: 'Internal Server Error',
    message: err.message || 'An unexpected error occurred on the server'
  });
});

// Start listening for requests
app.listen(PORT, () => {
  console.log(`================================================================`);
  console.log(`🚀 DockFlow Server is running in ES Modules mode`);
  console.log(`📡 URL: http://localhost:${PORT}`);
  console.log(`🔗 Health Check: http://localhost:${PORT}/health`);
  console.log(`🔐 Google Auth URL: http://localhost:${PORT}/api/auth/google`);
  console.log(`================================================================`);
});

// Global Exit and Exception Diagnostics
process.on('exit', (code) => {
  console.log(`🚨 SERVER PROCESS EXIT DETECTED WITH CODE: ${code}`);
});
process.on('uncaughtException', (err) => {
  console.error('🚨 UNCAUGHT EXCEPTION:', err);
});
process.on('unhandledRejection', (reason, promise) => {
  console.error('🚨 UNHANDLED REJECTION AT:', promise, 'REASON:', reason);
});
