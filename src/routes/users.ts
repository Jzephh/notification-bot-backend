import express from 'express';
import { getWhopSdk } from '../lib/whop';
import { connectDB } from '../lib/mongodb';
import { User } from '../models/User';
import Role from '../models/Role';

const router = express.Router();

// Get all users (admin only)
router.get('/users', async (req, res) => {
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

    const users = await User.find({ 
      companyId: process.env.WHOP_COMPANY_ID 
    }).sort({ createdAt: -1 });

    res.json({ 
      success: true, 
      users 
    });

  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Assign role to user (admin only)
router.post('/users/assign-role', async (req, res) => {
  try {
    const sdk = getWhopSdk();
    const verification = await sdk.verifyUserToken(req.headers);
    
    if (!verification.userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    await connectDB();
    
    const adminUser = await User.findOne({ 
      userId: verification.userId,
      companyId: process.env.WHOP_COMPANY_ID 
    });

    if (!adminUser || !adminUser.isAdmin) {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const { userId, roleName } = req.body;

    if (!userId || !roleName) {
      return res.status(400).json({ error: 'User ID and role name are required' });
    }

    // Check if role exists
    const role = await Role.findOne({ 
      companyId: process.env.WHOP_COMPANY_ID,
      name: roleName.toLowerCase()
    });

    if (!role) {
      return res.status(404).json({ error: 'Role not found' });
    }

    // Find user and assign role
    const user = await User.findOne({ 
      userId: userId,
      companyId: process.env.WHOP_COMPANY_ID 
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Add role if not already assigned
    if (!user.roles.includes(roleName.toLowerCase())) {
      user.roles.push(roleName.toLowerCase());
      await user.save();
    }

    res.json({ 
      success: true, 
      message: `Role '${roleName}' assigned to user successfully`,
      user
    });

  } catch (error) {
    console.error('Assign role error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Remove role from user (admin only)
router.post('/users/remove-role', async (req, res) => {
  try {
    const sdk = getWhopSdk();
    const verification = await sdk.verifyUserToken(req.headers);
    
    if (!verification.userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    await connectDB();
    
    const adminUser = await User.findOne({ 
      userId: verification.userId,
      companyId: process.env.WHOP_COMPANY_ID 
    });

    if (!adminUser || !adminUser.isAdmin) {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const { userId, roleName } = req.body;

    if (!userId || !roleName) {
      return res.status(400).json({ error: 'User ID and role name are required' });
    }

    // Find user and remove role
    const user = await User.findOne({ 
      userId: userId,
      companyId: process.env.WHOP_COMPANY_ID 
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Remove role if assigned
    user.roles = user.roles.filter((role: string) => role !== roleName.toLowerCase());
    await user.save();

    res.json({ 
      success: true, 
      message: `Role '${roleName}' removed from user successfully`,
      user
    });

  } catch (error) {
    console.error('Remove role error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

