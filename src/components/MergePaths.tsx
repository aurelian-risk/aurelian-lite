// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Scenarios that begin with the same steps and end in different damage, offered to be
// joined into one attack. A proposal with its consequences laid out, never automatic.
import { useMemo, useState } from "react";
import { t as tr, tn } from "../domain/i18n";
import type { EntityRecord, Study, Taxonomy } from "../domain/types";
import { getType, recordTitle } from "../domain/taxonomy";
import { mergeCandidates, mergePlan, type MergePlan } from "../domain/mergepaths";
import { uid, nowISO, useStore } from "../domain/store";
import { Icon, Overlay } from "./ui";

export function MergePaths({ tax, study }: { tax: Taxonomy; study: Study }) {
  const pairs = useMemo(() => mergeCandidates(study, tax), [study, tax]);
  const [plan, setPlan] = useState<MergePlan | null>(null);
  const mergeScenarios = useStore((s) => s.mergeScenarios);
  const name = (e: EntityRecord) => recordTitle(getType(tax, e.type)!, e);
  if (!pairs.length) return null;
  const show = (keep: string, drop: string) => setPlan(mergePlan(study, tax, keep, drop, uid, nowISO()));
  const items = plan && [
    tn("ui.merge.shared", plan.shared.length, "{0} step is the same in both and is kept once.", "{0} steps are the same in both and are kept once."),
    tn("ui.merge.added", plan.add.length, "{0} further step is added to the chain as a branch.", "{0} further steps are added to the chain as a branch."),
    ...(plan.extended.length ? [`${tn("ui.merge.measures", plan.extended.length, "{0} measure now acts on the joined chain:", "{0} measures now act on the joined chain:")} ${plan.extended.map(name).join(", ")}.`] : []),
    tr("ui.merge.retired", "“{0}” goes out of scope with its steps and its treatment decision. Nothing is deleted.").replace("{0}", name(plan.drop)),
    ...(plan.tuned ? [tr("ui.merge.tuned", "Figures you entered by hand in the quantification describe the attack before joining. Review them afterwards.")] : []),
  ];
  return (
    <div className="merge-hint">
      {pairs.map((p) => (
        <div className="merge-row" key={p.keep.id + p.drop.id}>
          <span>{tr("ui.merge.found", "“{0}” and “{1}” begin with the same {2} steps and end in different damage.")
            .replace("{0}", name(p.keep)).replace("{1}", name(p.drop)).replace("{2}", String(p.shared))}</span>
          <button className="btn sm" onClick={() => show(p.keep.id, p.drop.id)}>{tr("ui.merge.open", "Join into one attack …")}</button>
        </div>
      ))}
      {plan && items && (
        <Overlay onClose={() => setPlan(null)}>
          <div className="modal-lg scope-dlg merge-dlg" style={{ maxWidth: 620 }} onMouseDown={(e) => e.stopPropagation()}>
            <div className="modal-lg-head"><h3>{tr("ui.merge.title", "Join into one attack")}</h3></div>
            <div className="modal-lg-body">
              <p>{tr("ui.merge.result", "“{0}” becomes one attack that leads to “{1}” and “{2}”. An attacker who gets through does both.")
                .replace("{0}", name(plan.keep)).replace("{1}", name(plan.events[0])).replace("{2}", name(plan.events[1]))}</p>
              <ul>{items.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
            <div className="modal-lg-foot">
              <button className="btn ghost" onClick={() => show(plan.drop.id, plan.keep.id)}>{tr("ui.merge.swap", "Keep the other one instead")}</button>
              <span className="spacer" />
              <button className="btn ghost" onClick={() => setPlan(null)}>{tr("ui.merge.cancel", "Cancel")}</button>
              <button className="btn primary" onClick={() => {
                mergeScenarios(plan, tr("ui.merge.note", "Joined with “{0}” into one attack.").replace("{0}", name(plan.drop)),
                  tr("ui.merge.note-out", "Now part of “{0}”.").replace("{0}", name(plan.keep)));
                setPlan(null);
              }}><Icon.check /> {tr("ui.merge.apply", "Join")}</button>
            </div>
          </div>
        </Overlay>
      )}
    </div>
  );
}
