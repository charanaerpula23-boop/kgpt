import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { User, Bot } from 'lucide-react';
import { Message } from '../types';

interface ChatMessageProps {
  message: Message;
}

export function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === 'user';

  return (
    <div
      className={`flex gap-3 md:gap-4 w-full justify-start ${
        isUser ? 'flex-row-reverse' : 'flex-row'
      }`}
    >
      <div className="flex-shrink-0 mt-1">
        {isUser ? (
          <div className="w-6 h-6 md:w-8 md:h-8 rounded-[4px] bg-[#1A1A1A] border border-[#333] flex items-center justify-center text-[#666]">
            <User size={14} className="md:w-4 md:h-4" />
          </div>
        ) : (
          <div className="w-6 h-6 md:w-8 md:h-8 rounded-[4px] bg-[#111] border border-[#00FF41] flex items-center justify-center text-[#00FF41] shadow-[0_0_10px_rgba(0,255,65,0.2)]">
            <Bot size={14} className="md:w-4 md:h-4" />
          </div>
        )}
      </div>
      
      <div
        className={`max-w-[85%] md:max-w-[80%] p-[12px_16px] md:p-[16px_20px] rounded-[2px] leading-[1.5] text-[13px] md:text-[14px] ${
          isUser
            ? 'bg-[#1A1A1A] border-r-[3px] border-[#333]'
            : 'bg-[#111] border-l-[3px] border-[#00FF41]'
        }`}
      >
        <div className="w-full min-w-0 prose prose-invert max-w-none text-[#E0E0E0] prose-pre:bg-[#080808] prose-pre:border prose-pre:border-[#222] prose-p:leading-relaxed prose-a:text-[#00FF41] prose-code:text-[#00FF41] prose-code:bg-[#080808] prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-code:before:content-none prose-code:after:content-none flex-col">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {message.content}
          </ReactMarkdown>
        </div>
      </div>
    </div>
  );
}
