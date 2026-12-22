import { FileDown } from "lucide-react";
import { printReceipt, type PrintReceiptParams } from "@/lib/receiptPrint";
import { toast } from "./ui";

/** Req 10 — download/print the receipt as a professional PDF. */
export function PrintReceiptButton({ className, ...data }: PrintReceiptParams & { className?: string }) {
  return (
    <button
      className={className ?? "btn-ghost w-full"}
      onClick={() => {
        if (!printReceipt(data)) toast("חלון ההדפסה נחסם — אפשרו חלונות קופצים בדפדפן", "red");
      }}
    >
      <FileDown size={15} /> הורדה / הדפסה (PDF)
    </button>
  );
}
