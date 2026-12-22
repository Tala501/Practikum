/**
 * Real receipt e-mail via EmailJS (client-side send — no backend).
 * The three values below are EmailJS *client* credentials and are public by
 * design (the public key is meant to ship in the browser, with domain/rate
 * limits on EmailJS's side). Verified working with a live 200 OK send.
 *
 * Bonus tool for §8: every send is also logged to db.outbox with a
 * second-precision timestamp, shown in the DB-proof "mail" tab as proof.
 */
import emailjs from "@emailjs/browser";

const SERVICE_ID = "tala2178@gmail.com";
const TEMPLATE_ID = "template_rx7vnku";
const PUBLIC_KEY = "BuysDTnADCEaGpH3U";

export const EMAIL_CONFIGURED = Boolean(SERVICE_ID && TEMPLATE_ID && PUBLIC_KEY);

export interface ReceiptEmailItem {
  name: string;
  quantity?: number;
  total: string; // pre-formatted, e.g. "189.90 ₪"
}

export interface ReceiptEmailParams {
  toEmail: string;
  toName: string;
  receiptNumber: string;
  receiptDate: string;
  items: ReceiptEmailItem[];
  subtotal: string; // net (pre-VAT), formatted
  vat: string; // formatted
  total: string; // gross, formatted
  paymentMethod: string;
}

/** EmailJS HTML-escapes variable values, so line items are sent as plain text
 *  (newline-separated) and rendered by the template's white-space:pre-line box —
 *  no HTML injection, no escaping problem. */
const itemsText = (items: ReceiptEmailItem[]) =>
  items
    .map((it) => (it.quantity != null ? `${it.name}  ·  ×${it.quantity}  ·  ${it.total}` : `${it.name}  ·  ${it.total}`))
    .join("\n");

/** Send the receipt e-mail. Resolves on success, rejects on failure. */
export async function sendReceiptEmail(p: ReceiptEmailParams) {
  return emailjs.send(
    SERVICE_ID,
    TEMPLATE_ID,
    {
      to_email: p.toEmail,
      to_name: p.toName,
      receipt_number: p.receiptNumber,
      receipt_date: p.receiptDate,
      // The EmailJS template uses {{items_html}}; we send the same plain-text,
      // newline-separated list under BOTH names so either variable renders the
      // items. EmailJS escapes all variable values, so the template's items box
      // should use `white-space: pre-line` for the line breaks to show.
      items_text: itemsText(p.items),
      items_html: itemsText(p.items),
      subtotal: p.subtotal,
      vat: p.vat,
      total: p.total,
      payment_method: p.paymentMethod,
      business_name: "טמבור DNA",
      business_tagline: "חומרי בניין + שירותי הנדימן",
    },
    { publicKey: PUBLIC_KEY }
  );
}
