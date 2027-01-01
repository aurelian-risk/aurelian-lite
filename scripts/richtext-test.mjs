// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// The format of the long text fields: what it reads, and what it leaves alone.
// Run: npm run test:richtext
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const { parseRichText, richTextHtml, richTextMarkdown } = await import(pathToFileURL(process.env.MOD).href);
let n = 0;
const html = (what, text, want) => { assert.equal(richTextHtml(text), want, what); n++; };
const md = (what, text, want) => { assert.equal(richTextMarkdown(text), want, what); n++; };

html("empty", " \n\n ", "");
html("one line", "Plain text.", "<p>Plain text.</p>");
html("paragraphs", "One.\n\n\nTwo.", "<p>One.</p><p>Two.</p>");
html("a break stays a break", "One.\nTwo.", "<p>One.<br>Two.</p>");
html("\\r\\n and \\r", "One.\r\nTwo.\r\r- a\r\n- b", "<p>One.<br>Two.</p><ul><li>a</li><li>b</li></ul>");

html("a list directly under a line", "Reasons:\n- a\n- b", "<p>Reasons:</p><ul><li>a</li><li>b</li></ul>");
html("a blank line does not split a list", "- a\n\n- b", "<ul><li>a</li><li>b</li></ul>");
html("an indented line belongs to its item", "- a\n  more\n- b", "<ul><li>a<br>more</li><li>b</li></ul>");
html("a line at the margin ends the list", "- a\nText", "<ul><li>a</li></ul><p>Text</p>");
html("numbers", "1. a\n2. b", "<ol><li>a</li><li>b</li></ol>");
html("numbers keep their start", "3. c\n4. d", '<ol start="3"><li>c</li><li>d</li></ol>');
html("a year is no item", "2026. was a year", "<p>2026. was a year</p>");
html("a dash without a space is text", "-5 °C\n– dash", "<p>-5 °C<br>– dash</p>");

html("bold and italic", "**Role:** the *only* one", "<p><strong>Role:</strong> the <em>only</em> one</p>");
html("nested", "**a *b* c** and *d **e***", "<p><strong>a <em>b</em> c</strong> and <em>d <strong>e</strong></em></p>");
html("both at once", "***x***", "<p><strong><em>x</em></strong></p>");
html("next to punctuation", "(**a**), *b*.", "<p>(<strong>a</strong>), <em>b</em>.</p>");
for (const s of ["2*3*4", "5 * 3 * 2", "**open", "*open", "a ** b", "****", "* a", "*", "**"])
  html(`literal: ${s}`, s, `<p>${s}</p>`);
html("emphasis does not cross a line", "*a\nb*", "<p>*a<br>b*</p>");

html("escapes", "\\*a\\* \\\\ x\n\\- no item", "<p>*a* \\ x<br>- no item</p>");
html("a path keeps its backslashes", "C:\\Data\\new", "<p>C:\\Data\\new</p>");
html("an escaped mark does not close", "*a\\*b*", "<p><em>a*b</em></p>");

html("everything else is literal", "# x\n| a | b |\n---\n_x_ `y` [z](http://a) ~~q~~",
  "<p># x<br>| a | b |<br>---<br>_x_ `y` [z](http://a) ~~q~~</p>");
html("no HTML", "<script>alert(1)</script>\n<img src=x onerror=\"a\"> & <b>", 
  "<p>&lt;script&gt;alert(1)&lt;/script&gt;<br>&lt;img src=x onerror=&quot;a&quot;&gt; &amp; &lt;b&gt;</p>");
html("no HTML inside emphasis", "- **<i>a</i>**", "<ul><li><strong>&lt;i&gt;a&lt;/i&gt;</strong></li></ul>");

md("Markdown keeps the structure", "Intro\nline\n\n- **a**\n- b\n\n2. c\n3. d", "Intro  \nline\n\n* **a**\n* b\n\n2. c\n3. d");
md("...and takes the rest literally", "# x\n---\n> q\n+ p\n1) o\n===\n| a |\n<b>\nasset_id _x_",
  "\\# x  \n\\---  \n\\> q  \n\\+ p  \n1\\) o  \n\\===  \n\\| a \\|  \n\\<b>  \nasset_id \\_x\\_");
md("a literal star and dash", "\\*a\\*\n\\- b\nC:\\Data", "\\*a\\*  \n\\- b  \nC:\\Data");

// A long run of marks must not cost more than reading it.
const t = Date.now();
parseRichText("*a ".repeat(4000)); parseRichText("**".repeat(20000)); parseRichText("*a **b ".repeat(3000));
assert(Date.now() - t < 3000, `pathological input took ${Date.now() - t} ms`); n++;
console.log(`${n}/${n} checks passed`);
