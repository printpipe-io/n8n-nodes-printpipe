# n8n-nodes-printpipe

An [n8n](https://n8n.io) community node for [printpipe.io](https://printpipe.io): create PDFs, screenshots and e-invoices from HTML, web pages, templates and JSON.

[Installation](#installation) · [Credentials](#credentials) · [Operations](#operations) · [Examples](#examples) · [Resources](#resources)

## Installation

In n8n, open **Settings > Community Nodes > Install** and enter `n8n-nodes-printpipe`. More in the [n8n documentation](https://docs.n8n.io/integrations/community-nodes/installation/).

## Credentials

1. [Create a free printpipe.io account](https://printpipe.io/signup) (100 credits a month; most documents cost one).
2. Copy your API key from **API keys** in the dashboard.
3. In n8n, add a **PrintPipe API** credential and paste the key.

## Operations

| Resource  | Operation            | What it does                                                                                    |
| --------- | -------------------- | ----------------------------------------------------------------------------------------------- |
| Document  | Create From HTML     | Turns HTML into a PDF, PNG or JPEG                                                              |
| Document  | Create From Template | Fills a template from your dashboard with data                                                  |
| Document  | Create From URL      | Saves a public web page as a PDF, PNG or JPEG                                                   |
| E-Invoice | Create               | Makes a Factur-X / ZUGFeRD PDF, or an XRechnung, Peppol or ISDOC file, from JSON                |
| E-Invoice | Check                | Checks a Factur-X, ZUGFeRD or XRechnung file against EN 16931 and returns its data as JSON      |
| Template  | Get, Get Many        | Reads your saved templates                                                                      |
| Account   | Get Usage            | Your plan and the credits left this month                                                       |

Files come out as binary data, ready for the Gmail, Google Drive, S3 or Slack node. The JSON next to them has the file's name, type and size, and the credits it cost. A failed conversion costs nothing.

E-invoices and PDF/A need the Plus plan or higher. Passwords, headers, footers and single-page PDFs come with every paid plan. [Plans](https://printpipe.io/pricing).

## Examples

**Email an invoice for each new order**

1. A trigger with the order, e.g. from Shopify, Stripe or a webhook.
2. **PrintPipe: Create From Template**, with your invoice template. _Data_ is the whole input item unless you change it, so `{{customer}}` in the template is filled with `customer` of the order.
3. **Gmail: Send**, with the binary field `data` as the attachment.

**Read the e-invoices you receive**

1. **Email Trigger (IMAP)** with _Download Attachments_ switched on.
2. **PrintPipe: E-Invoice > Check**, with the attachment's field, e.g. `attachment_0`.
3. An **If** node on `valid`, then your accounting software: `invoice` has the seller, items, VAT, totals and bank account.

**Save a web page every morning**

1. **Schedule Trigger**.
2. **PrintPipe: Create From URL**, with a PNG or PDF as the output.
3. **Google Drive: Upload**.

The node also works as a tool for n8n's AI Agent.

## Resources

- [printpipe.io documentation](https://printpipe.io/docs)
- [How templates work](https://printpipe.io/docs/templates)
- [All fields of an e-invoice](https://printpipe.io/docs/e-invoices)
- [What each error means](https://printpipe.io/docs/errors)

## Compatibility

Tested with n8n 2.50.

## Privacy

printpipe.io keeps no copy of your HTML, data or files: they exist only in memory while they render.

## License

[MIT](LICENSE)
