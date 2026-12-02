"use client";

import { useMemo, useState } from "react";
import { Plus, X, FlaskConical, RotateCcw, History } from "lucide-react";
import { useStore } from "@/lib/store";
import { RULES, STEPS, DEFAULT_ACRONYMS, DEFAULT_LISTS, DEFAULT_RULE_CONFIG, WORD_LISTS, assess, categoryOf, cleanListItem, isEdited, type ListKey, type RuleCategory } from "@/lib/rules";
import { backtest } from "@/lib/insights";
import { Button, Card, CardHeader, KpiCard, PageTitle, Pill, VerdictPill, cn } from "@/components/ui";

const CAT_OPTIONS: { value: RuleCategory; label: string }[] = [
  { value: "hard_stop", label: "Hard stop" },
  { value: "negotiable", label: "Negotiable" },
  { value: "acceptable", label: "Acceptable" },
];
const CAT_CLS: Record<RuleCategory, string> = {
  hard_stop: "border-[#f5c9cb] bg-bad-soft text-bad",
  negotiable: "border-line-strong bg-subtle text-ink-2",
  acceptable: "border-[#bfe8cf] bg-ok-soft text-ok",
};
const AUTO = { high: { label: "Automated · high confidence", tone: "ok" }, medium: { label: "Automated · medium confidence", tone: "info" }, human: { label: "Analyst judgment", tone: "neutral" } } as const;

function Toggle({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} title={on ? "On: this rule can flag" : "Off: this rule never flags"} onClick={() => onChange(!on)} className={cn("relative h-5 w-9 shrink-0 rounded-full transition-colors", on ? "bg-ink" : "bg-line-strong")}>
      <span className={cn("absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow-sm transition-transform", on && "translate-x-4")} />
    </button>
  );
}

function delta(now: number, base: number, edited: boolean) {
  if (!edited) return {};
  const d = Math.round(now) - Math.round(base);
  if (d === 0) return { delta: "± 0 pts", deltaTone: "neutral" as const };
  return { delta: `${d > 0 ? "+" : "−"}${Math.abs(d)} pts`, deltaTone: d > 0 ? ("ok" as const) : ("bad" as const) };
}

const stamp = (s: string) => s.replace("T", " · ").slice(0, -3);

