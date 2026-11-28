import { createFileRoute } from "@tanstack/react-router";
import { Calendar, CheckCircle2, Clock, Mail, MessageCircle, Phone, Stethoscope } from "lucide-react";
import { useEffect, useState } from "react";
import { Shell } from "@/components/shell";
import { useCms } from "@/lib/cms";
import { useI18n } from "@/lib/i18n";
import { submitConsultation } from "@/server/consult";

export const Route = createFileRoute("/consult")({ component: ConsultPage });

type MessagingApp = "WhatsApp" | "Imo" | "Botim" | "Phone";

const TIME_SLOTS = [
  { id: "morning", ar: "صباحاً (10:00 ص – 1:00 م)", en: "Morning (10:00 AM – 1:00 PM)" },
  { id: "afternoon", ar: "ظهراً (1:00 م – 4:00 م)", en: "Afternoon (1:00 PM – 4:00 PM)" },
  { id: "evening", ar: "مساءً (5:00 م – 9:00 م)", en: "Evening (5:00 PM – 9:00 PM)" },
  { id: "night", ar: "ليلاً (9:00 م – 11:00 م)", en: "Late evening (9:00 PM – 11:00 PM)" },
];

function ConsultPage() {
  const { archive } = useCms();
  const { t, tx, lang } = useI18n();

  const [serviceSlug, setServiceSlug] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [sameAsPhone, setSameAsPhone] = useState(true);
  const [preferredApp, setPreferredApp] = useState<MessagingApp>("WhatsApp");
  const [preferredDate, setPreferredDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [preferredTime, setPreferredTime] = useState(TIME_SLOTS[2].ar);
  const [notes, setNotes] = useState("");

  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    id: string;
    recipientEmail: string;
    emailSent: boolean;
    summaryText: string;
  } | null>(null);

  useEffect(() => {
    if (serviceSlug && !archive.services.some((s) => s.slug === serviceSlug)) {
      setServiceSlug("");
    }
  }, [archive.services, serviceSlug]);

  const selectedService = serviceSlug
    ? archive.services.find((s) => s.slug === serviceSlug)
    : undefined;

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    if (!selectedService) {
      setError(
        tx(
          "يرجى الضغط على نوع الاستشارة المطلوبة أولاً.",
          "Please select a consultation type first.",
        ),
      );
      return;
    }

    const effectiveWhatsapp = sameAsPhone ? phone.trim() : whatsapp.trim();
    if (!name.trim() || !email.trim() || !phone.trim() || !effectiveWhatsapp) {
      setError(
        tx(
          "يرجى استكمال الاسم والبريد الإلكتروني ورقم الهاتف ورقم واتساب.",
          "Please fill in your name, email, phone number, and WhatsApp number.",
        ),
      );
      return;
    }

    setPending(true);
    setError("");
    setResult(null);

    try {
      const res = await submitConsultation({
        data: {
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          whatsapp: effectiveWhatsapp,
          preferredApp,
          serviceSlug: selectedService.slug,
          serviceTitle: t(selectedService.title),
          firstFee:
            typeof selectedService.firstConsultationFee === "number"
              ? selectedService.firstConsultationFee
              : null,
          currency: selectedService.currency ?? "EGP",
          preferredDate,
          preferredTime,
          notes: notes.trim(),
          fallbackRecipientEmail: archive.consultationEmail || "",
        },
      });

      const feeLabel =
        selectedService.firstConsultationFee != null
          ? `${selectedService.firstConsultationFee} ${selectedService.currency ?? "EGP"}`
          : tx("يُحدَّد عند التواصل", "Confirmed upon contact");

      const summaryText = [
        tx("طلب حجز استشارة — مركز الدكتور موسى نجيب موسى", "Consultation Booking Request — Dr. Moussa Naguib Moussa Center"),
        `${tx("الاسم", "Name")}: ${name.trim()}`,
        `${tx("نوع الاستشارة", "Consultation type")}: ${t(selectedService.title)}`,
        `${tx("قيمة الاستشارة الأولى", "First consultation fee")}: ${feeLabel}`,
        `${tx("الموعد المفضل للتواصل", "Preferred appointment")}: ${preferredDate} (${preferredTime})`,
        `${tx("البريد الإلكتروني", "Email")}: ${email.trim()}`,
        `${tx("رقم الهاتف", "Phone")}: ${phone.trim()}`,
        `${tx("واتساب", "WhatsApp")}: ${effectiveWhatsapp}`,
        `${tx("تطبيق المراسلة المفضل", "Preferred messaging app")}: ${preferredApp}`,
        `${tx("ملاحظات الحالة", "Case notes")}: ${notes.trim() || "—"}`,
      ].join("\n");

      setResult({
        id: res.id,
        recipientEmail: res.recipientEmail,
        emailSent: res.emailSent,
        summaryText,
      });
    } catch {
      setError(
        tx(
          "تعذر إرسال طلب الحجز. يرجى مراجعة البيانات والمحاولة مرة أخرى.",
          "Could not submit the booking request. Please check your details and try again.",
        ),
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Shell>
      <p className="chip">{tx("المركز", "The center")}</p>
      <h1 className="display mt-4 text-4xl font-extrabold sm:text-5xl">
        {tx("استشارات أسرية وتأهيلية", "Family and rehabilitation consultation")}
      </h1>

      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {archive.services.map((service) => {
          const active = service.slug === selectedService?.slug;
          return (
            <li key={service.slug}>
              <button
                type="button"
                onClick={() => {
                  setServiceSlug(service.slug);
                  document.getElementById("consult-booking-form")?.scrollIntoView({ behavior: "smooth" });
                }}
                className={`card lift flex h-full w-full flex-col justify-between p-5 text-start transition ${
                  active ? "ring-2 ring-umber" : ""
                }`}
              >
                <div>
                  <h2 className="text-xl font-extrabold">{t(service.title)}</h2>
                  <p className="mt-2 text-sm text-muted">{t(service.summary)}</p>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                  {active ? (
                    <>
                      <span className="text-xs font-bold text-muted">
                        {tx("قيمة الاستشارة الأولى", "First consultation fee")}
                      </span>
                      <span className="chip">
                        {service.firstConsultationFee != null
                          ? `${service.firstConsultationFee} ${service.currency ?? "EGP"}`
                          : tx("حسب الحالة", "By arrangement")}
                      </span>
                    </>
                  ) : (
                    <span className="text-xs font-bold text-umber">
                      {tx("اضغط لاختيار الاستشارة وعرض التفاصيل", "Click to select and view details")}
                    </span>
                  )}
                </div>
              </button>
            </li>
          );
        })}
      </ul>

      <form id="consult-booking-form" className="card mt-10 grid gap-5 p-6 sm:p-8" onSubmit={onSubmit}>
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-sage">
              <Stethoscope className="size-4" aria-hidden />
              {tx("استمارة حجز جلسة استشارية", "Clinical Consultation Booking Form")}
            </p>
            <h2 className="display mt-1 text-2xl font-extrabold sm:text-3xl">
              {tx("احجز استشارة متخصصة مع دكتور موسى", "Book a specialized consultation with Dr. Moussa")}
            </h2>
          </div>
          {selectedService ? (
            <div className="rounded-2xl border border-line bg-canvas px-4 py-3 text-start">
              <p className="text-xs font-bold text-muted">{tx("قيمة الاستشارة الأولى", "First consultation fee")}</p>
              <p className="display text-xl font-extrabold text-umber">
                {selectedService.firstConsultationFee != null
                  ? `${selectedService.firstConsultationFee} ${selectedService.currency ?? "EGP"}`
                  : tx("يُحدَّد عند التواصل", "Confirmed on contact")}
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-line bg-canvas/60 px-4 py-3 text-start">
              <p className="text-xs font-bold text-muted">
                {tx("اختر نوع الاستشارة لعرض قيمتها الأولى", "Select a consultation to view its first fee")}
              </p>
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm font-bold">
            {tx("الاسم الكامل", "Full name")}
            <input
              required
              className="field"
              placeholder={tx("الاسم ثلاثي أو رباعي", "Your full name")}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>

          <label className="grid gap-1.5 text-sm font-bold">
            {tx("نوع الاستشارة", "Consultation type")}
            <select
              required
              className="field"
              value={serviceSlug}
              onChange={(event) => setServiceSlug(event.target.value)}
            >
              <option value="">{tx("— اضغط لاختيار نوع الاستشارة —", "— Select consultation type —")}</option>
              {archive.services.map((service) => (
                <option key={service.slug} value={service.slug}>
                  {t(service.title)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm font-bold">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="size-4 text-umber" aria-hidden />
              {tx("التاريخ المفضل للتواصل", "Preferred date")}
            </span>
            <input
              required
              type="date"
              className="field"
              value={preferredDate}
              onChange={(event) => setPreferredDate(event.target.value)}
            />
          </label>

          <label className="grid gap-1.5 text-sm font-bold">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="size-4 text-umber" aria-hidden />
              {tx("الموعد المفضل للتواصل", "Preferred time slot")}
            </span>
            <select
              className="field"
              value={preferredTime}
              onChange={(event) => setPreferredTime(event.target.value)}
            >
              {TIME_SLOTS.map((slot) => (
                <option key={slot.id} value={lang === "ar" ? slot.ar : slot.en}>
                  {lang === "ar" ? slot.ar : slot.en}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm font-bold">
            <span className="inline-flex items-center gap-1.5">
              <Mail className="size-4 text-umber" aria-hidden />
              {tx("البريد الإلكتروني", "Email address")}
            </span>
            <input
              required
              type="email"
              dir="ltr"
              className="field text-start"
              placeholder="name@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>

          <label className="grid gap-1.5 text-sm font-bold">
            <span className="inline-flex items-center gap-1.5">
              <Phone className="size-4 text-umber" aria-hidden />
              {tx("رقم الهاتف", "Phone number")}
            </span>
            <input
              required
              type="tel"
              dir="ltr"
              className="field text-start"
              placeholder="+20 1..."
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5 text-sm font-bold">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5">
                <MessageCircle className="size-4 text-sage" aria-hidden />
                {tx("رقم الهاتف واتساب", "WhatsApp number")}
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-muted">
                <input
                  type="checkbox"
                  checked={sameAsPhone}
                  onChange={(event) => setSameAsPhone(event.target.checked)}
                />
                {tx("نفس رقم الهاتف", "Same as phone")}
              </label>
            </div>
            <input
              required={!sameAsPhone}
              disabled={sameAsPhone}
              type="tel"
              dir="ltr"
              className="field text-start disabled:opacity-60"
              placeholder="+20 1..."
              value={sameAsPhone ? phone : whatsapp}
              onChange={(event) => setWhatsapp(event.target.value)}
            />
          </div>

          <div className="grid gap-1.5 text-sm font-bold">
            <span>{tx("أي تطبيقات المراسلة تفضل؟", "Preferred messaging app")}</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  { id: "WhatsApp", label: "WhatsApp" },
                  { id: "Imo", label: "Imo" },
                  { id: "Botim", label: "Botim" },
                  { id: "Phone", label: tx("اتصال هاتفي", "Phone") },
                ] as const
              ).map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => setPreferredApp(app.id)}
                  className={`rounded-2xl border px-3 py-2.5 text-xs font-extrabold transition ${
                    preferredApp === app.id
                      ? "border-umber bg-umber text-foam"
                      : "border-line bg-canvas text-ink hover:border-umber/40"
                  }`}
                >
                  {app.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <label className="grid gap-1.5 text-sm font-bold">
          {tx("وصف موجز للموضوع أو الحالة (سرّي)", "Brief case notes (confidential)")}
          <textarea
            className="field min-h-32"
            placeholder={tx(
              "اكتب بإيجاز المشكلة أو الاستشارة المطلوبة، وأي تفاصيل تساعد الدكتور موسى قبل التواصل…",
              "Briefly describe the concern or questions to help Dr. Moussa prepare before contacting you…",
            )}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </label>

        {error && <p className="text-sm font-bold text-umber">{error}</p>}

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="pill pill-primary" disabled={pending}>
            {pending ? tx("جارٍ إرسال الطلب…", "Submitting request…") : tx("تأكيد وإرسال طلب الاستشارة", "Submit consultation request")}
          </button>
        </div>

        {result && (
          <div className="rounded-3xl border border-sage/40 bg-canvas p-5">
            <div className="flex items-center gap-2 text-sage">
              <CheckCircle2 className="size-5" aria-hidden />
              <p className="font-extrabold">
                {tx(`تم تسجيل طلب الحجز بنجاح (${result.id})`, `Booking request recorded (${result.id})`)}
              </p>
            </div>
            <p className="mt-2 text-sm text-muted">
              {result.recipientEmail
                ? result.emailSent
                  ? tx(
                      `تم إرسال تفاصيل الاستشارة إلى البريد الإلكتروني المعتمد: ${result.recipientEmail}`,
                      `Details were sent to the configured email: ${result.recipientEmail}`,
                    )
                  : tx(
                      `تم حفظ الطلب في سجل الاستشارات الموجّه إلى (${result.recipientEmail}). يمكنك أيضاً إرساله مباشرة عبر تطبيق البريد بالأسفل.`,
                      `Request saved for (${result.recipientEmail}). You can also send it directly via email below.`,
                    )
                : tx(
                    "تم حفظ الطلب في سجل الاستشارات للوحة التحكم. سيتواصل معك المختص في الموعد المحدد.",
                    "Request saved in the clinic studio log. You will be contacted at the preferred time.",
                  )}
            </p>
            <pre className="mt-3 whitespace-pre-wrap rounded-2xl border border-line bg-paper p-3 font-sans text-xs leading-relaxed">
              {result.summaryText}
            </pre>
            {result.recipientEmail && (
              <a
                className="pill pill-sage mt-4 inline-flex"
                href={`mailto:${encodeURIComponent(result.recipientEmail)}?subject=${encodeURIComponent(
                  `${tx("حجز استشارة", "Consultation booking")}: ${selectedService ? t(selectedService.title) : ""}`,
                )}&body=${encodeURIComponent(result.summaryText)}`}
              >
                <Mail className="size-4" aria-hidden />
                {tx("إرسال نسخة عبر البريد الإلكتروني", "Send copy via email")}
              </a>
            )}
          </div>
        )}
      </form>
    </Shell>
  );
}
