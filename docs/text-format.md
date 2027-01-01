# Long texts

Descriptions, justifications and the perimeter of a study are plain text with a small
format. The tables, the detail view, the study card and the report show it; the file holds
the text as it was written.

| Written | Shown |
|---|---|
| blank line | a new paragraph |
| line break | a line break |
| `- text` at the start of a line | a bullet; the list may follow a line of text directly |
| `1. text` at the start of a line | a numbered item |
| an indented line under an item | part of that item |
| `**text**` | bold |
| `*text*` | italic |
| `\*`, `\-`, `\\` | the character itself |

Everything else is shown as it stands: headings, tables, links, HTML and underscores have no
meaning. A mark counts only where it hugs the text, so `5 * 3` and `2*3*4` stay as they are.

## In a file

JSON carries a line break as `\n`:

```json
{ "description": "**Role:** runs the ward plan.\n\nReasons:\n- access to the clinical systems\n- no second approval" }
```

YAML reads best as a block:

```yaml
description: |
  **Role:** runs the ward plan.

  Reasons:
  - access to the clinical systems
  - no second approval
```

A backslash is doubled in JSON and in a quoted YAML string: the escaped star `\*` is written
`"\\*"` there.

## In the report

The HTML report shows the format and nothing beyond it. In the Markdown report the text
keeps its paragraphs, lists and emphasis, and characters that Markdown would read otherwise
are escaped.
