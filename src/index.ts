// Load environment variables for local development
// On Railway, env vars are injected directly into process.env
import dotenv from 'dotenv';
if (process.env.NODE_ENV !== 'production') {
  dotenv.config();
}

import express from 'express';
import cors from 'cors';
import { connectDB } from './lib/mongodb';
import MonitoringManager from './services/MonitoringManager';

const app = express();
const PORT = process.env.BOT_PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
  const manager = MonitoringManager.getInstance();
  const status = manager.getStatus();
  
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    monitoring: status
  });
});

// API Routes
import monitorRoutes from './routes/monitor';
import rolesRoutes from './routes/roles';
import usersRoutes from './routes/users';
import notificationsRoutes from './routes/notifications';

app.use('/api', monitorRoutes);
app.use('/api', rolesRoutes);
app.use('/api', usersRoutes);
app.use('/api', notificationsRoutes);

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

async function startServer() {
  try {
    // Connect to MongoDB
    console.log('🔌 Connecting to MongoDB...');
    await connectDB();
    console.log('✅ Connected to MongoDB');

    // Initialize monitoring
    const companyId = process.env.WHOP_COMPANY_ID;
    if (!companyId) {
      throw new Error('WHOP_COMPANY_ID environment variable is required');
    }

    console.log('🚀 Starting message detection bot...');
    const manager = MonitoringManager.getInstance();
    await manager.initialize(companyId);

    // Start Express server
    app.listen(PORT, () => {
      console.log(`🌐 Message Detection Bot running on port ${PORT}`);
      console.log(`📊 Health check: http://localhost:${PORT}/health`);
      console.log(`🔍 Monitoring status: http://localhost:${PORT}/api/monitor`);
    });

  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down gracefully...');
  const manager = MonitoringManager.getInstance();
  manager.stopMonitoring();
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n🛑 Shutting down gracefully...');
  const manager = MonitoringManager.getInstance();
  manager.stopMonitoring();
  process.exit(0);
});

startServer();

