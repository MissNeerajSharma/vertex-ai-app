import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
export default function ChatBubble({ message, streaming }) {
    const isAssistant = message.role === 'assistant';
    const content = message.content.replace('PROFILE_COMPLETE', '').trim();
    if (isAssistant) {
        return (_jsxs("div", { className: "flex items-end gap-2 chat-bubble", children: [_jsx("div", { className: "w-8 h-8 rounded-full bg-gradient-to-br from-saffron-500 to-orange-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0 shadow-sm", children: "S" }), _jsx("div", { className: "max-w-[80%] bg-white border border-stone-200 rounded-2xl rounded-bl-sm px-4 py-3 shadow-sm", children: _jsxs("p", { className: "text-sm text-stone-800 whitespace-pre-wrap leading-relaxed", children: [content, streaming && (_jsx("span", { className: "inline-block w-0.5 h-4 bg-saffron-500 ml-0.5 animate-pulse align-text-bottom" }))] }) })] }));
    }
    return (_jsx("div", { className: "flex justify-end chat-bubble", children: _jsx("div", { className: "max-w-[75%] bg-saffron-600 text-white rounded-2xl rounded-br-sm px-4 py-3 shadow-sm", children: _jsx("p", { className: "text-sm whitespace-pre-wrap leading-relaxed", children: content }) }) }));
}
