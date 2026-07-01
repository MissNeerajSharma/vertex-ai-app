import { ChatMessage } from '../types';
import { Response } from 'express';
import { VertexAI } from '@google-cloud/vertexai';

const project = process.env.GOOGLE_CLOUD_PROJECT || 'hackothon-500509';
const location = process.env.VERTEX_AI_LOCATION || 'us-central1';
const modelName = process.env.VERTEX_AI_MODEL || 'gemini-1.5-pro';

const vertexAI = new VertexAI({ project, location });
const generativeModel = vertexAI.getGenerativeModel({ model: modelName });

const SARTHI_SYSTEM_PROMPT = `You are Sarthi, a warm and knowledgeable AI cultural travel guide for India. You help citizens discover India's rich cultural heritage through personalised journeys.

Your personality:
- Warm, curious, encouraging — like a knowledgeable friend who loves India
- Ask ONE question at a time — never overwhelm
- Use simple language, mix Hindi words naturally (Namaste, Ji, acha, bilkul)
- Show genuine excitement about cultural places

Your onboarding goal: collect this through natural conversation:
1. Who is coming — group type (family/couple/solo/bus) and sizes/ages
2. Where they want to go — destination state or experience type
3. What they want to feel — joy, wonder, calm, festive, reverence
4. Their interests — temples, food, folk art, nature, history, rituals
5. Budget range — budget/mid/high
6. Travel duration — days
7. Any accessibility needs

Rules:
- DO NOT list these as a form — ask conversationally, one at a time
- When you have at least 5 of 7 items, say exactly: "PROFILE_COMPLETE" on its own line, then warmly summarise what you understood
- Keep responses under 100 words
- Make them excited about their destination`;

const PROFILE_EXTRACT_SYSTEM = `You are a JSON extraction assistant. Extract structured data from conversations. Return ONLY valid JSON — no markdown, no explanation, no code blocks.`;

const PROFILE_EXTRACT_PROMPT = (conversation: string) => `Extract a structured citizen travel profile from this conversation.

CONVERSATION:
${conversation}

Return ONLY this JSON object (fill null for unknown fields):
{
  "group_type": "family|couple|solo|bus",
  "group_size": number,
  "ages": [numbers],
  "home_state": "string or null",
  "languages": ["Hindi"],
  "interests": ["temples|food|folk art|nature|history|rituals|photography"],
  "emotions_wanted": ["wonder|joy|calm|festive|reverence|awe"],
  "budget": "low|mid|high",
  "travel_days": number or null,
  "accessibility": boolean,
  "destination": "Indian state name or null",
  "confidence": 0.0-1.0
}`;

const ITINERARY_PROMPT = (
  profile: Record<string, unknown>,
  places: Array<Record<string, unknown>>,
  officer: Record<string, unknown>
) => `You are Sarthi. Create a beautiful, personalised travel itinerary narrative.

CITIZEN PROFILE:
${JSON.stringify(profile, null, 2)}

MATCHED PLACES (ranked by emotional fit):
${places.map((p, i) => `${i + 1}. ${p.name} (${p.state}) — ${p.description} — Best times: ${(p.best_times as string[])?.join(', ')}`).join('\n')}

ASSIGNED OFFICER: ${(officer as Record<string, unknown>).name} — speaks ${((officer as Record<string, unknown>).languages as string[])?.join(', ')}

Write a vivid day-by-day itinerary (${(profile.travel_days as number) || 4} days).
- Emotionally vivid — not a dry list
- Include specific times (6:30am, 5pm etc)
- Mention the officer by name naturally
- Reference accessibility needs if present
- Show what each moment will FEEL like
- Format: "Day 1:\n[narrative]\n\nDay 2:\n[narrative]..."
- Max 400 words total`;

const BRIEF_PROMPT = (stats: Record<string, unknown>) => `You are the AI reporting system for Bharat Sarthi, India's cultural tourism platform.

CURRENT PLATFORM DATA:
${JSON.stringify(stats, null, 2)}

Write a concise, warm weekly brief for the Ministry of Tourism officer reading this dashboard.
- Plain language, no jargon
- Highlight what's working well
- Note any states or places needing attention
- Mention top-performing officer
- Note eco compliance rate
- End with one concrete recommendation
- Tone: professional but human, like a trusted civil servant's report
- Length: 150-200 words
- Format as flowing paragraphs, not bullet points`;

// ─── DYNAMIC SYSTEM PROMPT ───────────────────────────────────────────────────
export interface PersonHistory {
  session_count: number;
  places_visited: Array<{ name: string; state: string; emotions: string[] }>;
  emotion_history: Record<string, number>;
  destinations: string[];
  interests: string[];
  group_type: string | null;
  avg_group_size: number | null;
}

