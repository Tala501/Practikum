import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Code2, Dices, Pause, Play, Workflow } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Card, Pill, cx } from "@/components/ui";
import { SEQUENCES, type SeqMessage, type Sequence } from "@/lib/diagrams";
import { SOURCES } from "@/domain/sources";

/* ───────────────  locate a method body inside a source file  ─────────────── */
function locateMethod(src: string, method: string): [number, number] | null {
  const lines = src.split("\n");
  const re = new RegExp(`(^|\\s)(static\\s+|get\\s+|async\\s+)*${method}\\s*\\(`);
  let sig = -1;
  for (let i = 0; i < lines.length; i++) {
    const L = lines[i];
    if (L.trim().startsWith("//") || L.includes("step(")) continue;
    if (re.test(L)) {
      sig = i;
      break;
    }
  }
  if (sig < 0) return null;
  let j = sig;
  while (j < lines.length && !lines[j].includes("{")) j++;
  let depth = 0;
  let end = j;
  for (let k = j; k < lines.length; k++) {
    for (const ch of lines[k]) {
      if (ch === "{") depth++;
      else if (ch === "}") depth--;
    }
    if (depth <= 0) {
      end = k;
      break;
    }
  }
  return [sig, end];
}

/* ─────────────────────────────  sequence SVG  ───────────────────────────── */
const COL = 122;
const LPAD = 20;
const HEAD_Y = 12;
const HEAD_H = 40;
const FIRST = 84;
const ROW = 46;

function SequenceSVG({ seq, active, onPick }: { seq: Sequence; active: number; onPick: (i: number) => void }) {
  const lifelines = seq.lifelines;
  const x = (name: string) => LPAD + lifelines.indexOf(name) * COL + COL / 2;
  const W = LPAD * 2 + lifelines.length * COL;
  const H = FIRST + seq.messages.length * ROW + 28;
  const msgY = (i: number) => FIRST + i * ROW;

  // fragment runs (consecutive messages sharing the same frag object)
  const groups: { frag: NonNullable<SeqMessage["frag"]>; start: number; end: number }[] = [];
  seq.messages.forEach((m, i) => {
    if (!m.frag) return;
    const last = groups[groups.length - 1];
    if (last && last.frag === m.frag && last.end === i - 1) last.end = i;
    else groups.push({ frag: m.frag, start: i, end: i });
  });

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="select-none">
      <defs>
        <marker id="ah" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto">
          <path d="M0,0 L7,3 L0,6 Z" className="fill-slate-400" />
        </marker>
        <marker id="ah-on" markerWidth="10" markerHeight="10" refX="7" refY="3" orient="auto">
          <path d="M0,0 L7,3 L0,6 Z" className="fill-brand" />
        </marker>
      </defs>

      {/* fragment frames */}
      {groups.map((g, gi) => {
        const y0 = msgY(g.start) - 24;
        const y1 = msgY(g.end) + 14;
        return (
          <g key={gi}>
            <rect x={LPAD / 2} y={y0} width={W - LPAD} height={y1 - y0} rx={7} className="fill-brand/[0.03] stroke-brand/25" strokeDasharray="4 3" />
            <path d={`M${LPAD / 2},${y0} h44 l-8,13 h-36 Z`} className="fill-brand/15 stroke-brand/25" />
            <text x={LPAD / 2 + 6} y={y0 + 9} className="fill-brand text-[9px] font-bold">
              {g.frag.kind}
            </text>
            <text x={LPAD / 2 + 50} y={y0 + 11} className="fill-slate-500 text-[9px]">
              [{g.frag.label}]
            </text>
          </g>
        );
      })}

      {/* lifelines */}
      {lifelines.map((name) => {
        const isActor = name === seq.actor;
        return (
          <g key={name}>
            <rect
              x={x(name) - COL / 2 + 8}
              y={HEAD_Y}
              width={COL - 16}
              height={HEAD_H}
              rx={7}
              className={cx(isActor ? "fill-amber/15 stroke-amber/50" : "fill-brand/[0.08] stroke-brand/35")}
            />
            <text x={x(name)} y={HEAD_Y + HEAD_H / 2 + 3} textAnchor="middle" className="fill-ink text-[10px] font-bold dark:fill-slate-100">
              {name}
            </text>
            <line x1={x(name)} y1={HEAD_Y + HEAD_H} x2={x(name)} y2={H - 10} className="stroke-slate-300 dark:stroke-slate-600" strokeDasharray="3 4" />
          </g>
        );
      })}

      {/* messages */}
      {seq.messages.map((m, i) => {
        const y = msgY(i);
        const on = i === active;
        const x1 = x(m.from);
        const x2 = x(m.to);
        const self = m.from === m.to;
        const dashed = m.kind === "return" || m.kind === "create";
        const stroke = on ? "stroke-brand" : "stroke-slate-400 dark:stroke-slate-500";
        const marker = on ? "url(#ah-on)" : "url(#ah)";
        return (
          <g key={m.seq + i} className="cursor-pointer" onClick={() => onPick(i)}>
            {/* hit area */}
            <rect x={Math.min(x1, x2) - 10} y={y - 18} width={Math.abs(x2 - x1) + 60} height={26} className="fill-transparent" />
            {self ? (
              <>
                <path d={`M${x1},${y - 6} h26 v12 h-26`} fill="none" className={stroke} strokeWidth={on ? 2.2 : 1.4} markerEnd={marker} />
                <text x={x1 + 34} y={y - 8} className={cx("text-[9.5px]", on ? "fill-brand font-bold" : "fill-slate-500")}>
                  {m.seq}: {m.label}
                </text>
              </>
            ) : (
              <>
                <line
                  x1={x1 + (x2 > x1 ? 6 : -6)}
                  y1={y}
                  x2={x2 + (x2 > x1 ? -6 : 6)}
                  y2={y}
                  className={stroke}
                  strokeWidth={on ? 2.4 : 1.4}
                  strokeDasharray={dashed ? "5 3" : undefined}
                  markerEnd={marker}
                />
                <text
                  x={(x1 + x2) / 2}
                  y={y - 6}
                  textAnchor="middle"
                  className={cx("text-[9.5px]", on ? "fill-brand font-bold" : "fill-slate-600 dark:fill-slate-300")}
                >
                  {m.seq}: {m.label}
                </text>
                {m.note && (
                  <text x={(x1 + x2) / 2} y={y + 11} textAnchor="middle" className="fill-amber-600 text-[8px] italic dark:fill-amber">
                    {m.note}
                  </text>
                )}
              </>
            )}
            {on && <circle cx={x2 + (self ? 0 : x2 > x1 ? -6 : 6)} cy={y} r={3.5} className="fill-brand animate-pulse-ring" />}
          </g>
        );
      })}
    </svg>
  );
}

