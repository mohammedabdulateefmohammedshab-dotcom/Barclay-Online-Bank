import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Send,
  Phone,
  Mail,
  ShieldCheck,
  Lock,
  MessageSquare,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { UserProfile, ChatMessage } from '../types';
import { store, formatFriendlyAppError } from '../lib/store';

interface SupportModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile | null;
  onOpenAuth?: () => void;
  userName?: string;
  accountNumber?: string;
}

export const SupportModal: React.FC<SupportModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onOpenAuth,
  userName,
  accountNumber,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen || !currentUser) {
      setMessages([]);
      return;
    }

    const syncMessages = () => {
      const conversations = store.getConversations();
      const conv = conversations.find((c) => c.userId === currentUser.uid);
      setMessages(conv ? conv.messages : []);
    };

    syncMessages();
    store.markConversationReadByUser(currentUser.uid);

    const unsub = store.subscribe(() => {
      syncMessages();
    });
    return unsub;
  }, [isOpen, currentUser?.uid]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, messages.length]);

  if (!isOpen) return null;

  const displayName = currentUser
    ? `${currentUser.fullName} ${currentUser.surname}`
    : userName || 'Valued Client';
  const displayAccount = currentUser?.accountNumber || accountNumber;

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!currentUser || !inputText.trim() || sending) return;

    const textToSend = inputText.trim();
    setInputText('');
    setSending(true);
    try {
      await store.sendChatMessage({
        userId: currentUser.uid,
        senderRole: 'user',
        message: textToSend,
        senderName: displayName,
      });
    } catch (err: any) {
      setInputText(textToSend);
      setErrorMsg(formatFriendlyAppError(err, 'Unable to send message. Please check your connection and try again.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg bg-[#00172e] border border-[#003866] rounded-2xl shadow-2xl overflow-hidden text-white flex flex-col h-[580px]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#002b52] flex items-center justify-between bg-[#001428]">
          <div className="flex items-center gap-3">
            <BrandLogo variant="horizontal" size="sm" />
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-extrabold text-white">Aegis Live Client Support</h3>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              </div>
              <p className="text-[10px] text-slate-400">
                24/7 Client Support Desk {displayAccount ? `• Acc: ${displayAccount}` : '• Encrypted'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#002850] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Support Channels Banner */}
        <div className="px-6 py-2 bg-[#001b36] border-b border-[#002d57] grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-slate-300">
          <div className="flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span>UK Hotline: +44 20 7116 1000</span>
          </div>
          <div className="flex items-center gap-1.5 truncate">
            <Mail className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <a
              href="mailto:newzelebarclaysupport@gmail.com"
              className="hover:text-emerald-400 transition-colors truncate"
            >
              newzelebarclaysupport@gmail.com
            </a>
          </div>
        </div>

        {/* Chat History or Sign-In Gate */}
        {!currentUser ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4 bg-[#001224]">
            <div className="w-14 h-14 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <Lock className="w-7 h-7" />
            </div>
            <div className="space-y-1.5 max-w-sm">
              <h4 className="text-sm font-extrabold text-white">Authenticated Support Thread</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Sign in to your Aegis Online Bank account to message our live client support team directly with automatic email and account verification.
              </p>
            </div>
            {onOpenAuth && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:from-cyan-300 hover:to-blue-400 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg transition-all"
              >
                Sign In to Start Live Chat
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-[#001224]">
              <div className="p-2.5 rounded-xl bg-[#001b36] border border-[#003366] text-[11px] text-slate-300 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  Connected as <strong className="text-white">{displayName}</strong> ({currentUser.email} •{' '}
                  <span className="font-mono text-cyan-300">{currentUser.accountNumber}</span>)
                </span>
              </div>

              {messages.length === 0 ? (
                <div className="py-12 text-center space-y-2 text-slate-400">
                  <MessageSquare className="w-8 h-8 mx-auto text-cyan-400/50" />
                  <p className="text-xs font-semibold text-white">Start a live conversation</p>
                  <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
                    Send a message below. Your inquiry is delivered instantly to the Aegis Client Support desk in real time.
                  </p>
                </div>
              ) : (
                messages.map((m) => {
                  const isUser = m.senderRole === 'user';
                  return (
                    <div key={m.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                      <span className="text-[10px] text-slate-400 mb-1 px-1">
                        {isUser ? displayName : m.senderName || 'Aegis Support Officer'} •{' '}
                        {new Date(m.timestamp).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs ${
                          isUser
                            ? 'bg-cyan-600 text-white rounded-br-none shadow-md'
                            : 'bg-[#002244] border border-[#003866] text-slate-100 rounded-bl-none'
                        }`}
                      >
                        <p className="leading-relaxed whitespace-pre-wrap">{m.message}</p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {errorMsg && (
              <div className="px-4 py-2 bg-rose-950/90 border-t border-rose-800 text-rose-200 text-[11px]">
                {errorMsg}
              </div>
            )}

            {/* Input Bar */}
            <form
              onSubmit={handleSendMessage}
              className="p-3 border-t border-[#002b52] bg-[#00172e] flex items-center gap-2"
            >
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Type your message to Aegis live support..."
                className="flex-1 bg-[#002040] border border-[#003866] rounded-xl px-4 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                disabled={!inputText.trim() || sending}
                className="p-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold transition-colors disabled:opacity-40"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
