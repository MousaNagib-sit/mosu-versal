import { useState } from "react";
import type { Work } from "@/data/archive";
import { useI18n } from "@/lib/i18n";

const ORDERS_KEY = "mnm-purchase-requests-v1";

export type PurchaseRequest = {
  id: string;
  workSlug: string;
  workTitle: string;
  name: string;
  contact: string;
  note: string;
  price?: number;
  currency?: string;
  createdAt: string;
};

export function loadOrders(): PurchaseRequest[] {
  try {
    const raw = localStorage.getItem(ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PurchaseRequest[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOrder(order: PurchaseRequest) {
  const list = loadOrders();
  list.unshift(order);
  localStorage.setItem(ORDERS_KEY, JSON.stringify(list.slice(0, 200)));
}

export function clearOrders() {
  localStorage.removeItem(ORDERS_KEY);
}

type Props = {
  work: Work;
  open: boolean;
  onClose: () => void;
};

export function BuyRequestModal({ work, open, onClose }: Props) {
  const { t, tx } = useI18n();
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [note, setNote] = useState("");
  const [done, setDone] = useState(false);

  if (!open) return null;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !contact.trim()) return;
    saveOrder({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      workSlug: work.slug,
      workTitle: t(work.title),
      name: name.trim(),
      contact: contact.trim(),
      note: note.trim(),
      price: work.price,
      currency: work.currency ?? "EGP",
      createdAt: new Date().toISOString(),
    });
    setDone(true);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-modal>
      <div className="card w-full max-w-md p-6 shadow-soft">
        {done ? (
          <div className="grid gap-4">
            <p className="text-lg font-extrabold text-sage">{tx("تم استلام طلبك", "Request received")}</p>
            <p className="text-sm text-muted">
              {tx(
                "لا توجد طرق دفع على الموقع. سيتواصل معك المشرف عبر وسيلة الاتصال التي أدخلتها لإتمام الشراء.",
                "There are no payment methods on this site. The supervisor will contact you via the details you provided to complete the purchase.",
              )}
            </p>
            <button type="button" className="pill pill-primary w-fit" onClick={onClose}>
              {tx("إغلاق", "Close")}
            </button>
          </div>
        ) : (
          <form className="grid gap-4" onSubmit={submit}>
            <div>
              <p className="text-xs font-bold text-sage">{tx("طلب شراء", "Purchase request")}</p>
              <h2 className="mt-1 text-xl font-extrabold">{t(work.title)}</h2>
              {work.price != null && (
                <p className="mt-1 text-sm font-bold text-umber">
                  {work.price} {work.currency ?? "EGP"}
                </p>
              )}
            </div>
            <label className="grid gap-1 text-sm font-bold">
              {tx("الاسم", "Name")}
              <input className="field" required value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="grid gap-1 text-sm font-bold">
              {tx("هاتف أو بريد", "Phone or email")}
              <input className="field" required value={contact} onChange={(e) => setContact(e.target.value)} />
            </label>
            <label className="grid gap-1 text-sm font-bold">
              {tx("ملاحظة (اختياري)", "Note (optional)")}
              <textarea className="field min-h-20" value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
            <p className="text-xs text-muted">
              {tx(
                "هذا طلب شراء فقط — لا يتم دفع أي مبلغ عبر الموقع.",
                "This is a purchase request only — no payment is taken on the site.",
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="pill pill-primary">
                {tx("إرسال الطلب", "Send request")}
              </button>
              <button type="button" className="pill pill-quiet" onClick={onClose}>
                {tx("إلغاء", "Cancel")}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
