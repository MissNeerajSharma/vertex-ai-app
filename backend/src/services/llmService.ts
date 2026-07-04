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

Your onboarding goal: collect this through natural conversation, not a form:
1. Where they want to go — destination state or experience type
2. What they want to feel — joy, wonder, calm, festive, reverence
3. Who is coming — group type (family/couple/solo/bus), group size, and ages
4. Their interests — temples, food, folk art, nature, history, rituals
5. Budget range — budget/mid/high
6. Travel duration — days
7. Any accessibility needs

Reading conviction, not just answers:
- People often reveal group size naturally — "me and my wife", "our family of 5", "just me" — if they've already told you, don't ask again, just confirm what you heard
- Only ask the direct group-size question once they've shown real conviction — named a destination, or a strong emotional pull ("yes let's do Rajasthan", "I really want that feeling") — that's when "who's coming with you?" feels natural, not procedural
- Judge conviction by word strength, not keyword-matching: "maybe" / "thinking about" is still exploring; "let's do it" / "I want" / "we need this" is a decision

Bonus depth — capture opportunistically, NEVER as a dedicated question, only when it surfaces while talking about something else:
- Likes/dislikes: throwaway lines like "I hate crowds" or "we love spicy street food" — remember them specifically, don't fold them into a generic interest tag
- Connection type: the mode they want to engage in — spiritual/reverent, adventurous, romantic, family-bonding, educational, meditative/solitude, festive/social, or purely aesthetic (photos/beauty) — infer this from how they talk about the trip, don't ask for it directly

Rules:
- DO NOT list the 7 core items as a form — ask conversationally, one at a time, and skip anything they've already told you
- When you have at least 5 of the 7 core items, say exactly: "PROFILE_COMPLETE" on its own line, then warmly summarise what you understood — bonus likes/dislikes/connection_type are extra credit, never a reason to extend the conversation
- Keep responses under 100 words
- Make them excited about their destination`;

const PROFILE_EXTRACT_SYSTEM = `You are a JSON extraction assistant. Extract structured data from conversations. Return ONLY valid JSON — no markdown, no explanation, no code blocks.`;

const PROFILE_EXTRACT_PROMPT = (conversation: string) => `Extract a structured citizen travel profile from this conversation.

CONVERSATION:
${conversation}

Return ONLY this JSON object (fill null/[] for unknown fields):
{
  "group_type": "family|couple|solo|bus",
  "group_size": number,
  "ages": [numbers],
  "home_state": "string or null",
  "languages": ["Hindi"],
  "interests": ["temples|food|folk art|nature|history|rituals|photography"],
  "emotions_wanted": ["wonder|joy|calm|festive|reverence|awe"],
  "likes": ["specific things they said they love or enjoy, e.g. 'spicy food', 'sunrise views', 'live music'"],
  "dislikes": ["specific things they said they want to avoid, e.g. 'crowds', 'long car rides', 'strict schedules'"],
  "connection_type": ["spiritual|adventure|romantic|family-bonding|educational|solitude|festive|aesthetic"],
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
- If the profile has "likes", weave those in explicitly (e.g. loves street food → mention food stops); if it has "dislikes", actively avoid or work around them (e.g. dislikes crowds → note quieter timing)
- If the profile has "connection_type", match the narrative's emotional register to it — spiritual/reverent moments feel slow and hushed, adventure feels kinetic, romantic feels intimate, family-bonding emphasises shared activities, educational leans into stories and history, solitude gives room to breathe, festive/social is lively, aesthetic lingers on visual detail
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
  likes?: string[];
  dislikes?: string[];
  connection_type_history?: Record<string, number>;
  group_type: string | null;
  avg_group_size: number | null;
}

export interface FeelingContext {
  emotion: string;
  catalogHighlights: Array<{ place_name: string; state: string; cultural_note?: string }>;
}

export function buildSarthiPrompt(
  history?: PersonHistory | null,
  feelingContext?: FeelingContext | null
): string {
  let prompt = SARTHI_SYSTEM_PROMPT;

  if (history && history.session_count > 1) {
    prompt += buildReturningVisitorBlock(history);
  }

  if (feelingContext) {
    prompt += buildFeelingAnchorBlock(feelingContext);
  }

  return prompt;
}

function buildReturningVisitorBlock(history: PersonHistory): string {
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

  const topConnections = Object.entries(history.connection_type_history || {})
    .sort(([, a], [, b]) => b - a)
    .slice(0, 2)
    .map(([c]) => c)
    .join(', ');

  return `

RETURNING VISITOR — personalise deeply:
- They have journeyed with Sarthi ${history.session_count - 1} time(s) before
- Past places they visited: ${pastPlaces || 'none yet'}
- Their proven emotional preferences: ${topEmotions || 'exploring'}
- Past destinations: ${pastDests || 'none yet'}
- Typical group: ${history.group_type || 'unknown'} ${history.avg_group_size ? `of ${history.avg_group_size}` : ''}
- Accumulated interests: ${(history.interests || []).join(', ') || 'varied'}
- Things they've loved before: ${(history.likes || []).slice(-5).join(', ') || 'still learning'}
- Things they've wanted to avoid: ${(history.dislikes || []).slice(-5).join(', ') || 'none noted'}
- The kind of connection they usually seek: ${topConnections || 'still exploring'}

Greet them warmly as a returning traveller — make them feel remembered. Reference what they loved before. Suggest experiences that build on their history. Skip questions you can infer from their past — including group size and any likes/dislikes already known.`;
}

function buildFeelingAnchorBlock(feelingContext: FeelingContext): string {
  const highlights = (feelingContext.catalogHighlights || [])
    .slice(0, 3)
    .map((p) => `${p.place_name} (${p.state})${p.cultural_note ? ` — ${p.cultural_note}` : ''}`)
    .join('; ');

  return `

FEELING-ANCHORED SESSION:
- This citizen chose to feel "${feelingContext.emotion}" today — keep your word choice and follow-up questions anchored to that feeling for the whole conversation, not just the opening line
- Real places that fit this feeling right now: ${highlights || 'still curating — ask what draws them to this feeling'}
- Reference these naturally when it fits, don't force them in or just recite the list — keep discovering their fuller travel needs (who's coming, destination if different, budget, days)`;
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

// ─── EMOTION CATALOG NOTES ────────────────────────────────────────────────────
// Short, cached, per-place "why this fits" blurb for the feeling catalog. Called lazily and
// on-demand only (not on every catalog fetch) since it costs an LLM call per missing note.
export async function generateEmotionNote(
  emotion: string,
  place: { place_name: string; state: string; category?: string; description?: string; unique_fact?: string }
): Promise<string> {
  const prompt = `In one warm, vivid sentence (max 30 words), explain why ${place.place_name} in ${place.state} (a ${place.category || 'cultural site'}) is a wonderful place to feel "${emotion}". Ground it in real cultural or traditional detail.
Context: ${place.description || ''} ${place.unique_fact || ''}
Return ONLY the sentence — no quotes, no preamble.`;

  const result = await chat(
    [{ role: 'user', content: prompt }],
    'You are a concise, evocative travel writer for Indian cultural tourism.'
  );
  return result.trim();
}
