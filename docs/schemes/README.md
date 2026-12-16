# Automation schemes

This folder contains the visual explanation of the Saltmarrow Kitchens automation.

There are two diagrams on purpose. The overview is the one to read first: it gives the shape of the automation in under a minute. The detailed scheme is an appendix for checking exact inputs, rules and production consequences. One picture cannot be both complete and easy to read, so the two jobs are split.

## Start here — overview

![Saltmarrow automation overview](saltmarrow-automation-overview.png)

## Reading order

1. Look at the overview PNG.
2. Read [client-context.md](client-context.md) for the client wishes, confirmed inputs, assumptions and production gaps.
3. Open the detailed scheme below only if you want the full end-to-end version.

## Files

| File | Purpose |
|---|---|
| `saltmarrow-automation-overview.png` | Main readable scheme for reviewers and stakeholders. |
| `saltmarrow-automation-overview.mmd` | Editable Mermaid source for the overview. |
| `saltmarrow-automation-detailed.png` | Full detailed appendix. |
| `saltmarrow-automation-detailed.mmd` | Editable Mermaid source for the detailed appendix. |
| `client-context.md` | Plain-English explanation behind the scheme. |

## Detailed end-to-end scheme

<details>
<summary>Open the detailed appendix</summary>

![Detailed Saltmarrow automation scheme](saltmarrow-automation-detailed.png)

</details>

## Colour key

- blue — source data;
- purple — n8n workflow and normalization;
- green — calculations and client rules;
- red — manager-facing report output;
- grey — production delivery;
- yellow — client outcome or client context.

## Editing the schemes

Edit the `.mmd` files, not the PNGs. The PNGs are exports. After editing, render the changed diagram again and commit the `.mmd` source together with the PNG so they do not drift apart.
