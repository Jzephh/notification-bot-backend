import { ChatExperienceService, ChatExperience } from './ChatExperienceService';
import { LastMessageService } from './LastMessageService';
import { connectDB } from '../lib/mongodb';
import { User } from '../models/User';
import Role from '../models/Role';
import Notification from '../models/Notification';
import { getWhopSdk } from '../lib/whop';

export interface ProcessedMessage {
  id: string;
  content: string;
  userId: string;
  username: string;
  experienceId: string;
  experienceName: string;
  timestamp: number;
}

export interface ChatMessage {
  id: string;
  content: string;
  createdAt: string;
  messageType: string;
  isDeleted: boolean;
  user: {
    id: string;
    username: string;
  };
}

export class MessageMonitorService {
  private companyId: string;
  private chatExperienceService: ChatExperienceService;
  private lastMessageService: LastMessageService;
  private chatExperiences: ChatExperience[] = [];
  private currentExperienceIds: Set<string> = new Set(); // Track current experience IDs to detect changes
  private isRunning: boolean = false;
  private pollingInterval: NodeJS.Timeout | null = null;
  private processedMessages: Set<string> = new Set(); // Track processed message IDs globally
  private refreshCheckCounter: number = 0; // Counter to periodically check for changes
  private readonly REFRESH_CHECK_INTERVAL = 15; // Check for changes every 15 poll cycles (~30 seconds at 2s interval)

  constructor(companyId: string) {
    this.companyId = companyId;
    this.chatExperienceService = new ChatExperienceService(companyId);
    this.lastMessageService = new LastMessageService(companyId);
  }

