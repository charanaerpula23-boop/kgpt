import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { User, Bot, Check, Copy } from 'lucide-react';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Message } from '../types';

interface ChatMessageProps {
  message: Message;
}

function CodeCopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      onClick={handleCopy}
      className="flex items-center gap-[6px] hover:text-white transition-colors"
      title="Copy code"
    >
      {copied ? <Check size={14} className="text-[#00FF41]" /> : <Copy size={14} />}
      <span>{copied ? 'COPIED' : 'COPY'}</span>
    </button>
  );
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
            : 'bg-[#111] border-l-[3px] border-[#00FF41] w-full'
        }`}
      >
        <div className="w-full min-w-0 prose prose-invert max-w-none text-[#E0E0E0] prose-p:leading-relaxed prose-a:text-[#00FF41] prose-code:text-[#00FF41] prose-code:bg-[#080808] prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-code:before:content-none prose-code:after:content-none flex-col prose-pre:p-0 prose-pre:bg-transparent">
          <ReactMarkdown 
            remarkPlugins={[remarkGfm]}
            components={{
              code({ node, className, children, ...props }: any) {
                const match = /language-(\w+)/.exec(className || '');
                const textContent = String(children).replace(/\n$/, '');
                
                if (match) {
                  return (
                    <div className="relative group rounded bg-black my-4 border border-[#333] overflow-hidden font-mono">
                      <div className="flex items-center justify-between px-4 py-2 bg-[#1A1A1A] border-b border-[#333] text-[11px] text-[#00FF41] font-bold">
                        <span className="uppercase tracking-[1px]">{match[1]}</span>
                        <CodeCopyButton text={textContent} />
                      </div>
                      <div className="max-h-[500px] overflow-y-auto custom-scrollbar">
                        <SyntaxHighlighter
                          style={vscDarkPlus as any}
                          language={match[1]}
                          PreTag="div"
                          customStyle={{ margin: 0, padding: '16px', background: 'transparent' }}
                          {...props}
                        >
                          {textContent}
                        </SyntaxHighlighter>
                      </div>
                    </div>
                  );
                } else if (textContent.includes('\n')) {
                  // Block code without explicit language
                  return (
                    <div className="relative group rounded bg-black my-4 border border-[#333] overflow-hidden font-mono">
                      <div className="flex items-center justify-between px-4 py-2 bg-[#1A1A1A] border-b border-[#333] text-[11px] text-[#00FF41] font-bold">
                        <span className="uppercase tracking-[1px]">TEXT</span>
                        <CodeCopyButton text={textContent} />
                      </div>
                      <div className="max-h-[500px] overflow-y-auto custom-scrollbar p-4 text-[13px]">
                        <code className={className} {...props}>{children}</code>
                      </div>
                    </div>
                  );
                }
                
                // Inline code
                return (
                  <code className={className} {...props}>
                    {children}
                  </code>
                );
              }
            }}
          >
            {message.content}
          </ReactMarkdown>
        </div>
      </div>
    </div>
  );
}
