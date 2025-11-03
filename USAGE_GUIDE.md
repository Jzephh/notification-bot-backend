# Message Detection Bot - Usage Guide

## Quick Start

### 1. Initial Setup
```bash
# Clone or download the bot
cd message_detect

# Run setup script
npm run setup

# Test the setup
npm run test-setup
```

### 2. Configure Environment
Edit the `.env` file with your Whop credentials:
```env
WHOP_API_KEY=your_actual_api_key
WHOP_APP_ID=your_actual_app_id
WHOP_COMPANY_ID=your_actual_company_id
MONGO_URI=your_actual_mongodb_connection_string
```

### 3. Build and Start
```bash
# Development mode (with auto-reload)
npm run dev

# Production mode
npm run build
npm start
```

### 4. Setup Admin User
```bash
# After building, setup admin user and sample roles
npm run build
node admin-setup.js <your_admin_user_id>
```

## How It Works

### Message Detection Flow
1. **Bot starts** and connects to MongoDB
2. **Discovers chat experiences** in your Whop company
3. **Monitors messages** every 2 seconds (configurable)
4. **Detects role mentions** when admins type `@rolename`
5. **Finds users** assigned to that role
6. **Creates notifications** in the database
7. **Logs activity** for monitoring

### Role Mention Detection
The bot looks for patterns like:
- `@flips` - mentions the "flips" role
- `@green` - mentions the "green" role  
- `@yellow` - mentions the "yellow" role
- `@premium` - mentions the "premium" role

Only **admin users** can trigger role notifications by mentioning roles in chat.

## API Usage Examples

### Health Check
```bash
curl http://localhost:3001/health
```

### Get Monitoring Status
```bash
curl http://localhost:3001/api/monitor
```

### Create a Role
```bash
curl -X POST http://localhost:3001/api/roles \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_WHOP_TOKEN" \
  -d '{
    "name": "flips",
    "description": "For flip traders",
    "color": "#1976d2"
  }'
```

### Assign Role to User
```bash
curl -X POST http://localhost:3001/api/users/assign-role \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_WHOP_TOKEN" \
  -d '{
    "userId": "user123",
    "roleName": "flips"
  }'
```

### Send Manual Notification
```bash
curl -X POST http://localhost:3001/api/notify \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_WHOP_TOKEN" \
  -d '{
    "roleName": "flips",
    "message": "New trading opportunity available!"
  }'
```

### Get All Notifications
```bash
curl http://localhost:3001/api/notifications \
  -H "Authorization: Bearer YOUR_WHOP_TOKEN"
```

## Configuration Options

### Environment Variables
- `BOT_PORT` - Server port (default: 3001)
- `POLLING_INTERVAL` - Message check interval in ms (default: 2000)
- `HEALTH_CHECK_INTERVAL` - Health check interval in ms (default: 30000)
- `MAX_RESTART_ATTEMPTS` - Max auto-restart attempts (default: 5)
- `RESTART_COOLDOWN` - Cooldown between restarts in ms (default: 30000)

### Monitoring Controls
```bash
# Force restart monitoring
curl -X POST http://localhost:3001/api/monitor \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_WHOP_TOKEN" \
  -d '{"action": "force-restart"}'

# Reset restart attempts
curl -X POST http://localhost:3001/api/monitor \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_WHOP_TOKEN" \
  -d '{"action": "reset-restart-attempts"}'

# Clear message tracking
curl -X POST http://localhost:3001/api/monitor \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_WHOP_TOKEN" \
  -d '{"action": "clear"}'
```

## Database Management

### View Users
```bash
curl http://localhost:3001/api/users \
  -H "Authorization: Bearer YOUR_WHOP_TOKEN"
```

### View Roles
```bash
curl http://localhost:3001/api/roles \
  -H "Authorization: Bearer YOUR_WHOP_TOKEN"
```

### Remove Role from User
```bash
curl -X POST http://localhost:3001/api/users/remove-role \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_WHOP_TOKEN" \
  -d '{
    "userId": "user123",
    "roleName": "flips"
  }'
```

## Monitoring and Troubleshooting

### Check Bot Status
```bash
# Basic health check
curl http://localhost:3001/health

# Detailed monitoring status
curl http://localhost:3001/api/monitor
```

### Common Issues

1. **Bot not detecting messages**
   - Check if monitoring is running: `GET /api/monitor`
   - Verify admin user is properly configured
   - Check MongoDB connection

2. **No chat experiences found**
   - Verify WHOP_COMPANY_ID is correct
   - Check Whop API credentials
   - Ensure company has chat experiences

3. **Notifications not being sent**
   - Verify users are assigned to roles
   - Check if role exists in database
   - Confirm admin user is triggering mentions

### Logs
The bot provides detailed console logging:
- `🔍` - Discovery operations
- `📡` - Monitoring status
- `🔔` - Role mentions detected
- `✅` - Successful operations
- `❌` - Errors
- `⚠️` - Warnings

## Production Deployment

### Using PM2
```bash
# Install PM2
npm install -g pm2

# Build the bot
npm run build

# Start with PM2
pm2 start dist/index.js --name message-detect-bot

# Monitor
pm2 monit

# View logs
pm2 logs message-detect-bot
```

### Using Docker
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY dist ./dist
EXPOSE 3001
CMD ["node", "dist/index.js"]
```

### Environment Variables for Production
```env
# Production settings
BOT_PORT=3001
POLLING_INTERVAL=2000
HEALTH_CHECK_INTERVAL=30000
MAX_RESTART_ATTEMPTS=5
RESTART_COOLDOWN=30000
LOG_LEVEL=info

# Use production MongoDB
MONGO_URI=mongodb://production-server:27017/message_detect_bot_db
```

## Security Considerations

1. **Environment Variables**: Never commit `.env` file to version control
2. **API Keys**: Keep Whop API keys secure and rotate regularly
3. **Database**: Use MongoDB authentication and network security
4. **Admin Access**: Only trusted users should have admin privileges
5. **Rate Limiting**: Consider implementing rate limiting for production

## Integration with Frontend

The bot provides a RESTful API that can be integrated with any frontend:

### React Example
```javascript
// Get monitoring status
const getStatus = async () => {
  const response = await fetch('/api/monitor', {
    headers: { 'Authorization': `Bearer ${token}` }
  });
  return response.json();
};

// Send notification
const sendNotification = async (roleName, message) => {
  const response = await fetch('/api/notify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ roleName, message })
  });
  return response.json();
};
```

## Support

For issues or questions:
1. Check the logs for error messages
2. Verify environment configuration
3. Test API endpoints manually
4. Check MongoDB connection and data
5. Review Whop API documentation

The bot is designed to be self-healing with automatic restarts, but manual intervention may be needed for configuration issues.

