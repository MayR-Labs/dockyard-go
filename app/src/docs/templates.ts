// Beginnings for a document. Brought over from MD2PDF
import type { DocStyle } from "../shared/docs.ts";

export type Template = {
  id: string;
  name: string;
  what: string;
  style: Partial<DocStyle>;
  markdown: string;
};

export const TEMPLATES: Template[] = [
  {
    id: "report",
    name: "Report",
    what: "Cover, contents, numbered sections and a results table.",
    style: {
      headingFont: "hanken",
      size: 10.5,
      numbered: true,
      heading: "#0b3b54",
      accent: "#0b6a8f",
      cover: true,
      toc: true,
      subtitle: "What we did, what we found and what should happen next",
      header: "{title}",
    },
    markdown: `# Report title

## Summary

Say what you found and what you recommend, in four sentences or fewer. Someone who reads only this part should know what to do.

## Background

Why this work was needed, who asked for it, and what was already known.

## What we did

1. The first step
2. The second step
3. How the results were checked

## Findings

| Measure | Before | After | Change |
| --- | ---: | ---: | ---: |
| First measure | 120 | 150 | +25% |
| Second measure | 80 | 76 | −5% |

The figures above are examples. Explain the one that matters most here.

> [!IMPORTANT]
> Put the finding nobody should miss in a box like this.

## Recommendations

- [ ] First action, with who does it and by when
- [ ] Second action

## Limits

What you couldn't check, and how much it matters.[^1]

[^1]: Footnotes are good for sources.
`,
  },
  {
    id: "proposal",
    name: "Project proposal",
    what: "Scope, timeline and price for a client to approve.",
    style: {
      font: "inter",
      headingFont: "inter",
      size: 10,
      leading: 1.6,
      accent: "#2556c4",
      cover: true,
      subtitle: "Proposal for [client name]",
      footer: "{title}",
      pageNumbers: "right",
    },
    markdown: `# Project name

## The problem

What the client has now, and what it costs them. Use their own words where you can.

## What we'll do

Describe the result first, then the work.

### Included

- First deliverable
- Second deliverable
- Two rounds of changes

### Not included

- Anything people might assume is covered but isn't

## Timeline

| Stage | What you get | When |
| --- | --- | --- |
| 1. Plan | Agreed scope | Week 1 |
| 2. Build | First version | Week 4 |
| 3. Finish | Final version | Week 6 |

## Price

| Item | Amount |
| --- | ---: |
| Stage 1 | ₦0 |
| Stage 2 | ₦0 |
| Stage 3 | ₦0 |
| **Total** | **₦0** |

Half is due before work starts, and half when it's finished. This price holds for 30 days.

## Agreement

Signed for the client: ______________________  Date: ____________

Signed for us: ______________________  Date: ____________
`,
  },
  {
    id: "cv",
    name: "CV",
    what: "A plain one-page CV that hiring software can read.",
    style: {
      font: "atkinson",
      headingFont: "atkinson",
      size: 10,
      leading: 1.4,
      margin: 18,
      pageNumbers: "none",
      accent: "#0c6485",
    },
    markdown: `# Your Name

Job title · City · [you@example.com](mailto:you@example.com) · 0800 000 0000

Two sentences: what you do, how long you've done it, and what you want to do next.

## Experience

### Job title, Company

*January 2023 to now*

- Something you did, and the result in numbers
- Something you led, fixed or built

### Earlier job title, Company

*June 2020 to December 2022*

- The result you're proudest of from this job

## Education

**Course, University**, 2020

## Skills

Skill one, skill two, skill three, skill four
`,
  },
  {
    id: "meeting-notes",
    name: "Meeting notes",
    what: "Decisions and actions first, discussion after.",
    style: { font: "inter", headingFont: "inter", size: 10, leading: 1.55 },
    markdown: `# Meeting name

**Date:** 1 January 2027
**Present:** Name, Name, Name
**Away:** Name

## Decided

- The first decision
- The second decision

## To do

- [ ] Action, **name**, due date
- [ ] Action, **name**, due date

## Discussed

### First topic

What was said that people will need later.

### Second topic

Points raised, and anything left open.

## Next meeting

Date, time and place.
`.replace(/^(\*\*(?:Date|Present).*)$/gm, "$1  "),
  },
  {
    id: "lab-report",
    name: "Lab report",
    what: "Equations, results and a chemical reaction, set for a lecturer.",
    style: {
      font: "garamond",
      headingFont: "garamond",
      size: 12,
      leading: 1.45,
      justify: true,
      numbered: true,
      accent: "#7a1f2b",
    },
    markdown: `# Finding the concentration of an acid by titration

Your name, matriculation number, course code

## Aim

To find the concentration of hydrochloric acid using sodium hydroxide of known concentration.

## Theory

The acid and the base react one to one:

$$
\\ce{HCl + NaOH -> NaCl + H2O}
$$

so at the end point

$$
C_a = \\frac{C_b V_b}{V_a}
$$

where $C$ is concentration in $\\text{mol/dm}^3$ and $V$ is volume in $\\text{cm}^3$.

## Method

1. Measure 25.0 cm³ of the acid into a conical flask.
2. Add two drops of indicator.
3. Add the base from a burette until the colour just changes.
4. Repeat until two results agree within 0.1 cm³.

## Results

| Run | Start (cm³) | End (cm³) | Used (cm³) |
| --- | ---: | ---: | ---: |
| 1 | 0.00 | 24.10 | 24.10 |
| 2 | 0.00 | 24.00 | 24.00 |

## Discussion

Compare your result with the expected one, and say where the error came from.

## Conclusion

The concentration of the acid was …
`,
  },
  {
    id: "letter",
    name: "Formal letter",
    what: "Addresses, subject line and sign-off in the usual order.",
    style: {
      font: "times",
      headingFont: "times",
      size: 12,
      leading: 1.4,
      margin: 25,
      pageNumbers: "none",
    },
    markdown: `Your address\\
City, State

1 January 2027

The Manager\\
Company name\\
Their address

Dear Sir or Madam,

**SUBJECT OF THE LETTER**

Say why you're writing in the first sentence.

Give the details they need to act: dates, reference numbers and amounts.

Say what you'd like to happen, and by when.

Yours faithfully,

&nbsp;

Your name
`,
  },
  {
    id: "invoice",
    name: "Invoice",
    what: "What was done, what it costs and how to pay.",
    style: {
      font: "inter",
      headingFont: "inter",
      size: 10,
      pageNumbers: "none",
      accent: "#1f7a4d",
    },
    markdown: `# Invoice

| From | To |
| --- | --- |
| Your name or business | Client name |
| Your address | Client address |

**Invoice number:** 001\\
**Date:** 1 January 2027\\
**Due:** 15 January 2027

| Description | Quantity | Price | Amount |
| --- | ---: | ---: | ---: |
| First item | 1 | ₦0 | ₦0 |
| Second item | 1 | ₦0 | ₦0 |
| | | **Total** | **₦0** |

## How to pay

Bank name, account name and account number.

Thank you.
`,
  },
  {
    id: "readme",
    name: "Project README",
    what: "What it does, how to run it and how to help.",
    style: { font: "inter", headingFont: "inter", size: 10, leading: 1.6 },
    markdown: `# Project name

One sentence on what it does and who it's for.

## Get started

\`\`\`bash
npm install
npm start
\`\`\`

## How it works

\`\`\`mermaid
flowchart LR
  Browser --> Server --> Database
\`\`\`

## Settings

| Name | What it does | Default |
| --- | --- | --- |
| \`PORT\` | Where the server listens | \`3000\` |

> [!TIP]
> Put the thing that trips everyone up here.

## Helping

1. Open an issue first for anything big.
2. Run the tests before you send a change.

## Licence

MIT
`,
  },
];
