import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSql } from "@/lib/db";

export type ConsultationBooking = {
  id: string;
  name: string;
  email: string;
  phone: string;
  whatsapp: string;
  preferred_app: string;
  service_slug: string;
  service_title: string;
  first_fee: number | null;
  currency: string | null;
  preferred_date: string;
  preferred_time: string;
  notes: string;
  recipient_email: string;
  status: string;
  created_at: string;
};

const submitSchema = z.object({
  name: z.string().trim().min(2).max(140),
  email: z.string().trim().email().max(180),
  phone: z.string().trim().min(6).max(40),
  whatsapp: z.string().trim().min(6).max(40),
  preferredApp: z.enum(["WhatsApp", "Imo", "Botim", "Phone"]),
  serviceSlug: z.string().trim().min(1).max(100),
  serviceTitle: z.string().trim().min(1).max(200),
  firstFee: z.number().int().nonnegative().nullable().optional(),
  currency: z.string().trim().max(16).nullable().optional(),
  preferredDate: z.string().trim().min(4).max(40),
  preferredTime: z.string().trim().min(2).max(80),
  notes: z.string().trim().max(2500).default(""),
  fallbackRecipientEmail: z.string().trim().email().optional().or(z.literal("")),
});

async function resolveConfiguredRecipientEmail(fallback?: string): Promise<string> {
  try {
    const sql = await getSql();
    const rows = await sql<{ payload: unknown }>`select payload from site_publish where id = 1`;
    let raw = rows[0]?.payload;
    if (typeof raw === "string") raw = JSON.parse(raw);
    if (raw && typeof raw === "object" && "consultationEmail" in raw) {
      const email = (raw as { consultationEmail?: unknown }).consultationEmail;
      if (typeof email === "string" && email.trim()) return email.trim();
    }
  } catch {
    /* ignore lookup errors */
  }
  return fallback?.trim() || "";
}

async function trySendResendEmail(params: {
  to: string;
  booking: {
    id: string;
    name: string;
    email: string;
    phone: string;
    whatsapp: string;
    preferredApp: string;
    serviceTitle: string;
    firstFee: number | null;
    currency: string | null;
    preferredDate: string;
    preferredTime: string;
    notes: string;
  };
}): Promise<boolean> {
  const { env } = await import("@/lib/env.server");
  const apiKey = env("RESEND_API_KEY");
  const from = env("RESEND_FROM_EMAIL") || "Consultations <onboarding@resend.dev>";
  if (!apiKey || !params.to) return false;

  const b = params.booking;
  const feeLine = b.firstFee != null ? `${b.firstFee} ${b.currency ?? "EGP"}` : "غير محدد";
  const textBody = [
    `طلب حجز استشارة جديد (${b.id})`,
    `الاسم: ${b.name}`,
    `نوع الاستشارة: ${b.serviceTitle}`,
    `قيمة الاستشارة الأولى: ${feeLine}`,
    `الموعد المفضل للتواصل: ${b.preferredDate} — ${b.preferredTime}`,
    `البريد الإلكتروني: ${b.email}`,
    `رقم الهاتف: ${b.phone}`,
    `رقم واتساب: ${b.whatsapp}`,
    `تطبيق المراسلة المفضل: ${b.preferredApp}`,
    `الملاحظات:\n${b.notes || "—"}`,
  ].join("\n");

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        reply_to: b.email,
        subject: `حجز استشارة: ${b.serviceTitle} — ${b.name}`,
        text: textBody,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export const submitConsultation = createServerFn({ method: "POST" })
  .validator((input: unknown) => submitSchema.parse(input))
  .handler(async ({ data }) => {
    const { randomUUID } = await import("node:crypto");
    const sql = await getSql();
    const recipientEmail = await resolveConfiguredRecipientEmail(data.fallbackRecipientEmail);
    const id = `c-${randomUUID().slice(0, 8)}`;
    const firstFee = data.firstFee ?? null;
    const currency = data.currency ?? "EGP";

    await sql`
      insert into consultations (
        id, name, email, phone, whatsapp, preferred_app,
        service_slug, service_title, first_fee, currency,
        preferred_date, preferred_time, notes, recipient_email
      )
      values (
        ${id}, ${data.name}, ${data.email}, ${data.phone}, ${data.whatsapp}, ${data.preferredApp},
        ${data.serviceSlug}, ${data.serviceTitle}, ${firstFee}, ${currency},
        ${data.preferredDate}, ${data.preferredTime}, ${data.notes}, ${recipientEmail}
      )
    `;

    const emailSent = await trySendResendEmail({
      to: recipientEmail,
      booking: {
        id,
        name: data.name,
        email: data.email,
        phone: data.phone,
        whatsapp: data.whatsapp,
        preferredApp: data.preferredApp,
        serviceTitle: data.serviceTitle,
        firstFee,
        currency,
        preferredDate: data.preferredDate,
        preferredTime: data.preferredTime,
        notes: data.notes,
      },
    });

    return {
      ok: true as const,
      id,
      recipientEmail,
      emailSent,
    };
  });

export const listConsultations = createServerFn({ method: "POST" })
  .validator((input: { token: string }) => {
    if (!input?.token || typeof input.token !== "string") throw new Error("غير مصرح");
    return input;
  })
  .handler(async ({ data }) => {
    const { verifyAdminToken } = await import("./admin-auth.server");
    const admin = verifyAdminToken(data.token);
    if (!admin) return { ok: false as const, rows: [] as ConsultationBooking[] };
    const sql = await getSql();
    const rows = await sql<ConsultationBooking>`
      select id, name, email, phone, whatsapp, preferred_app,
             service_slug, service_title, first_fee, currency,
             preferred_date, preferred_time, notes, recipient_email,
             status, created_at::text as created_at
      from consultations
      order by created_at desc
      limit 100
    `;
    return { ok: true as const, rows };
  });

export const updateConsultationStatus = createServerFn({ method: "POST" })
  .validator((input: { token: string; id: string; status: "new" | "reviewed" }) => {
    if (!input?.token || !input?.id) throw new Error("بيانات غير مكتملة");
    return input;
  })
  .handler(async ({ data }) => {
    const { verifyAdminToken } = await import("./admin-auth.server");
    const admin = verifyAdminToken(data.token);
    if (!admin) return { ok: false as const };
    const sql = await getSql();
    await sql`update consultations set status = ${data.status} where id = ${data.id}`;
    return { ok: true as const };
  });

export const deleteConsultation = createServerFn({ method: "POST" })
  .validator((input: { token: string; id: string }) => {
    if (!input?.token || !input?.id) throw new Error("بيانات غير مكتملة");
    return input;
  })
  .handler(async ({ data }) => {
    const { verifyAdminToken } = await import("./admin-auth.server");
    const admin = verifyAdminToken(data.token);
    if (!admin) return { ok: false as const };
    const sql = await getSql();
    await sql`delete from consultations where id = ${data.id}`;
    return { ok: true as const };
  });
