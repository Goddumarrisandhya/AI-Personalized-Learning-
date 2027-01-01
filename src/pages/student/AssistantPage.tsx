import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Send, Trash2 } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { InlineAlert, PageHeader } from '../../components/ui/Common';
import type { ChatMessage } from '../../types';

const STARTER_PROMPTS = [
  'What should I learn next based on my skill gaps?',
  'Explain JWT authentication vs session cookies simply.',
  'Give me 3 portfolio project ideas for my target role.',
  'How should I prepare for a technical interview?',
];

export function AssistantPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api
      .get('/chat')
      .then((res) => setMessages(res.data.messages || []))
      .catch((err) => setError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setError(null);
    setSending(true);
    setInput('');
    try {
      const { data } = await api.post('/chat', { message: trimmed });
      setMessages(data.messages || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleClear = async () => {
    try {
      await api.delete('/chat');
      setMessages([]);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5 flex flex-col h-[calc(100vh-140px)] min-h-[540px]">
      <PageHeader
        title="AI Learning Assistant"
        subtitle="Ask programming doubts, concept explanations, coding questions, project ideas, or interview preparation tips."
        action={
          messages.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Chat
            </button>
          )
        }
      />

      {error && <InlineAlert variant="error" message={error} onDismiss={() => setError(null)} />}

      <div className="flex-1 flex flex-col border border-slate-200 rounded-xl bg-white overflow-hidden">
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {loading ? (
            <div className="text-sm text-slate-500">Loading conversation history...</div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 py-8">
              <h2 className="text-lg font-semibold text-slate-900">How can I help your learning today?</h2>
              <p className="mt-1.5 text-sm text-slate-600 max-w-md">
                Responses adapt to your selected career goal, known skills, and identified skill gaps.
              </p>
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-xl w-full">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className="text-left px-4 py-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:border-blue-400 hover:bg-blue-50/40 transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] sm:max-w-[75%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-50 border border-slate-200 text-slate-800'
                  }`}
                >
                  <p>{m.content}</p>
                  {m.role === 'assistant' && (
                    <p className="mt-2 text-[11px] text-slate-400">
                      {m.aiMode === 'live' ? 'Gemini AI Mentor' : 'Rule-based Fallback'} ·{' '}
                      {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  )}
                </div>
              </div>
            ))
          )}

          {sending && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-600">
                <Loader2 className="w-4 h-4 animate-spin text-purple-700" />
                Thinking...
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form onSubmit={handleSubmit} className="p-4 border-t border-slate-200 bg-slate-50/60 flex gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a coding question, concept doubt, or interview prep prompt..."
            className="flex-1 px-4 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-purple-700 hover:bg-purple-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
