import express from 'express';
import { getWhopSdk } from '../lib/whop';
import { connectDB } from '../lib/mongodb';
import { User } from '../models/User';
import MonitoringManager from '../services/MonitoringManager';

const router = express.Router();

// Get monitoring status
router.get('/monitor', async (req, res) => {
  try {
    const manager = MonitoringManager.getInstance();
    const status = manager.getStatus();

    res.json({ 
      success: true, 
      status 
    });

  } catch (error) {
    console.error('Get monitor status error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Control monitoring (admin only)
router.post('/monitor', async (req, res) => {
  try {
    const sdk = getWhopSdk();
    const verification = await sdk.verifyUserToken(req.headers);
    
    if (!verification.userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    await connectDB();
    
    const user = await User.findOne({ 
      userId: verification.userId,
      companyId: process.env.WHOP_COMPANY_ID 
    });

    if (!user || !user.isAdmin) {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const { action } = req.body;
    const manager = MonitoringManager.getInstance();

    if (action === 'force-restart') {
      // Force restart monitoring (bypass cooldown and limits)
      await manager.forceRestart();
      const status = manager.getStatus();

      return res.json({ 
        success: true, 
        message: 'Message monitoring force restarted',
        status
      });

    } else if (action === 'reset-restart-attempts') {
      // Reset restart attempts counter
      manager.resetRestartAttempts();
      const status = manager.getStatus();

      return res.json({ 
        success: true, 
        message: 'Restart attempts reset',
        status
      });

    } else if (action === 'clear') {
      await manager.clearMessageTracking();
      return res.json({ 
        success: true, 
        message: 'Message tracking cleared - will start fresh on next poll' 
      });
    } else if (action === 'clear-cache') {
      manager.clearProcessedMessagesCache();
      return res.json({ 
        success: true, 
        message: 'Processed messages cache cleared' 
      });
    } else if (action === 'reset-baselines') {
      await manager.resetAllBaselines();
      return res.json({ 
        success: true, 
        message: 'All message baselines reset to most recent messages' 
      });
    } else {
      return res.status(400).json({ error: 'Invalid action. Use "force-restart", "reset-restart-attempts", "clear", "clear-cache", or "reset-baselines"' });
    }

  } catch (error) {
    console.error('Monitor control error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

