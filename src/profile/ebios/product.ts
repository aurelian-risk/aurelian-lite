// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Who this build says it is. Product identity in one place, so a sibling product
// built on the same engine changes its name and mark here rather than in the shell.
import type { Product } from "../../domain/types";

import { appearance } from "./appearance";

export const PRODUCT: Product = {
  name: "Aurelian Lite",
  tagline: "Structured cyber risk analysis",
  mark: "Aurelian",
  source: "github.com/aurelian-risk/aurelian-lite",
  language: "en",
  scheme: "light",
  styles: appearance,
  theme: {
    base: {
      editorial: 'Georgia, "Caladea", "Liberation Serif", serif',
      radius: "2px", "radius-sm": "4px", "radius-lg": "8px", "radius-pill": "3px",
      "primary-glow": "transparent",
    },
    light: {
      primary: "#174f61", rule: "#a05d26",
      fg: "#192c39", "fg-muted": "#30414d", "fg-subtle": "#52606a",
      "bg-0": "#f6f5f0", "bg-panel": "#fffefa", "bg-sheet": "#efeee8", "bg-input": "#fffefa",
      border: "#d8d9d4", "border-strong": "#adb6b7", hairline: "#e5e5dd",
    },
    dark: {
      primary: "#efbe76", "primary-fg": "#18232c", rule: "#efbe76",
      fg: "#f6f4ec", "fg-muted": "#ced5d8", "fg-subtle": "#a9b5bc",
      "bg-0": "#101d26", "bg-panel": "#192934", "bg-sheet": "#20323e", "bg-input": "#10202a",
    },
  },
};

export type { Product };
