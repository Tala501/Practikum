import { Hammer } from "lucide-react";
import { Card } from "./ui";

export function Placeholder({ title }: { title: string }) {
  return (
    <Card className="grid place-items-center gap-3 py-16 text-center">
      <Hammer className="text-slate-300 dark:text-slate-600" size={40} />
      <div>
        <h2 className="text-xl font-black">{title}</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">המסך הזה בהרכבה — נבנה ממש עכשיו.</p>
      </div>
    </Card>
  );
}
