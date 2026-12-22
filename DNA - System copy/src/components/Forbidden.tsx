import { ShieldAlert } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { homeFor } from "@/lib/nav";
import { useStore } from "@/lib/store";
import { Card } from "./ui";

export function Forbidden() {
  const navigate = useNavigate();
  const user = useStore((s) => s.currentUser);
  return (
    <Card className="grid place-items-center gap-4 py-16 text-center">
      <ShieldAlert className="text-amber" size={44} />
      <div>
        <h2 className="text-xl font-black">אין לך הרשאה למסך הזה</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          ההרשאות נקבעות לפי תפקיד העובד (בקרת גישה מבוססת-תפקיד).
        </p>
      </div>
      <button className="btn-brand" onClick={() => navigate(user ? homeFor(user.role) : "/login")}>
        חזרה למסך הראשי
      </button>
    </Card>
  );
}
