import { createServerFn } from "@tanstack/react-start";
import { factSheet } from "@/data/archive";

const MAX = 500;

export const askArchive = createServerFn({ method: "POST" })
  .validator((input: { question: string; lang: "ar" | "en" }) => {
    const question = (input?.question ?? "").trim().slice(0, MAX);
    const lang = input?.lang === "en" ? "en" : "ar";
    if (question.length < 2) throw new Error("empty");
    return { question, lang };
  })
  .handler(async ({ data }) => {
    const { env } = await import("@/lib/env.server");
    const apiKey = env("XAI_API_KEY");
    if (!apiKey) return { ok: false as const, error: "unavailable" as const };

    const langLine =
      data.lang === "en"
        ? "Answer in clear English, in under 180 words."
        : "أجب بالعربية الفصحى الميسرة، في أقل من 180 كلمة.";

    const res = await fetch("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "grok-4.5",
        max_tokens: 380,
        temperature: 0.3,
        messages: [
          {
            role: "system",
            content: `أنت أمين أرشيف موقع الدكتور موسى نجيب موسى. لا تتقمص صوت الكاتب ولا تخترع وقائع أو اقتباسات. ${langLine}\n\n${factSheet()}`,
          },
          { role: "user", content: data.question },
        ],
      }),
    });

    if (!res.ok) return { ok: false as const, error: "unavailable" as const };
    const body = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = body.choices?.[0]?.message?.content?.trim() ?? "";
    if (!text) return { ok: false as const, error: "unavailable" as const };
    return { ok: true as const, text };
  });
