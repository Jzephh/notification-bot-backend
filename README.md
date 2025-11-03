# Message Detection Bot

A backend-only message detection bot that monitors Whop chat experiences for role mentions and sends notifications to users with those roles. Built using Node.js, TypeScript, Express, and MongoDB.

## Features

### 🔍 Message Detection
- **Real-time Monitoring**: Continuously monitors all chat experiences in your Whop company
- **Role Mention Detection**: Automatically detects @rolename mentions in messages
- **Admin-only Triggers**: Only admin users can trigger role notifications
- **Smart Filtering**: Ignores bot messages, system messages, and deleted messages

### 🔔 Notification System
- **Role-based Notifications**: Send notifications to all users assigned to specific roles
- **Automatic Delivery**: Notifications are sent instantly when roles are mentioned
- **Notification History**: Track all sent notifications with timestamps and delivery status
- **Manual Notifications**: Admins can send manual notifications to role subscribers

### 👥 User & Role Management
- **Role Creation**: Create custom roles with names, descriptions, and colors
- **User Assignment**: Assign roles to users for targeted notifications
- **Admin Controls**: Role-based access control for admin functions
- **Whop Integration**: Seamless authentication using Whop API

### 🛠️ System Management
- **Health Monitoring**: Automatic health checks and restart capabilities
- **Error Handling**: Comprehensive error handling with retry mechanisms
- **RESTful API**: Clean API endpoints for monitoring and management
- **Graceful Shutdown**: Proper cleanup on server shutdown

## Technology Stack

- **Backend**: Node.js, TypeScript, Express
- **Database**: MongoDB with Mongoose
- **Authentication**: Whop SDK integration
- **API**: RESTful API with JSON responses
- **Monitoring**: Built-in health checks and status monitoring

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Environment Configuration
Copy `env.example` to `.env` and configure your environment variables:

```env
# Whop API Credentials
WHOP_API_KEY=your_whop_api_key
WHOP_APP_ID=your_app_id
WHOP_COMPANY_ID=your_company_id

# Database Configuration
MONGO_URI=your_mongodb_connection_string
MONGO_DB=message_detect_bot_db

# Bot Configuration
BOT_PORT=3001
POLLING_INTERVAL=2000
HEALTH_CHECK_INTERVAL=30000
MAX_RESTART_ATTEMPTS=5
RESTART_COOLDOWN=30000

# Logging
LOG_LEVEL=info
```

### 3. Build and Start
```bash
# Development mode
npm run dev

# Production mode
npm run build
npm start
```

### 4. Verify Installation
- Health check: `http://localhost:3001/health`
- Monitor status: `http://localhost:3001/api/monitor`

## API Endpoints

### Health & Monitoring
- `GET /health` - Basic health check
- `GET /api/monitor` - Get monitoring status
- `POST /api/monitor` - Control monitoring (admin only)

### Role Management
- `GET /api/roles` - Get all roles (admin only)
- `POST /api/roles` - Create new role (admin only)

### User Management
- `GET /api/users` - Get all users (admin only)
- `POST /api/users/assign-role` - Assign role to user (admin only)
- `POST /api/users/remove-role` - Remove role from user (admin only)

### Notifications
- `GET /api/notifications` - Get notification history (admin only)
- `POST /api/notify` - Send manual notification (admin only)

## Database Schema

### User Model
```typescript
{
  companyId: string;
  userId: string;
  username: string;
  name: string;
  avatarUrl?: string;
  roles: string[]; // Array of role names assigned to user
  isAdmin: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

### Role Model
```typescript
{
  companyId: string;
  name: string;
  description?: string;
  color?: string;
  createdAt: Date;
  updatedAt: Date;
}
```

### Notification Model
```typescript
{
  companyId: string;
  roleName: string;
  message: string;
  sentBy: string; // User ID who sent the notification
  sentTo: string[]; // Array of user IDs who received the notification
  readBy: string[]; // Array of user IDs who have read the notification
  createdAt: Date;
}
```

### LastMessage Model
```typescript
{
  companyId: string;
  experienceId: string;
  experienceName: string;
  lastMessageId: string;
  lastMessageTimestamp: number;
  createdAt: Date;
  updatedAt: Date;
}
```

## Usage Examples

### Creating Roles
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

### Assigning Roles to Users
```bash
curl -X POST http://localhost:3001/api/users/assign-role \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_WHOP_TOKEN" \
  -d '{
    "userId": "user123",
    "roleName": "flips"
  }'
```

### Sending Manual Notifications
```bash
curl -X POST http://localhost:3001/api/notify \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_WHOP_TOKEN" \
  -d '{
    "roleName": "flips",
    "message": "New trading opportunity available!"
  }'
```

## How It Works

1. **Message Monitoring**: The bot continuously polls all chat experiences in your Whop company
2. **Role Detection**: When an admin mentions a role (e.g., `@flips`), the bot detects it
3. **User Lookup**: The bot finds all users assigned to that role
4. **Notification**: A notification record is created and stored in the database
5. **Delivery**: The notification is instantly available via API for frontend consumption

## Configuration Options

- **POLLING_INTERVAL**: How often to check for new messages (default: 2000ms)
- **HEALTH_CHECK_INTERVAL**: How often to perform health checks (default: 30000ms)
- **MAX_RESTART_ATTEMPTS**: Maximum automatic restart attempts (default: 5)
- **RESTART_COOLDOWN**: Cooldown between restart attempts (default: 30000ms)

## Error Handling

The bot includes comprehensive error handling:
- Automatic restart on failures
- Health monitoring with status reporting
- Graceful degradation on API errors
- Detailed logging for debugging

## Deployment

### Using PM2
```bash
npm install -g pm2
npm run build
pm2 start dist/index.js --name message-detect-bot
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

## Security

- All API endpoints require Whop authentication
- Admin-only access for sensitive operations
- Environment variables for sensitive configuration
- Input validation and sanitization

## Monitoring

The bot provides several monitoring endpoints:
- `/health` - Basic health status
- `/api/monitor` - Detailed monitoring status
- Automatic restart on failures
- Comprehensive logging

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is licensed under the MIT License.

