// src/ai/DSAInterviewEngine.ts
import { UserProfile } from '../contexts/AppContext';

export async function fetchDSAQuestion(userProfile: UserProfile, previousTopics: string[]) {
  const res = await fetch('http://localhost:3001/api/interview/question', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userProfile, mode: 'dsa', previousTopics })
  });
  if (!res.ok) throw new Error('Failed to fetch question');
  return res.json();
}

export async function evaluateDSAAnswer(question: string, answer: string, code: string) {
  const res = await fetch('http://localhost:3001/api/interview/evaluate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, answer, code, mode: 'dsa' })
  });
  if (!res.ok) throw new Error('Failed to evaluate answer');
  return res.json();
}

export async function generateDSASummary(qaHistory: any[]) {
  const res = await fetch('http://localhost:3001/api/interview/summary', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ qaHistory, mode: 'dsa' })
  });
  if (!res.ok) throw new Error('Failed to generate summary');
  return res.json();
}
