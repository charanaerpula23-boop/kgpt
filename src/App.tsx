import { useState, useRef, useEffect } from 'react';
import { Settings, Send, Loader2, Info, X } from 'lucide-react';
import { FREE_MODELS, Message, FileAttachment } from './types';
import { ChatMessage } from './components/ChatMessage';

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [selectedModel, setSelectedModel] = useState<string>(FREE_MODELS[0].id);
  const [attachments, setAttachments] = useState<FileAttachment[]>([]);

  // Auto-recover if the selected model is removed from the free models list
  const validModel = FREE_MODELS.some(m => m.id === selectedModel) ? selectedModel : FREE_MODELS[0].id;

  const [isTyping, setIsTyping] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping, attachments]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const newAttachments: FileAttachment[] = [];
    for (const file of files) {
      if (file.type.startsWith('image/')) {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = (e) => resolve(e.target?.result as string);
          reader.readAsDataURL(file);
        });
        newAttachments.push({ type: 'image', dataUrl, name: file.name });
      } else {
        const text = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = (e) => resolve(e.target?.result as string);
          reader.readAsText(file);
        });
        newAttachments.push({ type: 'text', text, name: file.name });
      }
    }
    setAttachments(prev => [...prev, ...newAttachments]);
    e.target.value = '';
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if ((!input.trim() && attachments.length === 0) || isTyping) return;

    const userMsgContent = input.trim();
    const userMsgAttachments = [...attachments];
    
    const userMsg: Message = { 
      id: Date.now().toString(), 
      role: 'user', 
      content: userMsgContent,
      attachments: userMsgAttachments.length > 0 ? userMsgAttachments : undefined
    };
    
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setAttachments([]);
    setIsTyping(true);
    setErrorMsg(null);

    const assistantMsgId = (Date.now() + 1).toString();
    let hasAddedMessage = false;

    const apiMessages = [
      { role: 'system', content: 'You are K-GPT, developed by Kartikeya and Charan. Powered by Gemma, a large language model trained by Google. Keep your responses short, concise, and to the point.' },
      ...messages, userMsg
    ].map(m => {
      if (m.role === 'user' && m.attachments && m.attachments.length > 0) {
        let textContent = m.content;
        const contentArr: any[] = [];
        
        const textAttachments = m.attachments.filter(a => a.type === 'text');
        if (textAttachments.length > 0) {
          const texts = textAttachments.map(a => `\n\n--- Attachment: ${a.name} ---\n${a.text}\n--- End Attachment ---\n`);
          textContent += texts.join('');
        }

        if (textContent.trim()) {
          contentArr.push({ type: 'text', text: textContent });
        }

        const imageAttachments = m.attachments.filter(a => a.type === 'image');
        for (const img of imageAttachments) {
          if (img.dataUrl) {
            contentArr.push({
              type: 'image_url',
              image_url: { url: img.dataUrl }
            });
          }
        }

        // If it's only images and no text, OpenRouter/OpenAI still expects some text in many cases, but contentArr handles it
        // Check if contentArr only has images, we might want to add empty text just in case
        if (contentArr.length > 0 && !contentArr.some(c => c.type === 'text')) {
           contentArr.unshift({ type: 'text', text: '' });
        }

        return { role: m.role, content: contentArr };
      }
      return { role: m.role, content: m.content || '' };
    });

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: validModel,
          messages: apiMessages
        })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Request failed');
      }

      if (!response.body) throw new Error('No stream body');

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let currentContent = '';
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || ''; // keep the incomplete line in buffer

        for (const line of lines) {
          if (line.startsWith('data: ') && line.trim() !== 'data: [DONE]') {
            try {
              const data = JSON.parse(line.slice(6));
              const deltaContent = data.choices?.[0]?.delta?.content;
              if (deltaContent) {
                currentContent += deltaContent;
                if (!hasAddedMessage) {
                  setMessages(prev => [...prev, { id: assistantMsgId, role: 'assistant', content: currentContent }]);
                  hasAddedMessage = true;
                } else {
                  setMessages(prev => 
                    prev.map(msg => 
                      msg.id === assistantMsgId ? { ...msg, content: currentContent } : msg
                    )
                  );
                }
              }
            } catch (e) {
              // ignore parse errors for partial JSON chunks
            }
          }
        }
      }
      if (!hasAddedMessage) {
        setMessages(prev => [...prev, { id: assistantMsgId, role: 'assistant', content: currentContent }]);
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'An error occurred during communication.');
    } finally {
      setIsTyping(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="flex flex-col h-[100dvh] bg-[#080808] text-[#E0E0E0] font-sans overflow-hidden">
      {/* Header */}
      <header className="flex items-center justify-between px-4 md:px-8 border-b border-[#222] shrink-0 z-10 w-full relative h-[70px] md:h-[80px] bg-[#080808]">
        <div className="flex items-center">
          <h1 className="font-[800] tracking-[2px] text-[18px] md:text-[24px]" style={{ fontFamily: "'Audiowide', cursive" }}>
            K-GPT
          </h1>
        </div>
        <div className="flex items-center gap-[8px] md:gap-[20px]">
          <select 
            value={validModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            className="bg-[#111] border border-[#333] text-[#00FF41] px-[12px] md:px-[16px] py-[10px] md:py-[10px] rounded-[4px] font-mono text-[14px] md:text-[14px] w-[180px] sm:w-[240px] outline-none appearance-none cursor-pointer"
            style={{ backgroundImage: 'url("data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%2300FF41%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.8z%22%2F%3E%3C%2Fsvg%3E")', backgroundRepeat: 'no-repeat', backgroundPosition: 'right 1rem top 50%', backgroundSize: '.85rem auto' }}
          >
            {FREE_MODELS.map(m => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
      </header>

      {/* Main chat area */}
      <main className="flex-1 overflow-y-auto w-full mx-auto bg-[radial-gradient(circle_at_top_right,_#0F120F,_#080808)] custom-scrollbar pb-6">
        {messages.length === 0 ? (
          <div className="min-h-full flex flex-col items-center justify-center text-center p-8">
            
          </div>
        ) : (
          <div className="w-full min-h-full p-[20px_16px] md:p-[40px] flex flex-col gap-[20px] md:gap-[24px] max-w-4xl mx-auto">
            {messages.map((msg, idx) => (
              <ChatMessage key={msg.id} message={msg} />
            ))}
            {isTyping && messages[messages.length - 1].role === 'user' && (
              <div className="p-[20px_24px] max-w-[85%] sm:max-w-[80%] bg-[#111] border-l-[3px] border-[#00FF41] self-start rounded-[2px] flex flex-col gap-[8px] text-[#00FF41]/70 font-mono text-[14px]">
                <div className="flex items-center gap-3">
                  <span className="text-[#00FF41] font-bold">Thinking</span>
                  <div className="flex items-center gap-1 mt-1">
                    <div className="w-1.5 h-1.5 bg-[#00FF41] rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                    <div className="w-1.5 h-1.5 bg-[#00FF41] rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                    <div className="w-1.5 h-1.5 bg-[#00FF41] rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                  </div>
                </div>
                {validModel.includes('nemotron') && (
                  <span className="text-[12px] text-[#00FF41]/50 italic">Note: NVIDIA models may take time to respond.</span>
                )}
              </div>
            )}
            {errorMsg && (
              <div className="p-[20px_24px] max-w-[85%] sm:max-w-[80%] bg-[#1a0f0f] border-l-[3px] border-[#ff4141] self-start rounded-[2px] flex items-center gap-4 text-[#ff4141] font-mono text-[14px]">
                {errorMsg}
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </main>

      {/* Input area */}
      <footer className="shrink-0 border-t border-[#222] bg-[#080808] p-[16px] md:p-[24px_40px] flex items-center">
        <div className="w-full relative max-w-4xl mx-auto flex flex-col gap-2">
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 px-2">
              {attachments.map((att, idx) => (
                <div key={idx} className="bg-[#111] border border-[#333] rounded-[8px] pl-[12px] pr-[8px] py-[6px] flex items-center gap-2 max-w-[200px] relative group">
                  {att.type === 'image' && att.dataUrl ? (
                    <img src={att.dataUrl} alt={att.name} className="w-8 h-8 object-cover rounded-[4px]" />
                  ) : (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#666" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                  )}
                  <span className="text-[12px] font-mono text-[#E0E0E0] truncate">{att.name}</span>
                  <button 
                    onClick={() => removeAttachment(idx)}
                    className="ml-auto bg-[#333] hover:bg-[#ff4141] text-white rounded-full p-1 transition-colors"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="flex items-center gap-[16px] bg-[#111] p-[8px_16px] md:p-[12px_20px] rounded-[12px] border border-[#333]">
            <label className="text-[#666] cursor-pointer hover:text-[#00FF41] transition-colors shrink-0">
              <input type="file" multiple className="hidden" onChange={handleFileSelect} />
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path></svg>
            </label>
            <form 
              onSubmit={handleSubmit}
              className="flex-1 flex items-center h-full w-full"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type your message..."
                className="flex-1 w-full bg-transparent border-none text-[#E0E0E0] text-[16px] md:text-[18px] outline-none font-sans"
              />
              <button
                type="submit"
                disabled={(!input.trim() && attachments.length === 0) || isTyping}
                className="ml-[12px] md:ml-[20px] flex items-center gap-[6px] md:gap-[8px] bg-[#00FF41] text-black border-none px-[16px] md:px-[24px] py-[10px] md:py-[12px] rounded-[8px] font-bold cursor-pointer text-[14px] md:text-[16px] disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[#00cc33] transition-colors shrink-0"
              >
                <span className="hidden sm:inline">SEND</span>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="w-[16px] h-[16px] md:w-[18px] md:h-[18px] sm:ml-2"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
              </button>
            </form>
          </div>
        </div>
      </footer>
    </div>
  );
}