export default function RulesPage() {
  const { state, dispatch } = useStore();
  const cfg = state.ruleConfig;
  const [tab, setTab] = useState<ListKey>("acronyms");
  const [entry, setEntry] = useState("");
  const [tryText, setTryText] = useState({ justRole: "SSU", justProcess: "Needed for daily work", justComm: "Small team" });

  const bt = useMemo(() => backtest(state.cases, state.acronyms, cfg), [state.cases, state.acronyms, cfg]);
  const base = useMemo(() => backtest(state.cases, DEFAULT_ACRONYMS, DEFAULT_RULE_CONFIG), [state.cases]);
  const tryA = useMemo(() => assess(tryText, state.acronyms, cfg), [tryText, state.acronyms, cfg]);

  const listOf = (k: ListKey) => (k === "acronyms" ? state.acronyms : cfg.lists[k]);
  const sameAsDefault = (k: ListKey) => listOf(k).length === DEFAULT_LISTS[k].length && listOf(k).every((x) => DEFAULT_LISTS[k].includes(x));
  const edited = RULES.some((r) => isEdited(r.id, cfg)) || WORD_LISTS.some((l) => !sameAsDefault(l.key));
  const meta = WORD_LISTS.find((l) => l.key === tab)!;
  const items = listOf(tab);

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageTitle title="Ruleset & Back-test" sub="The ERQA challenge ruleset as transparent checks. Switch rules on or off, change their category or edit the word lists they use. Changes apply everywhere straight away and are logged." />

      <div data-tour="rules-backtest" className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <KpiCard label="Agreement with past decisions" value={`${bt.agreement.toFixed(0)}%`} {...delta(bt.agreement, base.agreement, edited)} sub={<>{bt.n} historical cases (synthetic)</>} />
        <KpiCard label="Challenges caught (recall)" value={`${bt.recall.toFixed(0)}%`} {...delta(bt.recall, base.recall, edited)} sub={<><b className="text-ink">{bt.tp}</b> of {bt.tp + bt.fn} analyst challenges flagged</>} />
        <KpiCard label="Flag precision" value={`${bt.precision.toFixed(0)}%`} {...delta(bt.precision, base.precision, edited)} sub={<><b className="text-ink">{bt.fp}</b> flags the analyst didn&apos;t challenge</>} />
        <KpiCard label="Left to judgment" value={bt.review} sub={edited ? <>Was <b className="text-ink">{base.review}</b> with the original ruleset</> : "Negotiable cases, by design"} />
      </div>
      <p className="mt-2 mb-5 flex items-center gap-1.5 text-[12px] text-muted">
        <FlaskConical className="size-3.5 shrink-0" />
        <span>{edited ? "Changes are compared with the original ruleset. " : ""}On real data, this back-test would use the historical <code className="font-mono">Challenge</code> column, and should only include cases closed after the ruleset took effect.</span>
      </p>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_380px]">
        <Card data-tour="rules-matrix" className="self-start">
          <CardHeader title="Decision matrix" sub="Checked in order: Step 0 → 4" action={<Button variant="ghost" icon={RotateCcw} disabled={!edited} onClick={() => dispatch({ type: "resetRules" })}>Reset all</Button>} />
          {STEPS.map((s) => (
            <div key={s.step} className="border-t border-line">
              <div className="bg-subtle/60 px-5 py-2 text-[12px] font-medium tracking-wide text-muted uppercase">Step {s.step} · {s.title}</div>
              {RULES.filter((r) => r.step === s.step).map((r) => {
                const off = cfg.off.includes(r.id);
                const cat = categoryOf(r.id, cfg);
                return (
                  <div key={r.id} className="grid grid-cols-[48px_1fr] items-start gap-3 border-t border-line px-5 py-3 first:border-0 md:grid-cols-[48px_1fr_132px_36px]">
                    <span className={cn("font-mono text-[13px] font-medium text-muted", off && "opacity-50")}>{r.id}</span>
                    <div className={cn(off && "opacity-50")}>
                      <div className="flex flex-wrap items-center gap-x-2 text-[14px] font-medium">
                        {r.title}
                        {isEdited(r.id, cfg) && <span className="text-[11.5px] font-medium text-accent">{off ? "Off · never flags" : "Edited"}</span>}
                      </div>
                      <div className="mt-0.5 text-[13px] text-ink-2">{r.condition}</div>
                      <div className="mt-0.5 text-[12.5px] text-muted">{r.reason}</div>
                      <div className="mt-1.5"><Pill tone={AUTO[r.automation].tone}>{AUTO[r.automation].label}</Pill></div>
                    </div>
                    <div className="col-start-2 flex flex-wrap items-center gap-2 md:contents">
                      <select
                        aria-label={`Category for ${r.id}`}
                        value={cat}
                        disabled={off}
                        onChange={(e) => dispatch({ type: "setRule", id: r.id, category: e.target.value as RuleCategory })}
                        className={cn("h-8 w-[132px] cursor-pointer rounded-lg border px-2 text-[12.5px] font-medium outline-none focus:border-accent disabled:cursor-not-allowed disabled:opacity-50", CAT_CLS[cat])}
                      >
                        {CAT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                      <div className="pt-1.5"><Toggle on={!off} label={`Rule ${r.id} on`} onChange={(v) => dispatch({ type: "setRule", id: r.id, enabled: v })} /></div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </Card>

        <div className="space-y-4">
          <Card data-tour="rules-try">
            <CardHeader title="Try it" sub="Type a justification and watch the checks run" action={<VerdictPill verdict={tryA.verdict} />} />
            <div className="space-y-2.5 px-5 pb-4">
              {(["justRole", "justProcess", "justComm"] as const).map((k) => (
                <label key={k} className="block">
                  <span className="mb-1 block text-[12px] font-medium text-muted">{{ justRole: "Worker's role", justProcess: "Business process", justComm: "Reason for low commonality" }[k]}</span>
                  <textarea rows={2} value={tryText[k]} onChange={(e) => setTryText({ ...tryText, [k]: e.target.value })} className="w-full rounded-xl border border-line-strong px-3 py-2 text-[13.5px] outline-none focus:border-accent" />
                </label>
              ))}
              <div className="space-y-1.5 border-t border-dashed border-line pt-3">
                {tryA.findings.length === 0 && <div className="text-[12.5px] text-muted">No rule fired.</div>}
                {tryA.findings.map((f, i) => (
                  <div key={i} className="flex gap-2 text-[12.5px]">
                    <span className={cn("h-fit rounded-md px-1.5 py-0.5 font-mono", f.category === "hard_stop" ? "bg-bad-soft text-bad" : f.category === "negotiable" ? "bg-subtle text-ink-2" : "bg-ok-soft text-ok")}>{f.rule}</span>
                    <span className="text-ink-2">{f.evidence}</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Word lists" sub="The words and phrases the checks look for" action={<Button variant="ghost" disabled={sameAsDefault(tab)} onClick={() => dispatch({ type: "setList", key: tab, items: DEFAULT_LISTS[tab] })}>Reset</Button>} />
            <div className="mx-5 mb-3 flex flex-wrap gap-1 rounded-xl bg-subtle p-1">
              {WORD_LISTS.map((l) => (
                <button key={l.key} onClick={() => { setTab(l.key); setEntry(""); }} className={cn("flex-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-[12px] font-medium", tab === l.key ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink")}>
                  {l.title} <span className="text-faint">{listOf(l.key).length}</span>
                </button>
              ))}
            </div>
            <p className="px-5 text-[12.5px] text-ink-2">
              {meta.sub} <span className="text-muted">Used by {meta.rules.join(", ")}.</span>
            </p>
            <div className="flex max-h-[180px] flex-wrap gap-1.5 overflow-y-auto px-5 pt-3">
              {items.length === 0 && <span className="text-[12.5px] text-muted">Empty list.</span>}
              {items.map((a) => (
                <span key={a} className={cn("inline-flex items-center gap-1 rounded-lg border border-line bg-subtle px-2 py-1 text-[12px]", tab === "acronyms" && "font-mono")}>
                  {a}
                  <button aria-label={`Remove ${a}`} onClick={() => dispatch({ type: "setList", key: tab, items: items.filter((x) => x !== a) })}><X className="size-3 text-muted" /></button>
                </span>
              ))}
            </div>
            <form
              className="flex gap-2 px-5 pt-3 pb-5"
              onSubmit={(e) => {
                e.preventDefault();
                const v = cleanListItem(tab, entry);
                if (v && !items.includes(v)) dispatch({ type: "setList", key: tab, items: [...items, v] });
                setEntry("");
              }}
            >
              <input value={entry} onChange={(e) => setEntry(e.target.value)} placeholder={meta.placeholder} className="h-9 min-w-0 flex-1 rounded-xl border border-line-strong px-3 text-[13px] outline-none focus:border-accent" />
              <Button icon={Plus} type="submit">Add</Button>
            </form>
          </Card>

          <Card>
            <CardHeader title="Change history" sub="Who changed what, for audit" action={<History className="size-4 text-muted" />} />
            <div className="max-h-[260px] overflow-y-auto px-5 pb-5">
              {state.ruleLog.length === 0 ? (
                <p className="text-[12.5px] text-muted">No changes yet. The rules match the original ruleset.</p>
              ) : (
                <ul className="space-y-2.5">
                  {state.ruleLog.map((l, i) => (
                    <li key={i} className="text-[12.5px]">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-medium text-ink">{l.target}</span>
                        <span className="text-ink-2">{l.change}</span>
                      </div>
                      <div className="text-[11.5px] text-muted">{l.actor} · {stamp(l.at)}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
