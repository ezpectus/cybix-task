# Live demo

Published n8n webhook:

```text
https://ezpectus-cybix.app.n8n.cloud/webhook/saltmarrow-weekly-report
```

Opening the URL runs the workflow and returns the HTML report in a browser.

The client systems are fictional, so the production webhook uses realistic sample exports embedded in the workflow. The importable workflow JSON is in `workflow/saltmarrow-weekly-report.json`.

For the newest generated HTML artifact, see the file uploaded with the submission or build locally:

```bash
npm run build
```

Then open:

```text
dist/saltmarrow-weekly-report.html
```
