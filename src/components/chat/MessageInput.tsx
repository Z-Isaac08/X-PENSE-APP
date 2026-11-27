import { Loader2, Send } from "lucide-react";
import { useState } from "react";
import { useChatStore } from "../../stores/chatStore";
import { useUserStore } from "../../stores/userStore";

const MessageInput = () => {
  const { user } = useUserStore();
  const { sendMessage, isLoading } = useChatStore();
  const [input, setInput] = useState("");

  const handleSend = async () => {
    if (!input.trim() || !user || isLoading) return;

    const message = input.trim();
    setInput(""); // Vider l'input immédiatement

    try {
      await sendMessage(message, user.id);
    } catch (error) {
      console.error("Erreur lors de l'envoi du message:", error);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="flex gap-3 items-end"
      >
        <div className="flex-1 relative">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            className="w-full px-4 py-3 pr-12 rounded-2xl border border-input bg-card text-foreground placeholder-neutral-400 resize-none focus:outline-none focus:border-primary focus:ring-2 focus:ring-ring/25 transition-all duration-200 min-h-[52px] max-h-32 text-base sm:text-sm shadow-sm"
            placeholder="Pose une question sur tes finances..."
            rows={1}
            style={{
              height: "auto",
              minHeight: "52px",
            }}
            onInput={(e) => {
              const target = e.target as HTMLTextAreaElement;
              target.style.height = "auto";
              target.style.height = Math.min(target.scrollHeight, 128) + "px";
            }}
            disabled={isLoading}
          />

          {input.length > 0 && (
            <div className="absolute bottom-2.5 right-14 text-[10px] font-medium text-muted-foreground">
              {input.length}
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={!input.trim() || isLoading}
          className="flex-shrink-0 p-3.5 rounded-2xl bg-primary text-white hover:bg-[#2563eb] active:scale-[0.97] disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-ring/40 shadow-md shadow-[#3170dd]/20 cursor-pointer"
        >
          {isLoading ? (
            <Loader2 size={20} className="animate-spin" />
          ) : (
            <Send size={20} />
          )}
        </button>
      </form>

      <div className="flex items-center justify-between mt-2 text-xs text-muted-foreground">
        <span>
          Appuyez sur Entrée pour envoyer, Shift+Entrée pour une nouvelle ligne
        </span>
        <span className="hidden sm:inline">
          Assistant IA • Conseils financiers
        </span>
      </div>
    </div>
  );
};

export default MessageInput;
