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

    let facts = factSheet();
    try {
      const { getSql } = await import("@/lib/db");
      const sql = await getSql();
      const rows = await sql<{ payload: unknown }>`select payload from site_publish where id = 1`;
      let raw = rows[0]?.payload;
      if (typeof raw === "string") raw = JSON.parse(raw);
      if (raw && typeof raw === "object" && "archiveFacts" in raw) {
        const custom = (raw as { archiveFacts?: unknown }).archiveFacts;
        if (typeof custom === "string" && custom.trim()) {
          facts = custom.trim();
        }
      }
    } catch {
      /* fallback to built-in factSheet */
    }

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
            content: `أنت أمين أرشيف موقع الدكتور موسى نجيب موسى. لا تتقمص صوت الكاتب ولا تخترع وقائع أو اقتباسات. ${langLine}\n\n${facts}`,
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
