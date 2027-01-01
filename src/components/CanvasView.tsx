// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
import type { Study, Taxonomy } from "../domain/types";
import { FlowFocus } from "./FlowFocus";

export function CanvasView({ tax, study, onGoto }: { tax: Taxonomy; study: Study; onGoto: (group: string, id: string) => void }) {
  return <FlowFocus key={study.id} tax={tax} study={study} onGoto={onGoto} />;
}
