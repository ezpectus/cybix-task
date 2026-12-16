# Automation schemes

This folder contains the visual explanation of the Saltmarrow Kitchens automation.

The main artefact is `saltmarrow-automation-detailed.png`. It is meant for reviewers and client stakeholders who want the whole idea in one picture before reading the code. The editable Mermaid source is kept beside it as `saltmarrow-automation-detailed.mmd`.

![Detailed Saltmarrow automation scheme](saltmarrow-automation-detailed.png)

## Files

| File | Purpose |
|---|---|
| `saltmarrow-automation-detailed.png` | Rendered diagram for reading or sharing. |
| `saltmarrow-automation-detailed.mmd` | Editable Mermaid source for the same diagram. |
| `client-context.md` | Plain-English explanation of the client wishes, confirmed inputs, assumptions and production gaps behind the diagram. |

## How to read the diagram

The colours are deliberate:

- yellow — the client problem and desired outcome;
- blue — source data confirmed during scoping;
- purple — the current n8n prototype flow;
- green — calculation and validation rules;
- red — the manager-facing output;
- grey — the production rollout shape.

The diagram is intentionally detailed. It shows not only the n8n nodes, but also why the automation exists, what data is really available, which client rules are implemented and what has to change before production.

## Editing the scheme

Edit the `.mmd` file, not the PNG. The PNG is only an export. After editing, render it again with Mermaid CLI or export it from a Mermaid-compatible editor, then commit both files together so the picture and source never drift apart.