  /**
   * Start monitoring ALL chat experiences for role mentions
   * This discovers all chat channels for the company and monitors messages from all of them
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      console.log('⚠️ Message monitoring is already running');
      return;
    }

    try {
      await connectDB();
      
      // Discover ALL chat experiences for the company (with pagination)
      console.log('🔍 Discovering all chat experiences...');
      this.chatExperiences = await this.chatExperienceService.discoverChatExperiences();
      
      if (this.chatExperiences.length === 0) {
        console.log('⚠️ No chat experiences found for this company, cannot start monitoring');
        return;
      }

      this.refreshCheckCounter = 0; // Reset refresh counter
      // Initialize current experience IDs set
      this.currentExperienceIds = new Set(this.chatExperiences.map(exp => exp.id));
      console.log(`📡 Will monitor ${this.chatExperiences.length} chat experience(s) for @rolename mentions`);

      // Initialize baseline for all experiences
      await this.initializeNewExperiences();

      // Start polling every 2 seconds (configurable)
      const pollingInterval = parseInt(process.env.POLLING_INTERVAL || '2000');
      this.isRunning = true;
      this.pollingInterval = setInterval(() => {
        this.pollAllExperiences().catch(console.error);
      }, pollingInterval);

      console.log(`✅ Message monitoring started - watching for @rolename mentions in ${this.chatExperiences.length} chat experience(s)`);
      
    } catch (error) {
      console.error('❌ Failed to start message monitoring:', error);
      this.isRunning = false;
    }
  }

  /**
   * Stop monitoring
   */
  stop(): void {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }
    this.isRunning = false;
    console.log('🛑 Message monitoring stopped');
  }

  /**
   * Initialize baseline for ALL experiences (always reset to most recent message on startup)
   */
  private async initializeNewExperiences(): Promise<void> {
    for (const experience of this.chatExperiences) {
      try {
        // ALWAYS set baseline to most recent message when bot starts
        // This prevents processing old messages as new ones
        const latestMessageId = await this.chatExperienceService.getLatestMessageId(experience.id);
        
        if (latestMessageId) {
          // Get the message timestamp
          const messages = await this.chatExperienceService.getMessagesFromChat(experience.id);
          const latestMessage = messages.find((msg: ChatMessage) => msg.id === latestMessageId);
          const timestamp = latestMessage ? parseInt(latestMessage.createdAt) : Date.now();
          
          await this.lastMessageService.updateLastMessageId(
            experience.id,
            experience.name,
            latestMessageId,
            timestamp
          );
          console.log(`🎯 Reset baseline for ${experience.name}: ${latestMessageId} (${new Date(timestamp).toLocaleString()})`);
        } else {
          console.log(`⚠️ No messages found in ${experience.name}, will start from next message`);
        }
      } catch (error) {
        console.error(`❌ Failed to initialize baseline for ${experience.name}:`, error);
      }
    }
  }

  /**
   * Refresh the list of monitored experiences by re-discovering all chat channels
   * This detects new channels that may have been added to the company
   */
  private async refreshExperienceIfChanged(): Promise<void> {
    try {
      // Re-discover all chat experiences for the company
      const discoveredExperiences = await this.chatExperienceService.discoverChatExperiences();
      
      // Create sets for comparison
      const newExperienceIds = new Set(discoveredExperiences.map(exp => exp.id));
      const currentExperienceIds = new Set(this.chatExperiences.map(exp => exp.id));
      
      // Check if there are any changes (new channels added or removed)
      const addedChannels = discoveredExperiences.filter(exp => !currentExperienceIds.has(exp.id));
      const removedChannels = this.chatExperiences.filter(exp => !newExperienceIds.has(exp.id));
      
      if (addedChannels.length > 0 || removedChannels.length > 0) {
        console.log(`🔄 Channel list changed - ${addedChannels.length} added, ${removedChannels.length} removed`);
        
        if (addedChannels.length > 0) {
          console.log(`   ➕ New channels: ${addedChannels.map(exp => `${exp.name} (${exp.id})`).join(', ')}`);
        }
        
        if (removedChannels.length > 0) {
          console.log(`   ➖ Removed channels: ${removedChannels.map(exp => `${exp.name} (${exp.id})`).join(', ')}`);
        }
        
        // Update the experience list
        const oldCount = this.chatExperiences.length;
        this.chatExperiences = discoveredExperiences;
        this.currentExperienceIds = newExperienceIds;
        
        // Clear processed messages cache when channels change to avoid any ID conflicts
        const cacheSize = this.processedMessages.size;
        if (cacheSize > 0) {
          this.processedMessages.clear();
          console.log(`   Cleared ${cacheSize} cached message IDs`);
        }
        
        // Re-initialize baselines for all experiences (including new ones)
        await this.initializeNewExperiences();
        
        console.log(`✅ Updated monitoring: ${oldCount} → ${this.chatExperiences.length} channels`);
      }
    } catch (error) {
      console.error('❌ Error refreshing experiences:', error);
      // Don't throw - continue with current experiences if refresh fails
    }
  }

  /**
   * Poll all chat experiences for new messages
   */
  private async pollAllExperiences(): Promise<void> {
    if (!this.isRunning) return;

    // Periodically check if experience ID has changed in database
    // Check on first poll (immediately after startup) and then every REFRESH_CHECK_INTERVAL cycles
    this.refreshCheckCounter++;
    
    // Check on first poll cycle (counter = 1) or when counter is a multiple of REFRESH_CHECK_INTERVAL + 1
    // This gives us: checks on polls 1, 16, 31, 46... (exactly 15 cycles between checks after first)
    const shouldCheck = this.refreshCheckCounter === 1 || 
                        (this.refreshCheckCounter > this.REFRESH_CHECK_INTERVAL && 
                         (this.refreshCheckCounter - 1) % this.REFRESH_CHECK_INTERVAL === 0);
    
    if (shouldCheck) {
      await this.refreshExperienceIfChanged();
    }

    const promises = this.chatExperiences.map(experience => 
      this.pollExperience(experience)
    );

    await Promise.allSettled(promises);
  }

  /**
   * Poll a single experience for new messages
   */
  private async pollExperience(experience: ChatExperience): Promise<void> {
    try {
      const messages = await this.chatExperienceService.getMessagesFromChat(experience.id);
      
      if (!messages || messages.length === 0) {
        return;
      }

      // Get the last seen message ID from database
      const lastSeenId = await this.lastMessageService.getLastMessageId(experience.id);
      const newMessages: ProcessedMessage[] = [];

      // Find new messages (messages after the last seen ID)
      for (const message of messages) {
        // Skip if this is the last message we've seen
        if (lastSeenId && message.id === lastSeenId) {
          break;
        }

        // Skip bot messages and system messages
        if (message.messageType === 'automated' || message.messageType === 'system') {
          continue;
        }

        // Skip deleted messages
        if (message.isDeleted) {
          continue;
        }

        newMessages.push({
          id: message.id,
          content: message.content,
          userId: message.user.id,
          username: message.user.username,
          experienceId: experience.id,
          experienceName: experience.name,
          timestamp: parseInt(message.createdAt),
        });
      }

      // Update last seen message ID in database
      if (messages.length > 0) {
        const latestMessage = messages[0];
        await this.lastMessageService.updateLastMessageId(
          experience.id,
          experience.name,
          latestMessage.id,
          parseInt(latestMessage.createdAt)
        );
      }

      // Process new messages for role mentions
      for (const message of newMessages) {
        await this.processMessage(message);
      }

    } catch (error) {
      console.error(`❌ Error polling ${experience.name}:`, error);
    }
  }

  /**
   * Process a message for role mentions
   */
  private async processMessage(message: ProcessedMessage): Promise<void> {
    try {
      // Check if this message has already been processed globally
      if (this.processedMessages.has(message.id)) {
        console.log(`⏭️ Message ${message.id} already processed, skipping`);
        return;
      }

      // Check if user is admin
      const user = await User.findOne({ 
        userId: message.userId,
        companyId: this.companyId 
      });

      if (!user || !user.isAdmin) {
        return; // Only admins can trigger role notifications
      }

      // Extract role mentions from message content
      const roleMentions = this.extractRoleMentions(message.content);
      
      if (roleMentions.length === 0) {
        // Mark as processed even if no role mentions to avoid reprocessing
        this.processedMessages.add(message.id);
        return;
      }

      console.log(`🔔 Admin ${message.username} mentioned roles: ${roleMentions.join(', ')}`);

      // Process each role mention
      for (const roleName of roleMentions) {
        await this.sendRoleNotification(roleName, message);
      }

      // Mark message as processed after successful processing
      this.processedMessages.add(message.id);

    } catch (error) {
      console.error('❌ Error processing message:', error);
    }
  }

  /**
   * Extract role mentions from message content
   * Looks for @rolename patterns
   */
  private extractRoleMentions(content: string): string[] {
    const roleMentionRegex = /@(\w+)/g;
    const matches = content.match(roleMentionRegex);
    
    if (!matches) {
      return [];
    }

    // Extract role names (remove @ symbol)
    return matches.map(match => match.substring(1).toLowerCase().trim());
  }


  /**
   * Send notification to users with the specified role
   */
  private async sendRoleNotification(roleName: string, message: ProcessedMessage): Promise<void> {
    try {
      // Find the role
      const role = await Role.findOne({ 
        companyId: this.companyId,
        name: roleName
      });

      if (!role) {
        console.log(`⚠️ Role '${roleName}' not found`);
        return;
      }

      // Get all users who have this role assigned
      const users = await User.find({ 
        companyId: this.companyId,
        roles: roleName
      });

      if (users.length === 0) {
        console.log(`⚠️ No users found with role '${roleName}'`);
        return;
      }

      // Send push notification via Whop API using companyId
      const userIds = users.map(u => u.userId);
      const whopSdk = getWhopSdk();
      
      try {
        await whopSdk.notifications.sendPushNotification({
          title: `@${roleName} mentioned by Admin`,
          content: message.content,
          companyTeamId: this.companyId, // Use companyId instead of experienceId
          userIds: userIds,
          isMention: true, // triggers immediate mobile push
        });
        
        console.log(`📲 Sent push notification to ${userIds.length} users for role '${roleName}' using companyId: ${this.companyId}`);
      } catch (pushError) {
        console.error(`❌ Failed to send push notification:`, pushError);
        // Continue to save in database even if push fails
      }

      // Create notification record in database
      const notification = new Notification({
        companyId: this.companyId,
        roleName: roleName,
        message: `@${roleName} mentioned by Admin in ${message.experienceName}: ${message.content}`,
        sentBy: message.userId,
        sentTo: userIds
      });

      await notification.save();

      console.log(`✅ Notification saved to database for ${users.length} users with role '${roleName}'`);
      
    } catch (error) {
      console.error(`❌ Error sending notification for role '${roleName}':`, error);
    }
  }

  /**
   * Get monitoring status
   */
  getStatus(): {
    isRunning: boolean;
    chatExperiences: ChatExperience[];
    experienceCount: number;
  } {
    return {
      isRunning: this.isRunning,
      chatExperiences: this.chatExperiences,
      experienceCount: this.chatExperiences.length,
    };
  }

  /**
   * Clear all message tracking (useful for fresh start)
   */
  async clearMessageTracking(): Promise<void> {
    await this.lastMessageService.clearAllMessageTracking();
    this.processedMessages.clear(); // Clear the processed messages cache
    console.log('🗑️ Cleared all message tracking - will start fresh on next poll');
  }

  /**
   * Clear processed messages cache (useful for testing)
   */
  clearProcessedMessagesCache(): void {
    this.processedMessages.clear();
    console.log('🗑️ Cleared processed messages cache');
  }

  /**
   * Force reset all baselines to most recent messages (useful for fixing old message issues)
   */
  async resetAllBaselines(): Promise<void> {
    console.log('🔄 Resetting all message baselines to most recent messages...');
    await this.initializeNewExperiences();
    console.log('✅ All baselines reset - bot will only process truly new messages');
  }
}

