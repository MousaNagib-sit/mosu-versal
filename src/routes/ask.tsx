import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Shell } from "@/components/shell";
import { useI18n } from "@/lib/i18n";
import { askArchive } from "@/server/ask";

export const Route = createFileRoute("/ask")({ component: AskPage });

const prompts = {
  ar: [
    "ما مجالات كتابة الدكتور موسى نجيب موسى؟",
    "ما رسالة الدكتوراه؟",
    "اذكر كتباً للأطفال وردت في الأرشيف.",
    "ما صلة مطاي بسيرته؟",
  ],
  en: [
    "What does Dr. Moussa Naguib Moussa write about?",
    "What was the doctoral thesis?",
    "Name children’s books listed in the archive.",
    "How does Matay figure in his life?",
  ],
};

function AskPage() {
  const { tx, lang } = useI18n();
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [mode, setMode] = useState<"live" | "off" | "">("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(text: string) {
    const q = text.trim();
    if (q.length < 2 || pending) return;
    setPending(true);
    setError("");
    setAnswer("");
    setMode("");
    try {
      const result = await askArchive({ data: { question: q, lang } });
      if (result.ok) {
        setAnswer(result.text);
        setMode("live");
      } else {
        setMode("off");
      }
    } catch {
      setError(tx("تعذر الإرسال. أعد المحاولة مرة واحدة.", "The request failed. Try once more."));
    } finally {
      setPending(false);
    }
  }

  return (
    <Shell>
      <p className="chip">{tx("مساعد الأرشيف", "Archive assistant")}</p>
      <h1 className="display mt-4 text-4xl font-extrabold sm:text-5xl">{tx("اسأل الأرشيف", "Ask the archive")}</h1>
      <p className="mt-3 max-w-2xl text-muted">
        {tx(
          "يجيب من السيرة والمؤلفات الموثقة في هذا الموقع فقط. لا يتقمص صوت الكاتب، ولا يخترع اقتباسات.",
          "It answers only from the life and titles documented on this site. It does not impersonate the writer or invent quotations.",
        )}
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        {prompts[lang].map((prompt) => (
          <button key={prompt} type="button" className="pill pill-quiet" onClick={() => setQuestion(prompt)}>
            {prompt}
          </button>
        ))}
      </div>
      <form
        className="card mt-6 grid gap-4 p-5"
        onSubmit={(event) => {
          event.preventDefault();
          void submit(question);
        }}
      >
        <label className="grid gap-2 text-sm font-bold" htmlFor="ask-q">
          {tx("سؤالك", "Your question")}
          <textarea
            id="ask-q"
            className="field min-h-28"
            maxLength={500}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
          />
        </label>
        <button type="submit" className="pill pill-primary w-fit" disabled={pending}>
          {pending ? tx("يراجع الأرشيف…", "Checking the archive…") : tx("اسأل", "Ask")}
        </button>
      </form>
      {error && <p className="mt-4 text-sm font-bold text-umber">{error}</p>}
      {mode === "live" && answer && (
        <article className="card mt-6 p-6">
          <p className="text-sm font-bold text-sage">{tx("إجابة المساعد", "Assistant")}</p>
          <p className="mt-3 whitespace-pre-wrap leading-relaxed">{answer}</p>
        </article>
      )}
      {mode === "off" && (
        <article className="card mt-6 p-6">
          <p className="text-sm font-bold text-umber">{tx("المساعد غير متاح الآن", "The assistant is unavailable")}</p>
          <p className="mt-3 text-muted">
            {tx(
              "لا توجد إجابة مولَّدة في هذه اللحظة. تصفح المؤلفات والسيرة، فهما مصدر الموقع.",
              "There is no generated answer right now. Browse the works and the life — they are the site’s source.",
            )}
          </p>
        </article>
      )}
    </Shell>
  );
}
