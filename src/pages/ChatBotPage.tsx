import { Bot, Check, Sparkles, X } from "lucide-react";
import { useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import MessageInput from "../components/chat/MessageInput";
import { useChatStore } from "../stores/chatStore";
import { useUserStore } from "../stores/userStore";
import { useCurrencyStore } from "../stores/currencyStore";
import SEO from "../components/SEO";

const ChatBotPage = () => {
  const { user } = useUserStore();
  const { currency } = useCurrencyStore();
  const {
    messages,
    getAllChats,
    isLoading,
    sendMessage,
    confirmAction,
    cancelAction,
  } = useChatStore();
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Fonction pour envoyer une suggestion
  const handleSuggestion = (message: string) => {
    if (user) {
      sendMessage(message, user.id);
    }
  };

  // Charger les messages à la première utilisation
  useEffect(() => {
    if (user) getAllChats(user.id);
  }, [user, getAllChats]);

  // Scroll automatique vers le bas quand messages changent
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div className="flex flex-col h-[calc(100vh-4.5rem)] bg-neutral-50/50 dark:bg-neutral-950 transition-colors duration-500 relative overflow-hidden">
      <SEO
        title="Assistant IA - Xpense"
        description="Posez vos questions sur vos finances personnelles à votre assistant IA."
      />

      {/* Ambient background glow */}
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-[#3170dd]/10 dark:bg-[#3170dd]/15 rounded-full blur-3xl pointer-events-none -z-10" />

      <header className="flex-shrink-0 px-6 py-5 md:px-8 border-b border-neutral-200/80 dark:border-white/10 bg-white/70 dark:bg-neutral-900/70 backdrop-blur-xl flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#3170dd] to-[#1e5bbf] flex items-center justify-center text-white shadow-lg shadow-[#3170dd]/20">
            <Bot size={20} />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-extrabold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
              Assistant Financier
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#3170dd]/10 text-[#3170dd] border border-[#3170dd]/20">
                <Sparkles size={10} /> IA
              </span>
            </h1>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Analyses, conseils budgétaires et suivi intelligent
            </p>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-hidden relative">
        <div className="h-full overflow-y-auto px-6 py-6 md:px-8 max-w-4xl mx-auto">
          {messages.length === 0 ? (
            <div className="flex items-center justify-center h-full min-h-[400px]">
              <div className="text-center max-w-md">
                <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-tr from-[#3170dd] to-blue-400 rounded-3xl flex items-center justify-center shadow-xl shadow-[#3170dd]/25">
                  <Bot size={32} className="text-white" />
                </div>
                <h3 className="text-xl font-bold text-neutral-800 dark:text-neutral-100 mb-2">
                  Comment puis-je vous aider aujourd'hui ?
                </h3>
                <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-6 leading-relaxed">
                  Posez vos questions sur vos dépenses récentes, obtenez des conseils pour économiser ou analysez la répartition de vos charges.
                </p>
                <div className="flex flex-wrap gap-2 justify-center">
                  {[
                    "Combien j'ai dépensé ce mois ?",
                    "Analyse mes finances",
                    currency === "EUR" ? "Comment économiser 200 € ?" : "Comment économiser 200 FCFA ?",
                  ].map((sug, i) => (
                    <button
                      key={i}
                      onClick={() => handleSuggestion(sug)}
                      disabled={isLoading}
                      className="px-4 py-2.5 bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-white/10 rounded-2xl text-xs font-semibold hover:border-[#3170dd] hover:text-[#3170dd] dark:hover:border-[#3170dd] transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed text-neutral-700 dark:text-neutral-300"
                    >
                      {sug}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4 pb-4">
              {messages.map((msg, index) => (
                <div
                  key={index}
                  className={`flex ${
                    msg.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[80%] md:max-w-[70%] px-5 py-3.5 rounded-3xl text-sm leading-relaxed shadow-sm ${
                      msg.role === "user"
                        ? "bg-[#3170dd] text-white rounded-br-sm shadow-[#3170dd]/20"
                        : "bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-white/10 text-neutral-800 dark:text-neutral-200 rounded-bl-sm"
                    }`}
                  >
                    <div className="prose prose-sm dark:prose-invert max-w-none">
                      <ReactMarkdown>
                        {msg.formatted?.text || msg.content}
                      </ReactMarkdown>
                    </div>

                    {/* Boutons d'action si présents */}
                    {msg.actions && msg.actions.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-neutral-200/60 dark:border-white/10 space-y-2">
                        {msg.actions.map((action) => (
                          <div
                            key={action.id}
                            className="flex items-center gap-2"
                          >
                            <button
                              onClick={() =>
                                user && confirmAction(action.id, user.id)
                              }
                              disabled={isLoading}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold transition disabled:opacity-50 cursor-pointer shadow-sm"
                            >
                              <Check size={14} />
                              Confirmer
                            </button>
                            <button
                              onClick={() => cancelAction(action.id)}
                              disabled={isLoading}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold transition disabled:opacity-50 cursor-pointer shadow-sm"
                            >
                              <X size={14} />
                              Annuler
                            </button>
                            <span className="text-xs text-neutral-600 dark:text-neutral-400">
                              {action.confirmationMessage}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div
                      className={`text-[10px] font-medium mt-2 opacity-70 ${
                        msg.role === "user"
                          ? "text-blue-100 text-right"
                          : "text-neutral-400"
                      }`}
                    >
                      {new Date(msg.date).toLocaleTimeString("fr-FR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>
      </div>

      <div className="flex-shrink-0 border-t border-neutral-200/80 dark:border-white/10 bg-white/70 dark:bg-neutral-900/70 backdrop-blur-xl">
        <div className="px-6 py-4 md:px-8 max-w-4xl mx-auto">
          <MessageInput />
        </div>
      </div>
    </div>
  );
};

export default ChatBotPage;
