import { getWhopSdk } from '../lib/whop';

export interface ChatExperience {
  id: string;
  name: string;
  appName: string;
}

interface ExperienceNode {
  id: string;
  name: string;
  app: {
    name: string;
  };
}

interface PageInfo {
  hasNextPage?: boolean;
  endCursor?: string | null;
}

interface ExperiencesResponse {
  experiencesV2?: {
    nodes?: ExperienceNode[];
    pageInfo?: PageInfo;
  };
}

export class ChatExperienceService {
  private companyId: string;
  private whopSdk: ReturnType<typeof getWhopSdk>;

  constructor(companyId: string) {
    this.companyId = companyId;
    this.whopSdk = getWhopSdk();
  }

  /**
   * Discover all chat experiences for the company with pagination support
   * This fetches ALL experiences across all pages to ensure we don't miss any channels
   */
  async discoverChatExperiences(): Promise<ChatExperience[]> {
    try {
      console.log(`🔍 Discovering all chat experiences for company: ${this.companyId}`);
      
      let allExperiences: ExperienceNode[] = [];
      let hasNextPage = true;
      let endCursor: string | null = null;

      // Fetch all pages with pagination
      while (hasNextPage) {
        const experiences: ExperiencesResponse = await this.whopSdk.experiences.listExperiences({
          companyId: this.companyId,
          ...(endCursor && { after: endCursor })
        });

        const nodes = experiences.experiencesV2?.nodes || [];
        allExperiences = allExperiences.concat(nodes);

        const pageInfo = experiences.experiencesV2?.pageInfo;
        hasNextPage = pageInfo?.hasNextPage || false;
        endCursor = pageInfo?.endCursor || null;

        if (hasNextPage) {
          console.log(`   Fetched page with ${nodes.length} experiences, fetching next page...`);
        }
      }

      // Filter to only chat experiences
      const chatExperiences = allExperiences
        .filter((exp: ExperienceNode) => 
          exp.app?.name?.toLowerCase().includes('chat') || 
          exp.name?.toLowerCase().includes('chat')
        )
        .map((exp: ExperienceNode) => ({
          id: exp.id,
          name: exp.name,
          appName: exp.app?.name || 'Unknown',
        }));

      console.log(`📡 Found ${chatExperiences.length} chat experiences across all pages:`, 
        chatExperiences.map((exp: ChatExperience) => `${exp.name} (${exp.id})`));

      return chatExperiences;
    } catch (error) {
      console.error('❌ Failed to discover chat experiences:', error);
      throw error;
    }
  }

  /**
   * Get messages from a specific chat experience
   */
  async getMessagesFromChat(experienceId: string) {
    try {
      const result = await this.whopSdk.messages.listMessagesFromChat({
        chatExperienceId: experienceId,
      });

      return result.posts || [];
    } catch (error) {
      console.error(`❌ Failed to get messages from chat ${experienceId}:`, error);
      throw error;
    }
  }

  /**
   * Get the latest message ID from a chat experience
   */
  async getLatestMessageId(experienceId: string): Promise<string | null> {
    try {
      const messages = await this.getMessagesFromChat(experienceId);
      return messages.length > 0 ? messages[0].id : null;
    } catch (error) {
      console.error(`❌ Failed to get latest message ID from ${experienceId}:`, error);
      return null;
    }
  }

  /**
   * Get a specific chat experience by ID
   */
  async getChatExperienceById(experienceId: string): Promise<ChatExperience | null> {
    try {
      console.log(`🔍 Getting chat experience by ID: ${experienceId}`);
      
      const experiences: ExperiencesResponse = await this.whopSdk.experiences.listExperiences({
        companyId: this.companyId,
      });

      const nodes = experiences.experiencesV2?.nodes || [];
      const targetExperience = nodes
        .filter((exp: ExperienceNode) => 
          exp.app?.name?.toLowerCase().includes('chat') || 
          exp.name?.toLowerCase().includes('chat')
        )
        .find((exp: ExperienceNode) => exp.id === experienceId);

      if (targetExperience) {
        const chatExperience: ChatExperience = {
          id: targetExperience.id,
          name: targetExperience.name,
          appName: targetExperience.app.name,
        };
        
        console.log(`✅ Found chat experience: ${chatExperience.name} (${chatExperience.id})`);
        return chatExperience;
      } else {
        console.log(`⚠️ Chat experience '${experienceId}' not found`);
        return null;
      }
    } catch (error) {
      console.error(`❌ Failed to get chat experience by ID ${experienceId}:`, error);
      return null;
    }
  }
}