/* ─────────────────────────────  code panel  ─────────────────────────────── */
function CodePanel({ msg }: { msg: SeqMessage }) {
  const src = SOURCES[msg.code.file] ?? "";
  const range = useMemo(() => locateMethod(src, msg.code.method), [src, msg.code.method]);
  const lines = src.split("\n");
  const wrapRef = useRef<HTMLDivElement>(null);
  const hitRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (hitRef.current && wrapRef.current) {
      const top = hitRef.current.offsetTop - 60;
      wrapRef.current.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }
  }, [msg.code.file, msg.code.method]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-black/5 px-3 py-2 dark:border-white/10">
        <Code2 size={14} className="text-brand" />
        <span className="font-mono text-xs font-bold" dir="ltr">
          src/domain/{msg.code.file}
        </span>
        <Pill tone="brand" className="ms-auto !py-0.5 font-mono !text-[10px]">
          {msg.code.object}.{msg.code.method}()
        </Pill>
      </div>
      <div ref={wrapRef} className="grow overflow-auto bg-surface-950 p-0 font-mono text-[11.5px] leading-[1.5]" dir="ltr">
        {lines.map((ln, i) => {
          const hot = range && i >= range[0] && i <= range[1];
          const isFirst = range && i === range[0];
          return (
            <div
              key={i}
              ref={isFirst ? hitRef : undefined}
              className={cx("flex whitespace-pre px-3", hot ? "bg-brand/20" : "")}
            >
              <span className="me-3 inline-block w-7 shrink-0 select-none text-end text-slate-600">{i + 1}</span>
              <span className={cx(hot ? "text-cyan-100" : "text-slate-400")}>{ln || " "}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─────────────────────────────  the screen  ─────────────────────────────── */
export function Mapping() {
  const [flowId, setFlowId] = useState<Sequence["id"]>("fr6");
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const seq = SEQUENCES.find((s) => s.id === flowId)!;
  const msg = seq.messages[idx];

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      setIdx((i) => {
        if (i >= seq.messages.length - 1) {
          setPlaying(false);
          return i;
        }
        return i + 1;
      });
    }, 1100);
    return () => clearInterval(t);
  }, [playing, seq.messages.length]);

  const goFlow = (id: Sequence["id"]) => {
    setFlowId(id);
    setIdx(0);
    setPlaying(false);
  };
  const examinerPick = () => {
    const ids: Sequence["id"][] = ["fr6", "fr12", "fr13"];
    goFlow(ids[Math.floor(Math.random() * ids.length)]);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Workflow size={20} className="text-brand" />
        <div>
          <h2 className="text-lg font-black leading-tight">מרכז המיפוי החי · קוד ↔ Sequence</h2>
          <p className="text-xs text-slate-500">סעיף 8.1 — 25% מהציון. עוברים הודעה-אחר-הודעה ומצביעים על השורה בקוד.</p>
        </div>
        <button className="btn-ghost ms-auto !border-amber/40 !text-amber-700 dark:!text-amber" onClick={examinerPick}>
          <Dices size={16} /> המרצה בוחר דרישה
        </button>
      </div>

      {/* flow tabs */}
      <div className="flex flex-wrap gap-1.5">
        {SEQUENCES.map((s) => (
          <button
            key={s.id}
            onClick={() => goFlow(s.id)}
            className={cx(
              "rounded-xl border px-3 py-2 text-sm font-bold transition",
              s.id === flowId ? "border-brand bg-brand text-white" : "border-black/10 hover:border-brand/40 dark:border-white/10"
            )}
          >
            {s.title}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* sequence diagram */}
        <Card pad={false} className="overflow-hidden">
          <div className="flex items-center gap-2 border-b border-black/5 px-3 py-2 dark:border-white/10">
            <span className="text-xs font-extrabold">תרשים ה-Sequence</span>
            <Pill tone="slate" className="ms-auto">
              {idx + 1}/{seq.messages.length}
            </Pill>
          </div>
          <div className="max-h-[60vh] overflow-auto p-3">
            <SequenceSVG seq={seq} active={idx} onPick={setIdx} />
          </div>
        </Card>

        {/* code */}
        <Card pad={false} className="h-[calc(60vh+44px)] overflow-hidden">
          <CodePanel msg={msg} />
        </Card>
      </div>

      {/* stepper */}
      <Card pad={false} className="overflow-hidden">
        <div className="flex items-center gap-2 border-b border-black/5 px-3 py-2 dark:border-white/10">
          <button className="btn-ghost !p-2" onClick={() => setIdx((i) => Math.max(0, i - 1))} disabled={idx === 0}>
            <ChevronRight size={16} />
          </button>
          <button className="btn-brand !px-3 !py-2" onClick={() => setPlaying((p) => !p)}>
            {playing ? <Pause size={15} /> : <Play size={15} />}
            {playing ? "עצור" : "הרץ"}
          </button>
          <button
            className="btn-ghost !p-2"
            onClick={() => setIdx((i) => Math.min(seq.messages.length - 1, i + 1))}
            disabled={idx === seq.messages.length - 1}
          >
            <ChevronLeft size={16} />
          </button>
          <span className="ms-2 text-xs text-slate-500">לחצו על הודעה כדי לקפוץ אליה</span>
        </div>
        <div className="max-h-[26vh] overflow-auto">
          <AnimatePresence initial={false}>
            {seq.messages.map((m, i) => (
              <motion.button
                key={m.seq + i}
                onClick={() => setIdx(i)}
                className={cx(
                  "flex w-full items-center gap-3 border-b border-black/[.04] px-3 py-2 text-start transition last:border-0 dark:border-white/[.04]",
                  i === idx ? "bg-brand/10" : "hover:bg-black/[.02] dark:hover:bg-white/[.03]"
                )}
              >
                <span
                  className={cx(
                    "grid h-6 min-w-[2.4rem] place-items-center rounded-md px-1 font-mono text-[11px] font-bold",
                    i === idx ? "bg-brand text-white" : "bg-black/5 text-slate-500 dark:bg-white/10"
                  )}
                >
                  {m.seq}
                </span>
                <code className="font-mono text-[12px] text-ink dark:text-slate-100" dir="ltr">
                  {m.label}
                </code>
                <span className="ms-auto font-mono text-[10.5px] text-slate-400" dir="ltr">
                  {m.code.object}.{m.code.method} · {m.code.file}
                </span>
              </motion.button>
            ))}
          </AnimatePresence>
        </div>
      </Card>
    </div>
  );
}
