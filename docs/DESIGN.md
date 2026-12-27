# Design and front-end choices

## Idea

Share certificates and banknotes are protected by engraved line patterns called guilloche. SmartWealth uses that
vocabulary: thin engraved lines, high-contrast Bodoni type, ivory paper and plum ink.

## Portfolio fingerprint

One petal per holding. Every visual property comes from a computed result.

| What you see | What it means |
|---|---|
| Angle of a petal | Weight |
| Area of a petal | Share of portfolio risk |
| Dotted circle | Risk equal to weight. A petal beyond it takes more risk than its weight |
| Ochre tone | Same information in color: starts when risk exceeds weight, full at 1.5 times |
| Ripple of the lines | Volatility |
| Threads in the center | Correlation, one thread per 0.1 |

With `r` the inner radius, the outer radius is `R² = r² + k × (risk / weight)`, which makes the area exactly
proportional to risk. A test checks it. A negative risk share is drawn with zero area and stays readable in the table.
Area is hard to compare precisely, so the same figures appear as positions on an axis in the Risk section.

## Scenario lab: the plate

The page is the print; the lab is the engraved plate it comes from. It is dark in both modes.

- **The fingerprint is the control.** Borders between petals are pulled directly. Both fingerprints share one radial scale,
  so areas can be compared.
- **The weave** joins initial weights to scenario weights, thread by thread.
- **The shock chart is the control.** The vertical line is the shock; slopes are the betas.
- **Nature is visible before it is read.** Solid lines for history, dashed for projection, in the lab and in the report.

Every gesture has a keyboard equivalent: handles and the shock line are sliders, and weights can be typed.

## Navigation

A table of contents where each chapter carries its key figure. An engraved thread swells next to the chapter being read or hovered.

## CSS features, and why

| Feature | Use | Without support |
|---|---|---|
| `@layer` | Explicit order between tokens, base, layout, components, charts | Required (2022) |
| Container queries | Components adapt to the space they have, not to the screen | Required (2023) |
| `subgrid` | Indicator columns aligned across rows | Fixed columns |
| `@property` | Fingerprint drawing, matrix color change | No animation |
| `mask`, `clip-path` | Engraved edges, notch showing the current section | Decoration absent |
| `color-mix()` in `oklch` | Matrix scale and risk tone, driven by the data | Plain color, number still shown |
| `:has()` | Focus on one indicator row, key form taking the full width | Both shown |
| View transitions | Period, theme, language, data source | Immediate change |
| Popover API | Explanations, with native focus and Escape handling | Class toggle |

Motion stops with `prefers-reduced-motion`. The fingerprint is drawn once, on arrival.

## Dark mode

It has its own values. In light mode ink is laid on paper: tinted areas and darker lines. In dark mode areas recede
and the lines carry the light. Chart colors were chosen separately for each background and checked for contrast and
color vision deficiency.

## Accessibility

- Holdings can be followed with ordinary buttons, the chart with the arrow keys, the matrix with Tab.
- Values are written next to color. The performance chart has a table view.
- Exclusions, gaps and suspended results are stated in text.

## Structure

`src/analytics` computes, `src/charts` draws SVG, `src/ui` builds the page. Charts only receive results: they compute positions, never indicators.
Fonts are hosted with the site under the SIL Open Font License (`assets/fonts`).