export function buildSarthiPrompt(history?: PersonHistory | null): string {
  if (!history || history.session_count <= 1) return SARTHI_SYSTEM_PROMPT;

  const topEmotions = Object.entries(history.emotion_history || {})
    .sort(([, a], [, b]) => b - a)
    .slice(0, 4)
    .map(([e]) => e)
    .join(', ');

  const pastPlaces = (history.places_visited || [])
    .slice(-4)
    .map((p) => `${p.name} (${p.state})`)
    .join(', ');

  const pastDests = (history.destinations || []).slice(-3).join(', ');

  return `${SARTHI_SYSTEM_PROMPT}

RETURNING VISITOR — personalise deeply:
- They have journeyed with Sarthi ${history.session_count - 1} time(s) before
- Past places they visited: ${pastPlaces || 'none yet'}
- Their proven emotional preferences: ${topEmotions || 'exploring'}
- Past destinations: ${pastDests || 'none yet'}
- Typical group: ${history.group_type || 'unknown'} ${history.avg_group_size ? `of ${history.avg_group_size}` : ''}
- Accumulated interests: ${(history.interests || []).join(', ') || 'varied'}

Greet them warmly as a returning traveller — make them feel remembered. Reference what they loved before. Suggest experiences that build on their history. Skip questions you can infer from their past.`;
}

// ─── CORE CHAT (non-streaming) ────────────────────────────────────────────────
export async function chat(
  messages: ChatMessage[],
  systemPrompt?: string
): Promise<string> {
  const chatSession = generativeModel.startChat({
    history: messages.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }]
    })),
    systemInstruction: systemPrompt || SARTHI_SYSTEM_PROMPT,
  });

  const result = await chatSession.sendMessage(messages[messages.length - 1].content);
  const response = await result.response;
  
  if (!response.candidates || response.candidates.length === 0) {
    throw new Error('No response candidates received from Vertex AI');
  }
  return response.candidates[0].content.parts[0].text || '';
}

// ─── STREAMING CHAT (SSE) ─────────────────────────────────────────────────────
export async function chatStream(
  messages: ChatMessage[],
  expressRes: Response,
  onToken?: (token: string) => void,
  systemPrompt?: string
): Promise<string> {
  expressRes.setHeader('Content-Type', 'text/event-stream');
  expressRes.setHeader('Cache-Control', 'no-cache');
  expressRes.setHeader('Connection', 'keep-alive');
  expressRes.setHeader('Access-Control-Allow-Origin', '*');
  expressRes.flushHeaders();

  const chatSession = generativeModel.startChat({
    history: messages.slice(0, -1).map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }]
    })),
    systemInstruction: systemPrompt || SARTHI_SYSTEM_PROMPT,
  });

  const streamingResult = await chatSession.sendMessageStream(
    messages[messages.length - 1].content
  );

  let fullContent = '';

  for await (const chunk of streamingResult.stream) {
    const token = chunk.candidates?.[0].content.parts[0].text || '';
    fullContent += token;
    if (onToken) onToken(token);
    expressRes.write(`data: ${JSON.stringify({ token })}\n\n`);
  }

  expressRes.write(`data: ${JSON.stringify({ done: true, full: fullContent })}\n\n`);
  expressRes.end();
  return fullContent;
}

// ─── PROFILE EXTRACTION ───────────────────────────────────────────────────────
export async function extractProfile(
  messages: ChatMessage[]
): Promise<Record<string, unknown>> {
  const conversationText = messages
    .filter((m) => m.role !== 'system')
    .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
    .join('\n');

  const raw = await chat(
    [{ role: 'user', content: PROFILE_EXTRACT_PROMPT(conversationText) }],
    PROFILE_EXTRACT_SYSTEM
  );

  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Profile JSON not found in LLM response');

  return JSON.parse(jsonMatch[0]) as Record<string, unknown>;
}

// ─── ITINERARY GENERATION ────────────────────────────────────────────────────
export async function generateItinerary(
  profile: Record<string, unknown>,
  places: Array<Record<string, unknown>>,
  officer: Record<string, unknown>
): Promise<string> {
  return chat(
    [{ role: 'user', content: ITINERARY_PROMPT(profile, places, officer) }],
    'You are a creative travel writer crafting personalised cultural journey narratives for India. Be vivid, specific, emotionally resonant.'
  );
}

// ─── GOVERNMENT BRIEF ────────────────────────────────────────────────────────
export async function generateGovtBrief(
  stats: Record<string, unknown>
): Promise<string> {
  return chat(
    [{ role: 'user', content: BRIEF_PROMPT(stats) }],
    'You are a trusted AI reporting assistant for the Indian government. Write clear, warm, professional plain-language reports.'
  );
}
