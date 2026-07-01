import React from 'react';

interface Props {
  message: { role: 'user' | 'assistant'; content: string; ts: string };
  streaming?: boolean;
}

export default function ChatBubble({ message, streaming }: Props) {
  const isAssistant = message.role === 'assistant';
  const content = message.content.replace('PROFILE_COMPLETE', '').trim();

  if (isAssistant) {
    return (
      <div className="flex items-end gap-2 chat-bubble">
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-saffron-500 to-orange-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0 shadow-sm">
          S
        </div>
        <div className="max-w-[80%] bg-white border border-stone-200 rounded-2xl rounded-bl-sm px-4 py-3 shadow-sm">
          <p className="text-sm text-stone-800 whitespace-pre-wrap leading-relaxed">
            {content}
            {streaming && (
              <span className="inline-block w-0.5 h-4 bg-saffron-500 ml-0.5 animate-pulse align-text-bottom" />
            )}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-end chat-bubble">
      <div className="max-w-[75%] bg-saffron-600 text-white rounded-2xl rounded-br-sm px-4 py-3 shadow-sm">
        <p className="text-sm whitespace-pre-wrap leading-relaxed">{content}</p>
      </div>
    </div>
  );
}
