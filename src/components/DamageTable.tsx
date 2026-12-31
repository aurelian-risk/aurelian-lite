// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// What one attack does where its chain names several damages: how often each occurs, what
// it costs, and how often an attack does one of them and is kept from the rest.
import { t as tr } from "../domain/i18n";
import type { EntityRecord, Study, Taxonomy } from "../domain/types";
import { getType, recordTitle } from "../domain/taxonomy";
import type { QuantResult } from "../domain/montecarlo";
import { fmtVal } from "./DistInput";

export function DamageTable({ result, tax, study, onOpen }: { result: QuantResult; tax: Taxonomy; study: Study; onOpen: (r: EntityRecord) => void }) {
  const d = result.damages;
  if (!d) return null;
  const pct = (x: number) => `${Math.round(x * 100)} %`;
  return (
    <div className="qt-dmg">
      <div className="qt-shift-lbl">{tr("ui.damages.title", "What one attack does")}</div>
      <table>
        <thead><tr>
          <th>{tr("ui.damages.damage", "Damage")}</th>
          <th className="num">{tr("ui.damages.share", "of successful attacks")}</th>
          <th className="num">{tr("ui.damages.rate", "per year")}</th>
          <th className="num">{tr("ui.damages.loss", "mean annual loss")}</th>
        </tr></thead>
        <tbody>
          {d.items.map((x) => {
            const ev = study.entities.find((e) => e.id === x.id), t = ev && getType(tax, ev.type);
            return (
              <tr key={x.id}>
                <td>{ev && t ? <button type="button" className="linklike" onClick={() => onOpen(ev)}>{recordTitle(t, ev)}</button> : x.id}</td>
                <td className="num mono">{pct(x.share)}</td>
                <td className="num mono">{fmtVal(x.perYear, "rate")}</td>
                <td className="num mono">{fmtVal(x.loss, "money")}</td>
              </tr>
            );
          })}
          <tr className="qt-dmg-follow">
            <td>{tr("ui.damages.follow-on", "Follow-on loss, once per attack")}</td><td /><td />
            <td className="num mono">{fmtVal(d.followOn, "money")}</td>
          </tr>
        </tbody>
      </table>
      {d.items.length > 1 && <p className="hint">{tr("ui.damages.together", "{0} of the successful attacks do every damage listed; {1} are kept from at least one.")
        .replace("{0}", pct(d.all)).replace("{1}", pct(d.partly))}</p>}
    </div>
  );
}
