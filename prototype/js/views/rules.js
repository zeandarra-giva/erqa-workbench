/* Ruleset & Back-test – the decision matrix (editable), its agreement with past decisions, word lists and change history. */
(function () {
  var esc = UI.esc, icon = UI.icon, pill = UI.pill, button = UI.button;
  var CAT_OPTIONS = [["hard_stop", "Hard stop"], ["negotiable", "Negotiable"], ["acceptable", "Acceptable"]];
  var AUTO = { high: { label: "Automated · high confidence", tone: "ok" }, medium: { label: "Automated · medium confidence", tone: "info" }, human: { label: "Analyst judgment", tone: "neutral" } };
  var TRY_FIELDS = [
    ["justRole", "Worker's role"],
    ["justProcess", "Business process"],
    ["justComm", "Reason for low commonality"],
  ];
  var ui = { tab: "acronyms", entry: "", tryText: { justRole: "SSU", justProcess: "Needed for daily work", justComm: "Small team" } };

  function listOf(s, key) {
    return key === "acronyms" ? s.acronyms : s.ruleConfig.lists[key];
  }
  function sameAsDefault(s, key) {
    var cur = listOf(s, key), def = Rules.DEFAULT_LISTS[key];
    return cur.length === def.length && cur.every(function (x) { return def.indexOf(x) !== -1; });
  }
  function isAnyEdited(s) {
    return Rules.RULES.some(function (r) { return Rules.isEdited(r.id, s.ruleConfig); }) ||
      Rules.WORD_LISTS.some(function (l) { return !sameAsDefault(s, l.key); });
  }
  function delta(now, base, edited) {
    if (!edited) return {};
    var d = Math.round(now) - Math.round(base);
    if (d === 0) return { delta: "± 0 pts", deltaTone: "neutral" };
    return { delta: (d > 0 ? "+" : "−") + Math.abs(d) + " pts", deltaTone: d > 0 ? "ok" : "bad" };
  }
  function stamp(s) {
    return s.replace("T", " · ").slice(0, -3);
  }

  function toggle(on, id) {
    return (
      '<button class="switch' + (on ? " on" : "") + '" role="switch" aria-checked="' + on + '" aria-label="Rule ' + id + ' on" title="' +
      (on ? "On: this rule can flag" : "Off: this rule never flags") + '" data-action="rules:toggle" data-id="' + id + '"><span></span></button>'
    );
  }

  function matrixCard(s, edited) {
    var cfg = s.ruleConfig;
    return (
      '<div class="card align-self-start" data-tour="rules-matrix">' +
      UI.cardHead("Decision matrix", "Checked in order: Step 0 → 4", button({ variant: "ghost", icon: "rotate-ccw", label: "Reset all", action: "rules:reset-all", disabled: !edited })) +
      Rules.STEPS.map(function (st) {
        return (
          '<div class="matrix-step"><div class="matrix-step-head">Step ' + st.step + " · " + st.title + "</div>" +
          Rules.RULES.filter(function (r) { return r.step === st.step; }).map(function (r) {
            var off = cfg.off.indexOf(r.id) !== -1;
            var cat = Rules.categoryOf(r.id, cfg);
            var dim = off ? " is-off" : "";
            return (
              '<div class="matrix-row"><span class="mono muted strong' + dim + '">' + r.id + "</span>" +
              '<div class="' + dim.trim() + '"><div class="matrix-title strong small">' + esc(r.title) +
              (Rules.isEdited(r.id, cfg) ? '<span class="edited-tag">' + (off ? "Off · never flags" : "Edited") + "</span>" : "") +
              '</div><div class="small ink-2">' + esc(r.condition) + '</div><div class="tiny muted">' + esc(r.reason) + "</div>" +
              '<div class="matrix-auto">' + pill(AUTO[r.automation].tone, AUTO[r.automation].label) + "</div></div>" +
              '<div class="matrix-ctrl">' +
              '<select class="cat-select cat-' + cat + '" aria-label="Category for ' + r.id + '" data-change="rules:category" data-id="' + r.id + '"' + (off ? " disabled" : "") + ">" +
              CAT_OPTIONS.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === cat ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") +
              "</select>" +
              '<div class="matrix-switch">' + toggle(!off, r.id) + "</div>" +
              "</div></div>"
            );
          }).join("") + "</div>"
        );
      }).join("") + "</div>"
    );
  }

  function tryCard(s) {
    var tryA = Rules.assess(ui.tryText, s.acronyms, s.ruleConfig);
    return (
      '<div class="card" data-tour="rules-try">' + UI.cardHead("Try it", "Type a justification and watch the checks run", UI.verdictPill(tryA.verdict)) +
      '<div class="card-body stack-2">' +
      TRY_FIELDS.map(function (f) {
        return '<label class="block"><span class="label-sm">' + f[1] + '</span><textarea id="try-' + f[0] + '" class="textarea" rows="2" data-input="rules:try" data-key="' + f[0] + '">' + esc(ui.tryText[f[0]]) + "</textarea></label>";
      }).join("") +
      '<div class="try-results">' +
      (tryA.findings.length ? "" : '<div class="tiny muted">No rule fired.</div>') +
      tryA.findings.map(function (f) {
        var cls = f.category === "hard_stop" ? "rule-chip-bad" : f.category === "negotiable" ? "rule-chip-neutral" : "rule-chip-ok";
        return '<div class="row gap-2 tiny align-start"><span class="rule-chip ' + cls + '">' + f.rule + '</span><span class="ink-2">' + esc(f.evidence) + "</span></div>";
      }).join("") + "</div></div></div>"
    );
  }

  function listsCard(s) {
    var meta = Rules.WORD_LISTS.find(function (l) { return l.key === ui.tab; });
    var items = listOf(s, ui.tab);
    var mono = ui.tab === "acronyms" ? "" : " plain";
    return (
      '<div class="card">' +
      UI.cardHead("Word lists", "The words and phrases the checks look for", button({ variant: "ghost", label: "Reset", action: "rules:list-reset", disabled: sameAsDefault(s, ui.tab) })) +
      '<div class="wl-tabs">' +
      Rules.WORD_LISTS.map(function (l) {
        return '<button class="wl-tab' + (l.key === ui.tab ? " active" : "") + '" data-action="rules:tab" data-key="' + l.key + '">' + esc(l.title) + ' <span class="seg-count">' + listOf(s, l.key).length + "</span></button>";
      }).join("") + "</div>" +
      '<p class="wl-sub">' + esc(meta.sub) + ' <span class="muted">Used by ' + meta.rules.join(", ") + ".</span></p>" +
      '<div class="acr-list wl-items" data-keep-scroll="wl-' + ui.tab + '">' +
      (items.length ? "" : '<span class="tiny muted">Empty list.</span>') +
      items.map(function (a) {
        return '<span class="acr' + mono + '">' + esc(a) + '<button aria-label="Remove ' + esc(a) + '" data-action="rules:list-remove" data-item="' + esc(a) + '">' + icon("x") + "</button></span>";
      }).join("") + "</div>" +
      '<form class="acr-form" data-submit="rules:list-add"><input id="wl-input" class="input grow" placeholder="' + esc(meta.placeholder) + '" value="' + esc(ui.entry) + '" data-input="rules:entry">' +
      button({ icon: "plus", label: "Add", type: "submit" }) + "</form></div>"
    );
  }

  function historyCard(s) {
    return (
      '<div class="card">' + UI.cardHead("Change history", "Who changed what, for audit", '<span class="muted">' + icon("history") + "</span>") +
      '<div class="rule-log" data-keep-scroll="rule-log">' +
      (s.ruleLog.length
        ? "<ul>" + s.ruleLog.map(function (l) {
            return '<li><div class="rule-log-line"><span class="strong">' + esc(l.target) + '</span><span class="ink-2">' + esc(l.change) + '</span></div><div class="tiny muted">' + esc(l.actor) + " · " + esc(stamp(l.at)) + "</div></li>";
          }).join("") + "</ul>"
        : '<p class="tiny muted">No changes yet. The rules match the original ruleset.</p>') +
      "</div></div>"
    );
  }

  function render() {
    var s = Store.get();
    var edited = isAnyEdited(s);
    var bt = Insights.backtest(s.cases, s.acronyms, s.ruleConfig);
    var base = Insights.backtest(s.cases, Rules.DEFAULT_ACRONYMS, Rules.DEFAULT_RULE_CONFIG);

    return (
      '<div class="container">' +
      UI.pageHead("Ruleset & Back-test", "The ERQA challenge ruleset as transparent checks. Switch rules on or off, change their category or edit the word lists they use. Changes apply everywhere straight away and are logged.") +
      '<div class="grid grid-4md" data-tour="rules-backtest">' +
      UI.kpi(Object.assign({ label: "Agreement with past decisions", value: bt.agreement.toFixed(0) + "%", sub: bt.n + " historical cases (synthetic)" }, delta(bt.agreement, base.agreement, edited))) +
      UI.kpi(Object.assign({ label: "Challenges caught (recall)", value: bt.recall.toFixed(0) + "%", sub: "<b>" + bt.tp + "</b> of " + (bt.tp + bt.fn) + " analyst challenges flagged" }, delta(bt.recall, base.recall, edited))) +
      UI.kpi(Object.assign({ label: "Flag precision", value: bt.precision.toFixed(0) + "%", sub: "<b>" + bt.fp + "</b> flags the analyst didn&apos;t challenge" }, delta(bt.precision, base.precision, edited))) +
      UI.kpi({ label: "Left to judgment", value: bt.review, sub: edited ? "Was <b>" + base.review + "</b> with the original ruleset" : "Negotiable cases, by design" }) +
      "</div>" +
      '<p class="footnote-left">' + icon("flask") + "<span>" + (edited ? "Changes are compared with the original ruleset. " : "") + 'On real data, this back-test would use the historical <code>Challenge</code> column, and should only include cases closed after the ruleset took effect.</span></p>' +
      '<div class="grid grid-rules">' + matrixCard(s, edited) + '<div class="stack-4">' + tryCard(s) + listsCard(s) + historyCard(s) + "</div></div></div>"
    );
  }

  App.on("input", "rules:try", function (el) {
    ui.tryText[el.getAttribute("data-key")] = el.value;
    App.render();
  });
  App.on("click", "rules:toggle", function (el) {
    var id = el.getAttribute("data-id");
    Store.dispatch({ type: "setRule", id: id, enabled: Store.get().ruleConfig.off.indexOf(id) !== -1 });
  });
  App.on("change", "rules:category", function (el) {
    Store.dispatch({ type: "setRule", id: el.getAttribute("data-id"), category: el.value });
  });
  App.on("click", "rules:reset-all", function () { Store.dispatch({ type: "resetRules" }); });

  App.on("click", "rules:tab", function (el) {
    ui.tab = el.getAttribute("data-key");
    ui.entry = "";
    App.render();
  });
  App.on("input", "rules:entry", function (el) { ui.entry = el.value; });
  App.on("submit", "rules:list-add", function () {
    var v = Rules.cleanListItem(ui.tab, ui.entry);
    ui.entry = "";
    var list = listOf(Store.get(), ui.tab);
    if (v && list.indexOf(v) === -1) Store.dispatch({ type: "setList", key: ui.tab, items: list.concat([v]) });
    else App.render();
  });
  App.on("click", "rules:list-remove", function (el) {
    var item = el.getAttribute("data-item");
    Store.dispatch({ type: "setList", key: ui.tab, items: listOf(Store.get(), ui.tab).filter(function (x) { return x !== item; }) });
  });
  App.on("click", "rules:list-reset", function () {
    Store.dispatch({ type: "setList", key: ui.tab, items: Rules.DEFAULT_LISTS[ui.tab].slice() });
  });

  App.register({ match: function (p) { return p.indexOf("/rules") === 0; }, title: "Ruleset & Back-test", icon: "shield-check", render: render });
})();
