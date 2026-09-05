// src/ai/ChatEngine.ts
import { UserProfile } from '../contexts/AppContext';

export interface ChatMessage {
  role: 'user' | 'mentor';
  content: string;
}

export async function sendChatMessage(message: string, history: ChatMessage[], userProfile: UserProfile): Promise<{ reply: string }> {
  const API_ENDPOINT = 'http://localhost:3001/api/chat';

  try {
    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, history, userProfile }),
    });

    if (!response.ok) {
      throw new Error('Server responded with an error');
    }

    const data = await response.json();
    return { reply: data.reply || 'I am sorry, I did not understand that.' };
  } catch (error) {
    console.error('Failed to send chat message:', error);
    return { reply: 'Sorry, I am having trouble connecting to the server right now.' };
  }
}
