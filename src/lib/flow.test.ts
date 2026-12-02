import { describe, expect, it } from "vitest";
import { reducer, initial } from "./store";
import { slaOf } from "./insights";

describe("challenge → outbox → board flow", () => {
  it("draft shows as awaiting approval, sent moves to challenged", () => {
    let s = initial();
    const c0 = s.cases.find((c) => c.stage === "to_assess")!;
    s = reducer(s, { type: "challenge", id: c0.id, rules: ["R2"] });
    let c = s.cases.find((x) => x.id === c0.id)!;
    expect(c.stage).toBe("challenged");
    expect(slaOf(c).state).toBe("awaiting_send");
    const draft = s.emails.find((e) => e.caseId === c0.id && e.status === "draft")!;
    expect(draft).toBeTruthy();
    s = reducer(s, { type: "sendEmails", ids: [draft.id] });
    c = s.cases.find((x) => x.id === c0.id)!;
    expect(c.challengeSentAt).toBeTruthy();
    expect(slaOf(c).state).toBe("on_track");
  });
});

describe("rule changes", () => {
  it("are applied, logged and can be reset", () => {
    let s = initial();
    s = reducer(s, { type: "setRule", id: "R2", category: "negotiable" });
    s = reducer(s, { type: "setRule", id: "R6", enabled: false });
    s = reducer(s, { type: "setList", key: "acronyms", items: [...s.acronyms, "VCG"] });
    expect(s.ruleConfig.category.R2).toBe("negotiable");
    expect(s.ruleConfig.off).toContain("R6");
    expect(s.ruleLog.map((l) => l.change)).toEqual(["Added “VCG”", "Switched off", "Category: Hard stop → Negotiable"]);
    s = reducer(s, { type: "resetRules" });
    expect(s.ruleConfig.off).toEqual([]);
    expect(s.ruleConfig.category).toEqual({});
    expect(s.acronyms).not.toContain("VCG");
    expect(s.ruleLog[0].change).toBe("Reset to the original ruleset");
  });
});
