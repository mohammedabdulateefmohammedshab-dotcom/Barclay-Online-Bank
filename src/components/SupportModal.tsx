import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Send,
  Phone,
  Mail,
  ShieldCheck,
  Lock,
  MessageSquare,
  ArrowLeft
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { UserProfile, ChatMessage } from '../types';
import { store, formatFriendlyAppError } from '../lib/store';
import { useI18n } from '../lib/i18nContext';
import { SupportPushToggle } from './SupportPushToggle';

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
  accountNumber
}) => {
  const { t, currentLang } = useI18n();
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
    : userName || t('valuedClient');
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
        senderName: displayName
      });
    } catch (err: unknown) {
      setInputText(textToSend);
      setErrorMsg(formatFriendlyAppError(err, 'Unable to send message. Please check your connection and try again.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm font-sans">
      <div className="relative w-full max-w-lg bg-white border border-[#E2E8F0] rounded-xl shadow-2xl overflow-hidden text-[#1E293B] flex flex-col h-[580px]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#0A2540] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer flex items-center gap-1 text-xs font-medium"
              aria-label="Back"
              title="Back"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            </button>
            <BrandLogo variant="horizontal" size="sm" theme="dark" showTagline={false} />
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-white">{t('clientSupportDesk')}</h3>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-semibold">
                  {t('available')}
                </span>
              </div>
              <p className="text-[11px] text-slate-300">
                {t('supportPriorityHours')}{' '}
                {displayAccount ? (
                  <>
                    &middot; <span dir="ltr">{displayAccount}</span>
                  </>
                ) : (
                  <>· {t('encryptedSession')}</>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label={t('close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Support Channels Banner */}
        <div className="px-6 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-[#475569]">
          <div className="flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-[#0052CC] shrink-0" />
            <span>
              {t('ukHotlineLabel')}{' '}
              <span dir="ltr" className="font-mono">+44 20 7116 1000</span>
            </span>
          </div>
          <div className="flex items-center gap-1.5 truncate">
            <Mail className="w-3.5 h-3.5 text-[#047857] shrink-0" />
            <a
              href="mailto:barclaysbanking47@gmail.com"
              dir="ltr"
              className="hover:text-[#0052CC] font-medium transition-colors truncate"
            >
              barclaysbanking47@gmail.com
            </a>
          </div>
        </div>

        {/* Chat History or Sign-In Gate */}
        {!currentUser ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4 bg-white">
            <div className="w-14 h-14 rounded-xl bg-[#E6F0FA] border border-[#BFDBFE] flex items-center justify-center text-[#0052CC]">
              <Lock className="w-6 h-6" />
            </div>
            <div className="space-y-1.5 max-w-sm">
              <h4 className="text-sm font-bold text-[#0A2540]">{t('authenticatedSupportThread')}</h4>
              <p className="text-xs text-[#64748B] leading-relaxed">
                {t('authenticatedSupportDesc')}
              </p>
            </div>
            {onOpenAuth && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-5 py-2.5 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-xs shadow transition-colors cursor-pointer"
              >
                {t('signInLiveChat')}
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-[#F8FAFC]">
              <div className="p-2.5 rounded-lg bg-white border border-[#E2E8F0] text-[11px] text-[#475569] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#047857] shrink-0" />
                <span>
                  {t('authenticatedAsPrefix')} <strong className="text-[#0A2540]">{displayName}</strong> (
                  <span dir="ltr">{currentUser.email}</span> &middot;{' '}
                  <span dir="ltr" className="font-mono text-[#0052CC]">{currentUser.accountNumber}</span>)
                </span>
              </div>

              <SupportPushToggle variant="card" isAuthenticated={Boolean(currentUser)} />

              {messages.length === 0 ? (
                <div className="py-12 text-center space-y-2 text-[#64748B]">
                  <MessageSquare className="w-8 h-8 mx-auto text-[#CBD5E1]" />
                  <p className="text-xs font-semibold text-[#0A2540]">{t('startConversation')}</p>
                  <p className="text-[11px] text-[#64748B] max-w-xs mx-auto">
                    {t('startConversationDesc')}
                  </p>
                </div>
              ) : (
                messages.map((m) => {
                  const isUser = m.senderRole === 'user';
                  return (
                    <div key={m.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                      <span className="text-[10px] text-[#64748B] mb-1 px-1">
                        {isUser ? displayName : m.senderName || t('barclaySupportOfficer')} &middot;{' '}
                        <span dir="ltr">
                          {new Date(m.timestamp).toLocaleString(currentLang, {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>
                      </span>
                      <div
                        className={`max-w-[85%] rounded-xl px-4 py-2.5 text-xs text-start ${
                          isUser
                            ? 'bg-[#0A2540] text-white rounded-ee-none shadow-sm'
                            : 'bg-white border border-[#E2E8F0] text-[#1E293B] rounded-es-none shadow-sm'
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
              <div className="px-4 py-2 bg-rose-50 border-t border-rose-200 text-rose-700 text-[11px]">
                {errorMsg}
              </div>
            )}

            {/* Input Bar */}
            <form
              onSubmit={handleSendMessage}
              className="p-3 border-t border-[#E2E8F0] bg-white flex items-center gap-2 shrink-0"
            >
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={t('typeMessageBarclayPlaceholder')}
                className="flex-1 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3.5 py-2 text-xs text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0052CC]"
              />
              <button
                type="submit"
                disabled={!inputText.trim() || sending}
                className="p-2.5 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold transition-colors disabled:opacity-40 cursor-pointer"
                aria-label={t('typeYourMessage')}
              >
                <Send className="w-4 h-4 rtl:rotate-180" />
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
