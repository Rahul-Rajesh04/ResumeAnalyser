// src/ai/ResumeGeneratorEngine.ts
import { UserProfile } from '../contexts/AppContext';

export interface GeneratedResume {
  sections: {
    summary: string;
    skills: Array<{ category: string; items: string[] }>;
    experience: Array<{ company: string; position: string; duration: string; bullets: string[] }>;
    projects: Array<{ title: string; technologies: string[]; bullets: string[] }>;
    education: Array<{ degree: string; institution: string; year: string }>;
    certifications: Array<{ name: string; issuer: string; date: string }>;
  };
}

export async function generateResume(userProfile: UserProfile): Promise<GeneratedResume | null> {
  const API_ENDPOINT = 'http://localhost:3001/api/generate-resume';

  try {
    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userProfile }),
    });

    if (!response.ok) {
      throw new Error('Server responded with an error');
    }

    const json = await response.json();
    return json.data as GeneratedResume;
  } catch (error) {
    console.error('Failed to generate resume:', error);
    return null;
  }
}
