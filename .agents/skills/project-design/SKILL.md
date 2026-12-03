---
name: project-design
description: Design rules for the application pages so they look like a finished product, not a prototype. Use when writing or modifying HTML or CSS in the webs/ directory.
---

# Project Design

## Structure

- Semantic HTML.
- A `<header>` containing the application name in an `<h1>`.
- A `<main>` element.
- Each content block is a `<section>` with its own `<h2>`.
- A `<footer>`.
- The `<html>` element carries `lang="ca"`.
- The `<head>` includes `meta charset`, `meta viewport`, and a descriptive `<title>`.

## Styles

- All styles live in `webs/styles.css`. No `style` attributes in HTML and no inline styles set from JavaScript.
- Colours, spacing, and radii are defined once as CSS custom properties on `:root`.
- A single font family (the system font stack) with a base size of 16 px or larger.
- Content is centred with a max-width of 1280 px.
- Each block is a card with a white background, a soft border, and rounded corners on a light-grey page background.

## Tables

- Header row uses `<th>` with `scope="col"`.
- The name of each row is in a `<th>` with `scope="row"`.
- Rows are separated by a thin line with sufficient cell padding.
- Every data cell carries a `data-label` attribute matching its column heading, used on mobile.

## Status badges

- Displayed as badges with text and a soft background colour: green for "Lliurat", amber for "Tard", grey for "Pendent".
- Colour must never be the only cue; the text label is always present.

## Density (at 700 px and above)

- The main table is the centrepiece and must be compact.
- Each row has a single line of content and does not exceed 56 px in height.
- Inside a cell, the status badge and the date sit side by side (never stacked); the date is small text.
- Actions (Edit, Delete) are small text-only buttons with no background or border. On a student row they appear next to the name on the same line.
- A practice column header is narrow: max-width 200 px, title may wrap to two lines (`white-space: normal`), and below it on one small-text line sit the date, the day count, and the actions.
- The student-name column must not exceed 280 px.
- With three practices and the summary columns, the entire table fits without horizontal scrolling at 1280 px.
- The first column is sticky (`position: sticky`) when the table scrolls horizontally.

## Page order

- Table first; forms for adding items at the bottom.

## Controls

- Every clickable element is a `<button>` with visible text.
- Every form field has a `<label>`.
- Delete buttons are visually distinct from other buttons.
- Every action produces visible feedback: the table updates, and on failure an error message appears.

## Accessibility

- AA text contrast.
- Visible focus on interactive elements.
- Nothing depends solely on hover or pointer interaction.

## Mobile (below 700 px)

- The main table stops being a grid and becomes one card per student, using CSS only inside a `@media (max-width: 699px)` query, without changing the HTML.
- `<table>`, `<tbody>`, rows, and cells become `display: block`.
- Each `<tbody>` row is a card with a border, radius, and margin.
- The name cell takes full width at the top of the card with the full readable name (never truncated or hidden) and its actions below or beside it; it is not sticky here.
- Each data cell is one line of the card: on the left the column heading via `data-label` with `::before` and `content: attr(data-label)`; on the right the cell content.
- The label occupies at least half the line width and must not break mid-word (no `word-break: break-all`).
- The table header is also visible: each practice `<th>` is a block with the title, date, and actions stacked vertically, appearing before the cards.
- Other header `<th>` elements (the corner cell and summary columns) are hidden on mobile; only practice headers are shown.
- The footer row is displayed as an additional card.
- The page must never have horizontal scroll at any width from 360 px upward: no element may be wider than the viewport.

## Responsive

- Must look correct from 360 px up to desktop widths.

## Messages

- While loading data, when data cannot be loaded or saved, and when a list is empty, the page must display a clear message in Catalan.
