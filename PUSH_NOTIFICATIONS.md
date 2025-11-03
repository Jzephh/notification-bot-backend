# Push Notifications Integration

This document explains how the message detection bot sends real-time push notifications to users using the Whop API.

## 🔔 How It Works

When an admin mentions a role (e.g., `@user`, `@flips`, `@green`) in a chat message, the bot:

1. **Detects the role mention** using regex pattern matching
2. **Finds all users** assigned to that role in the database
3. **Sends push notifications** to those users via Whop's notification API
4. **Saves notification records** to the database for history tracking

## 📲 Push Notification Flow

### Automatic Detection (When Admin Types in Chat)
```
Admin types: "@user how r u?"
     ↓
Bot detects @user mention
     ↓
Finds all users with "user" role
     ↓
Sends push notification via Whop API
     ↓
Users receive mobile push notification instantly
     ↓
Notification saved to database
```

### Manual Notification (Via API)
```
Admin calls POST /api/notify
     ↓
Sends push notification via Whop API
     ↓
Users receive mobile push notification
     ↓
Notification saved to database
```

## 🛠️ Implementation Details

### Code Location
- **Service**: `src/services/MessageMonitorService.ts` - `sendRoleNotification()` method
- **API Route**: `src/routes/notifications.ts` - Manual notification endpoint
- **Whop SDK**: `src/lib/whop.ts` - SDK initialization

### Push Notification Parameters
```typescript
await whopSdk.notifications.sendPushNotification({
  title: "@rolename mentioned by Admin",
  content: "The actual message content",
  experienceId: "exp_xxx", // Chat experience ID
  userIds: ["user_xxx", "user_yyy"], // Array of user IDs with the role
  isMention: true, // Triggers immediate mobile push
});
```

## 🎯 Features

### ✅ Duplicate Prevention
- **Message ID Tracking**: Each message is processed only once across all chat experiences
- **Database Check**: Prevents duplicate notifications within 60 seconds
- **Cache Management**: In-memory cache of processed messages

### ✅ Error Handling
- **Graceful Degradation**: If push notification fails, the notification is still saved to database
- **Detailed Logging**: All push notification attempts are logged
- **Retry Logic**: Handled by Whop SDK automatically

### ✅ Real-time Delivery
- **Immediate Push**: `isMention: true` flag ensures instant mobile push
- **No Polling Required**: Users receive notifications without app polling
- **Cross-platform**: Works on iOS and Android via Whop mobile apps

## 📝 Notification Types

### 1. Automatic Role Mention Notifications
Triggered when admin mentions a role in chat:

**Title**: `@{roleName} mentioned by Admin`  
**Content**: The actual message content from chat  
**Experience**: The chat experience where the mention occurred

### 2. Manual Notifications
Sent via API by admins:

**Title**: `@{roleName} - Manual notification from Admin`  
**Content**: Custom message provided in API request  
**Experience**: Specified in request or defaults to company ID

## 🔧 Configuration

### Environment Variables
```env
WHOP_API_KEY=your_api_key          # Required for Whop API access
WHOP_APP_ID=your_app_id            # Required for SDK initialization
WHOP_COMPANY_ID=your_company_id    # Your Whop company
```

### Notification Settings
- **Duplicate Prevention Window**: 60 seconds (configurable in code)
- **Push Delivery**: Immediate via `isMention: true`
- **Batch Size**: All users with role receive notification simultaneously

## 📊 Monitoring

### Success Indicators
```
📲 Sent push notification to X users for role 'rolename'
✅ Notification saved to database for X users with role 'rolename'
```

### Error Indicators
```
❌ Failed to send push notification: [error details]
⚠️ Role 'rolename' not found
⚠️ No users found with role 'rolename'
```

### Duplicate Prevention
```
⏭️ Message already processed, skipping
⏭️ Notification already exists for role 'rolename' and message, skipping
```

## 🧪 Testing

### Test Automatic Notifications
1. Assign a role to a test user
2. As admin, send a message with `@rolename` in any chat
3. Check user receives push notification on mobile
4. Verify notification appears in database

### Test Manual Notifications
```bash
curl -X POST http://localhost:3001/api/notify \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_WHOP_TOKEN" \
  -d '{
    "roleName": "user",
    "message": "Test push notification",
    "experienceId": "exp_xxx"
  }'
```

### Expected Response
```json
{
  "success": true,
  "message": "Notification sent via push and saved for 5 users with role 'user'",
  "notification": { ... },
  "sentTo": 5,
  "pushNotificationSent": true
}
```

## 🚀 Production Considerations

### Performance
- **Batch Notifications**: All users with a role receive notification in one API call
- **Non-blocking**: Push failures don't block database saves
- **Efficient**: Duplicate prevention reduces unnecessary API calls

### Reliability
- **Database Backup**: Notifications saved even if push fails
- **Error Logging**: All errors logged for debugging
- **Retry Logic**: Whop SDK handles automatic retries

### Scalability
- **No Rate Limits**: Whop API handles large user batches
- **Concurrent Processing**: Multiple chat experiences processed in parallel
- **Memory Efficient**: Processed message cache can be cleared

## 🔍 Troubleshooting

### Push Notifications Not Received
1. **Check Whop API credentials** are valid
2. **Verify users have the role** assigned in database
3. **Check user IDs** are correct Whop user IDs
4. **Ensure mobile app** is installed and logged in
5. **Check console logs** for error messages

### Duplicate Notifications
1. **Clear processed message cache**: `POST /api/monitor` with `action: "clear-cache"`
2. **Restart the bot**: `POST /api/monitor` with `action: "force-restart"`
3. **Check database** for duplicate notification records

### No Push Notifications Sent
1. **Verify Whop SDK** is properly initialized
2. **Check `experienceId`** is valid
3. **Ensure `isMention: true`** flag is set
4. **Review API response** for error details

## 📚 API Reference

### Send Manual Notification
**Endpoint**: `POST /api/notify`

**Headers**:
- `Authorization: Bearer <whop_token>`
- `Content-Type: application/json`

**Body**:
```json
{
  "roleName": "user",
  "message": "Your notification message",
  "experienceId": "exp_xxx" // Optional, defaults to company ID
}
```

**Response**:
```json
{
  "success": true,
  "message": "Notification sent via push and saved for 5 users",
  "notification": {
    "companyId": "...",
    "roleName": "user",
    "message": "...",
    "sentBy": "...",
    "sentTo": ["user_1", "user_2", ...]
  },
  "sentTo": 5,
  "pushNotificationSent": true
}
```

## 🎓 Best Practices

1. **Test with small groups** before rolling out to all users
2. **Monitor logs** for push notification failures
3. **Clear cache periodically** to prevent memory growth
4. **Use meaningful role names** that users recognize
5. **Include context** in notification messages
6. **Respect user preferences** for notification frequency

## 🔐 Security

- **Admin-only**: Only admin users can trigger notifications
- **Authentication**: All API requests require Whop token verification
- **Rate Limiting**: Consider implementing rate limits for production
- **Input Validation**: All inputs are validated before processing
