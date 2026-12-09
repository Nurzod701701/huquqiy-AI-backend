"use strict";
// Per-type claim questions: every supported type has its own form, labour
// wording never leaks into other claims, required checks follow show-if rules.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const cf = require("../claim-forms");
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function supportedTypes() {
  const src = fs.readFileSync(path.join(__dirname, "..", "server.js"), "utf8");
  const i = src.indexOf("const DOCUMENT_TYPES = ["), j = src.indexOf("];", i);
  const ids = [...src.slice(i, j).matchAll(/id:\s*"([a-z_]+)"/g)].map(m => m[1]);
  return ids.filter(id => !/^(economic_|administrative_)/.test(id));
}

test("every supported claim type has its own question set", () => {
  const types = supportedTypes();
  assert.ok(types.length >= 21);
  for (const t of types) assert.ok(cf.formFor(t), "form for " + t);
  for (const t of Object.keys(cf.FORMS)) assert.ok(types.includes(t), "no orphan form " + t);
});

test("field definitions are well formed in three languages", () => {
  for (const [type, def] of Object.entries(cf.FORMS)) {
    const names = def.fields.map(f => f.name);
    assert.equal(new Set(names).size, names.length, type + " duplicate field");
    for (const f of def.fields) {
      assert.match(f.name, /^[a-z][a-z0-9_]{0,40}$/);
      for (const l of ["uz", "ru", "en"]) assert.ok(f.label[l], type + "." + f.name + " label " + l);
      if (f.showIf) assert.ok(names.includes(f.showIf[0]), type + "." + f.name + " showIf target");
      if (f.kind === "select") assert.ok(f.options.length >= 2);
    }
    assert.ok(def.attachments.length >= 2, type + " attachments");
    assert.ok(def.request && def.evidence, type + " examples");
  }
});

test("labour wording appears only in labour claims", () => {
  const labour = /mehnat shartnomasi|\bish haqi\b|ish beruvchi|bo‘shatish/i;
  for (const type of Object.keys(cf.FORMS)) {
    const html = cf.renderFields(type, "uz", esc) + cf.renderAttachments(type, "uz", esc) + cf.t(cf.FORMS[type].request, "uz") + cf.t(cf.FORMS[type].evidence[0], "uz");
    if (type.startsWith("employment_")) assert.match(html, /Ish beruvchining to‘liq nomi/);
    else assert.doesNotMatch(html, labour, type + " must not show labour questions");
  }
});

test("labour claims: no state-duty receipt in attachments, deadline shown for reinstatement", () => {
  for (const type of ["employment_reinstatement_claim", "employment_wage_claim", "employment_compensation_claim", "employment_general_claim"]) {
    assert.equal(cf.FORMS[type].feeExempt, true);
    assert.doesNotMatch(cf.renderAttachments(type, "uz", esc), /Davlat boji to‘langanligini/);
  }
  assert.match(cf.renderFields("employment_reinstatement_claim", "uz", esc), /uch oy ichida beriladi \(MK 560-modda\)/);
  assert.match(cf.renderAttachments("debt_recovery_claim", "uz", esc), /Davlat boji to‘langanligini/);
});

test("required checks respect show-if conditions and the mandatory pre-trial step", () => {
  const base = { employer_name: "X", position: "Y", dismissal_order: "1", dismissal_basis: "MK 161", order_received_date: "2026-01-01", dismissal_violation: "z", ask_forced_absence: "no" };
  assert.deepEqual(cf.missingRequired("employment_reinstatement_claim", base), []);
  assert.ok(cf.missingRequired("employment_reinstatement_claim", { ...base, dismissal_order: "" }).some(x => /buyrug‘i/.test(x)));
  // divorce: children details are optional; dependent property list only when asked
  assert.deepEqual(cf.missingRequired("divorce_claim", { marriage_date: "2015-05-12", marriage_registry: "FHDYO", minor_children: "no", divorce_reason: "r" }), []);
  const term = { contract_details: "c", termination_type: "terminate", termination_ground: "breach", ground_details: "g" };
  assert.ok(cf.missingRequired("contract_termination_claim", term).length === 1, "FK 384 proposal is required");
  assert.deepEqual(cf.missingRequired("contract_termination_claim", { ...term, pretrial: "2026-01-10 yuborildi" }), []);
});

test("dependent questions start hidden and are toggled with display (site CSS overrides [hidden])", () => {
  const html = cf.renderFields("divorce_claim", "uz", esc);
  assert.match(html, /data-show-if="minor_children" data-show-value="yes" style="display:none"/);
  assert.match(html, /box\.style\.display=on\?'':'none'/);
});

test("labels reach the AI with the answers", () => {
  assert.equal(cf.labelFor("employment_reinstatement_claim", "dismissal_order"), "Bo‘shatish buyrug‘i: sanasi va raqami");
  assert.equal(cf.labelFor("divorce_claim", "claimant_contact"), "Da’vogarning yashash manzili va aloqa ma’lumotlari");
  assert.equal(cf.labelFor("divorce_claim", "attachments"), "Da’vogar belgilagan ilovalar");
});
