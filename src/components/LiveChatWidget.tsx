import React, { useState, useEffect, useRef } from 'react';
import {
  MessageSquare,
  X,
  Send,
  Headphones,
  Mail
} from 'lucide-react';
import { store, formatFriendlyAppError } from '../lib/store';
import { UserProfile, SupportConversation } from '../types';
import { useI18n } from '../lib/i18nContext';
import { SupportPushToggle } from './SupportPushToggle';

interface LiveChatWidgetProps {
  currentUser: UserProfile | null;
  onOpenAuth?: () => void;
}

export const LiveChatWidget: React.FC<LiveChatWidgetProps> = ({
  currentUser,
  onOpenAuth
}) => {
  const { t, currentLang } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState('');
  const [conversations, setConversations] = useState<SupportConversation[]>(store.getConversations());
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const supportEmail = 'barclaysbanking47@gmail.com';

  useEffect(() => {
    const unsub = store.subscribe(() => {
      setConversations(store.getConversations());
    });
    return unsub;
  }, []);

  const currentUserId = currentUser?.uid || 'guest_client';
  const currentConv = conversations.find((c) => c.userId === currentUserId);
  const messages = currentConv?.messages || [];
  const unreadCount = currentConv?.unreadByUserCount || 0;

  useEffect(() => {
    if (isOpen && currentUser) {
      store.markConversationReadByUser(currentUser.uid);
    }
  }, [isOpen, currentUser, messages.length]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setChatError('');
    if (!inputText.trim() || sending) return;

    if (!currentUser) {
      onOpenAuth?.();
      return;
    }

    const msgText = inputText.trim();
    setInputText('');
    setSending(true);
    try {
      await store.sendChatMessage({
        userId: currentUser.uid,
        senderRole: 'user',
        message: msgText,
        senderName: `${currentUser.fullName} ${currentUser.surname}`
      });
    } catch (err: unknown) {
      setInputText(msgText);
      setChatError(formatFriendlyAppError(err, 'Unable to send message. Please check your connection.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-4 end-4 sm:bottom-5 sm:end-5 z-40 font-sans">
      {/* Corporate Navy Floating Chat Launcher */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label={t('barclayClientSupport')}
          className="relative w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-[#0A2540] hover:bg-[#13385D] text-white shadow-lg border border-[#1E4976] flex items-center justify-center transition-colors cursor-pointer"
        >
          <MessageSquare className="w-5 h-5 text-white" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -end-1 w-5 h-5 rounded-full bg-[#0052CC] text-white font-bold text-[10px] flex items-center justify-center border-2 border-white">
              {unreadCount}
            </span>
          )}
        </button>
      )}

      {/* Expanded Institutional Light Chat Window */}
      {isOpen && (
        <div className="w-[calc(100vw-2rem)] sm:w-96 h-[460px] max-h-[calc(100vh-5rem)] bg-white border border-[#CBD5E1] rounded-xl shadow-2xl flex flex-col overflow-hidden text-[#1E293B]">
          {/* Header */}
          <div className="p-4 bg-[#0A2540] text-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#0052CC] flex items-center justify-center text-white">
                <Headphones className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-white">{t('barclayClientSupport')}</h4>
                <p className="text-[11px] text-slate-300">{t('operationsDesk247')}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label={t('close')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Direct Support Email Banner */}
          <div className="px-4 py-2 bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] flex items-center justify-between text-[#475569] shrink-0">
            <span className="flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-[#0052CC] shrink-0" />
              <span>{t('supportEmailColon')}</span>
            </span>
            <a
              href={`mailto:${supportEmail}`}
              dir="ltr"
              className="text-[#0052CC] font-mono font-semibold hover:underline truncate ms-2"
            >
              {supportEmail}
            </a>
          </div>

          {currentUser && (
            <SupportPushToggle variant="compact" isAuthenticated={Boolean(currentUser)} />
          )}

          {/* Messages Thread */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3 text-xs bg-[#F4F6F9]">
            {messages.length === 0 ? (
              <div className="text-center py-10 space-y-3">
                <div className="w-11 h-11 mx-auto rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center text-[#0A2540]">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-bold text-[#0A2540] text-xs">{t('howCanWeAssist')}</p>
                  <p className="text-[11px] text-[#64748B] mt-1 max-w-[240px] mx-auto leading-relaxed">
                    {t('connectWithSpecialist')}
                  </p>
                </div>
              </div>
            ) : (
              messages.map((m) => {
                const isMe = m.senderRole === 'user';
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                  >
                    <div className="flex items-center gap-1.5 text-[10px] text-[#64748B] mb-0.5 px-1">
                      <span>{m.senderName}</span>
                      <span>&middot;</span>
                      <span dir="ltr">
                        {new Date(m.timestamp).toLocaleString(currentLang, {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                    </div>
                    <div
                      className={`max-w-[82%] px-3.5 py-2.5 rounded-xl text-xs leading-relaxed text-start ${
                        isMe
                          ? 'bg-[#0A2540] text-white rounded-ee-none'
                          : 'bg-white border border-[#E2E8F0] text-[#1E293B] rounded-es-none shadow-2xs'
                      }`}
                    >
                      {m.message}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {chatError && (
            <div className="px-4 py-2 bg-rose-50 border-t border-rose-200 text-rose-700 text-[11px] shrink-0">
              {chatError}
            </div>
          )}

          {/* Input Box */}
          <div className="p-3 bg-white border-t border-[#E2E8F0] shrink-0">
            {currentUser ? (
              <form onSubmit={handleSend} className="flex items-center gap-2">
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={t('typeYourMessage')}
                  className="flex-1 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3.5 py-2 text-xs text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0052CC] focus:bg-white"
                />
                <button
                  type="submit"
                  disabled={!inputText.trim() || sending}
                  className="w-9 h-9 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white flex items-center justify-center transition-colors disabled:opacity-40 cursor-pointer shrink-0"
                  aria-label={t('typeYourMessage')}
                >
                  <Send className="w-4 h-4 rtl:rotate-180" />
                </button>
              </form>
            ) : (
              <div className="text-center py-1">
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="text-xs font-semibold text-[#0052CC] hover:underline cursor-pointer"
                >
                  {t('signInToMessageSupport')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
