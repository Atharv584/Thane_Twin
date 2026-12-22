import { useState, useEffect, type FormEvent } from 'react';
import { ChatText, PaperPlaneTilt } from '@phosphor-icons/react';

interface ChatMessage {
  id: string;
  senderName: string;
  senderEmail: string;
  text: string;
  sentAt: string;
}

interface CitizenChatroomProps {
  userName: string;
  userEmail: string;
}

export function CitizenChatroom({ userName, userEmail }: CitizenChatroomProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const loadMessages = () => {
    fetch('/api/chat')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.messages)) setMessages(data.messages);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadMessages();
    const interval = setInterval(loadMessages, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ senderName: userName, senderEmail: userEmail, text }),
      });
      const data = await res.json();
      if (res.ok && data?.message) {
        setMessages((prev) => [...prev, data.message]);
        setText('');
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="bg-white border border-[#d4d4d8]">
      <div className="bg-[#111111] text-white px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ChatText size={15} weight="light" />
          <span className="text-xs font-semibold tracking-wide">
            Thane Citizen Chatroom
          </span>
        </div>
        <span className="font-mono text-[11px] text-zinc-400">
          {messages.length} MESSAGES
        </span>
      </div>

      <div className="h-64 overflow-y-auto p-4 space-y-2.5 bg-[#fafafa]">
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center font-mono text-xs text-zinc-500">
            No messages yet. Start a conversation with Thane citizens!
          </div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className="bg-white border border-[#d4d4d8] px-3 py-2">
              <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-zinc-500">
                <span className="font-bold text-[#111111]">{m.senderName}</span>
                <span>{new Date(m.sentAt).toLocaleTimeString()}</span>
              </div>
              <p className="mt-1 text-xs text-zinc-800">{m.text}</p>
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleSend} className="p-3 border-t border-[#d4d4d8] flex gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Message other Thane citizens..."
          className="flex-1 px-3 py-2 border border-[#d4d4d8] text-xs focus:outline-none focus:border-[#111111]"
        />
        <button
          type="submit"
          disabled={sending || !text.trim()}
          className="flex items-center gap-1.5 px-4 py-2 bg-[#111111] text-white text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-40"
        >
          <PaperPlaneTilt size={14} weight="light" />
          <span>Send</span>
        </button>
      </form>
    </section>
  );
}
