import express from 'express';
import { getWhopSdk } from '../lib/whop';
import { connectDB } from '../lib/mongodb';
import { User } from '../models/User';
import Role from '../models/Role';
import Notification from '../models/Notification';

const router = express.Router();

// Get all notifications (admin only)
router.get('/notifications', async (req, res) => {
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

    const notifications = await Notification.find({ 
      companyId: process.env.WHOP_COMPANY_ID 
    }).sort({ createdAt: -1 }).limit(100);

    res.json({ 
      success: true, 
      notifications 
    });

  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Send manual notification to role (admin only)
router.post('/notify', async (req, res) => {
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

    const { roleName, message } = req.body;

    if (!roleName || !message) {
      return res.status(400).json({ error: 'Role name and message are required' });
    }

    // Find the role
    const role = await Role.findOne({ 
      companyId: process.env.WHOP_COMPANY_ID,
      name: roleName.toLowerCase()
    });

    if (!role) {
      return res.status(404).json({ error: 'Role not found' });
    }

    // Get all users who have this role assigned
    const users = await User.find({ 
      companyId: process.env.WHOP_COMPANY_ID,
      roles: roleName.toLowerCase()
    });

    if (users.length === 0) {
      return res.status(404).json({ error: 'No users found with this role' });
    }

    const userIds = users.map(u => u.userId);

    // Send push notification via Whop API using companyId
    let pushNotificationSent = false;
    try {
      await sdk.notifications.sendPushNotification({
        title: `@${roleName} - Manual notification from Admin`,
        content: message,
        companyTeamId: process.env.WHOP_COMPANY_ID, // Use companyId instead of experienceId
        userIds: userIds,
        isMention: true, // triggers immediate mobile push
      });
      pushNotificationSent = true;
      console.log(`📲 Sent push notification to ${userIds.length} users for role '${roleName}' using companyId: ${process.env.WHOP_COMPANY_ID}`);
    } catch (pushError) {
      console.error(`❌ Failed to send push notification:`, pushError);
      // Continue to save in database even if push fails
    }

    // Create notification record in database
    const notification = new Notification({
      companyId: process.env.WHOP_COMPANY_ID!,
      roleName: roleName.toLowerCase(),
      message: message,
      sentBy: verification.userId,
      sentTo: userIds
    });

    await notification.save();

    res.json({ 
      success: true, 
      message: `Notification ${pushNotificationSent ? 'sent via push and saved' : 'saved'} for ${users.length} users with role '${roleName}'`,
      notification,
      sentTo: users.length,
      pushNotificationSent
    });

  } catch (error) {
    console.error('Send notification error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

