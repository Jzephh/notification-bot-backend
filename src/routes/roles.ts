import express from 'express';
import { getWhopSdk } from '../lib/whop';
import { connectDB } from '../lib/mongodb';
import { User } from '../models/User';
import Role from '../models/Role';

const router = express.Router();

// Get all roles (admin only)
router.get('/roles', async (req, res) => {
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

    const roles = await Role.find({ 
      companyId: process.env.WHOP_COMPANY_ID 
    }).sort({ createdAt: -1 });

    res.json({ 
      success: true, 
      roles 
    });

  } catch (error) {
    console.error('Get roles error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new role (admin only)
router.post('/roles', async (req, res) => {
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

    const { name, description, color } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Role name is required' });
    }

    // Check if role already exists
    const existingRole = await Role.findOne({ 
      companyId: process.env.WHOP_COMPANY_ID,
      name: name.toLowerCase()
    });

    if (existingRole) {
      return res.status(400).json({ error: 'Role already exists' });
    }

    const role = new Role({
      companyId: process.env.WHOP_COMPANY_ID,
      name: name.toLowerCase(),
      description: description || '',
      color: color || '#1976d2'
    });

    await role.save();

    res.json({ 
      success: true, 
      role,
      message: `Role '${name}' created successfully`
    });

  } catch (error) {
    console.error('Create role error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

