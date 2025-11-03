# Quick Start Guide - Message Detection Bot

## 🚀 Start the Bot

```bash
# Make sure your .env file is configured with MongoDB connection
npm run dev
```

## 🎯 What You Should See

```
[dotenv@17.2.3] injecting env (12) from .env
🔌 Connecting to MongoDB...
✅ Connected to MongoDB
🚀 Starting message detection bot...
🔍 Discovering chat experiences for company: biz_xxx
📡 Found X chat experiences
📡 Monitoring X chat experiences for role mentions
✅ Message monitoring started - watching for @rolename mentions
🌐 Message Detection Bot running on port 3001
📊 Health check: http://localhost:3001/health
🔍 Monitoring status: http://localhost:3001/api/monitor
```

## ✅ How to Test

### 1. Verify Bot is Running
```bash
curl http://localhost:3001/health
```

Expected response:
```json
{
  "status": "ok",
  "timestamp": "2025-10-25T...",
  "monitoring": {
    "isRunning": true,
    "experienceCount": 6,
    ...
  }
}
```

### 2. Test Role Mention Detection

1. **Make sure you have:**
   - A user assigned to a role (e.g., "user" role)
   - Admin privileges for the sender

2. **Send a message in chat:**
   ```
   @user how r u?
   ```

3. **Watch the bot logs:**
   ```
   🔔 Admin username mentioned roles: user
   📲 Sent push notification to X users for role 'user'
   ✅ Notification saved to database for X users with role 'user'
   ```

4. **User receives:**
   - 📱 **Mobile push notification** instantly
   - ✅ **Only 1 notification** (not 6 duplicates!)

### 3. Check for Duplicates (Should be Fixed)

When you send `@user how r u?` once, you should see:
- ✅ **1 notification** created
- ⏭️ Duplicate prevention logs for subsequent chat experiences

Logs should show:
```
🔔 Admin username mentioned roles: user
📲 Sent push notification to 1 users for role 'user'
⏭️ Message msg_xxx already processed, skipping
⏭️ Message msg_xxx already processed, skipping
⏭️ Message msg_xxx already processed, skipping
... (5 more times for other chat experiences)
```

## 🐛 Troubleshooting

### No Push Notifications Sent?

**Check 1: MongoDB Connection**
```bash
# Test MongoDB connection
node test-mongo.js
```

**Check 2: User Has Role**
Make sure the user is assigned to the role you're mentioning:
```
- User must exist in database
- User must have the role in their "roles" array
- Role must exist in the "roles" collection
```

**Check 3: Sender is Admin**
Only admin users can trigger role notifications. Check if sender has `isAdmin: true`.

### Still Getting 6 Duplicate Notifications?

**Solution 1: Clear the cache**
```bash
curl -X POST http://localhost:3001/api/monitor \
  -H "Content-Type: application/json" \
  -d '{"action": "clear-cache"}'
```

**Solution 2: Restart the bot**
```bash
# Stop the bot (Ctrl+C)
npm run dev
```

**Solution 3: Clear tracking and restart**
```bash
curl -X POST http://localhost:3001/api/monitor \
  -H "Content-Type: application/json" \
  -d '{"action": "clear"}'
```

### MongoDB Connection Error?

**Update your .env file with the working connection string:**
```env
MONGO_URI=mongodb+srv://pypreedee_db_user:6GZ1WgO3yYFeXOvJ@frosireps.dnbzuhu.mongodb.net/?retryWrites=true&w=majority&appName=frosireps
```

## 📱 Expected User Experience

### Before Fix:
```
Admin: "@user how r u?"
User receives: 📱 📱 📱 📱 📱 📱 (6 duplicate notifications!)
```

### After Fix:
```
Admin: "@user how r u?"
User receives: 📱 (1 notification only!)
```

## 🎓 Key Features Working

- ✅ **Role mention detection** - Detects `@rolename` in messages
- ✅ **Push notifications** - Sends via Whop API to mobile devices
- ✅ **Duplicate prevention** - Only 1 notification per message
- ✅ **Database storage** - Saves notification history
- ✅ **Admin-only triggers** - Only admins can trigger notifications
- ✅ **Health monitoring** - Auto-restart on failures
- ✅ **Error handling** - Graceful degradation

## 🔧 Useful Commands

### Check Bot Status
```bash
curl http://localhost:3001/api/monitor
```

### Force Restart
```bash
curl -X POST http://localhost:3001/api/monitor \
  -H "Content-Type: application/json" \
  -d '{"action": "force-restart"}'
```

### Clear Cache
```bash
curl -X POST http://localhost:3001/api/monitor \
  -H "Content-Type: application/json" \
  -d '{"action": "clear-cache"}'
```

### Send Manual Notification
```bash
curl -X POST http://localhost:3001/api/notify \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_WHOP_TOKEN" \
  -d '{
    "roleName": "user",
    "message": "Test notification"
  }'
```

## ✨ Summary

Your bot now:
1. ✅ **Detects role mentions** in all chat experiences
2. ✅ **Sends push notifications** via Whop API
3. ✅ **Prevents duplicates** (fixed the 6 duplicate issue)
4. ✅ **Delivers instantly** to mobile devices
5. ✅ **Works reliably** with health monitoring

**The duplicate notification bug has been fixed!** 🎉

You should now get **only 1 notification** when you send `@user how r u?` instead of 6 duplicates.
