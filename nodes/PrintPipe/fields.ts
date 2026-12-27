import type { INodeProperties } from 'n8n-workflow';

const PAPER_FORMATS = ['A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'Ledger', 'Legal', 'Letter', 'Tabloid'];

const EXAMPLE_INVOICE = {
  number: 'INV-2026-0042',
  issueDate: '2026-12-31',
  dueDate: '2027-01-14',
  seller: {
    name: 'Example Studio GmbH',
    address: { line1: 'Beispielstraße 2', postcode: '10115', city: 'Berlin', country: 'DE' },
    vatId: 'DE123456789',
  },
  customer: {
    name: 'Acme GmbH',
    address: { line1: 'Marktplatz 1', postcode: '04109', city: 'Leipzig', country: 'DE' },
  },
  items: [{ name: 'Consulting', quantity: 10, unit: 'hour', unitPrice: 120, vatRate: 19 }],
};

const document = (...operation: string[]) => ({ show: { resource: ['document'], operation } });
const allDocuments = document('fromHtml', 'fromTemplate', 'fromUrl');
const invoice = (...operation: string[]) => ({ show: { resource: ['invoice'], operation } });

const operations: INodeProperties[] = [
  {
    displayName: 'Resource',
    name: 'resource',
    type: 'options',
    noDataExpression: true,
    options: [
      { name: 'Account', value: 'account' },
      { name: 'Document', value: 'document' },
      { name: 'E-Invoice', value: 'invoice' },
      { name: 'Template', value: 'template' },
    ],
    default: 'document',
  },
  {
    displayName: 'Operation',
    name: 'operation',
    type: 'options',
    noDataExpression: true,
    displayOptions: { show: { resource: ['document'] } },
    options: [
      {
        name: 'Create From HTML',
        value: 'fromHtml',
        action: 'Create document from HTML',
        description: 'Turn HTML into a PDF or image',
      },
      {
        name: 'Create From Template',
        value: 'fromTemplate',
        action: 'Create document from template',
        description: 'Fill a saved template with data',
      },
      {
        name: 'Create From URL',
        value: 'fromUrl',
        action: 'Create document from URL',
        description: 'Save a public web page as a PDF or image',
      },
    ],
    default: 'fromHtml',
  },
  {
    displayName: 'Operation',
    name: 'operation',
    type: 'options',
    noDataExpression: true,
    displayOptions: { show: { resource: ['invoice'] } },
    options: [
      {
        name: 'Check',
        value: 'check',
        action: 'Check e invoice',
        description: 'Check a Factur-X, ZUGFeRD or XRechnung file and read its data',
      },
      {
        name: 'Create',
        value: 'create',
        action: 'Create e invoice',
        description: 'Create an e-invoice from JSON',
      },
    ],
    default: 'create',
  },
  {
    displayName: 'Operation',
    name: 'operation',
    type: 'options',
    noDataExpression: true,
    displayOptions: { show: { resource: ['template'] } },
    options: [
      { name: 'Get', value: 'get', action: 'Get template', description: 'Get a template with its HTML' },
      { name: 'Get Many', value: 'getAll', action: 'Get many templates', description: 'Get many templates' },
    ],
    default: 'getAll',
  },
  {
    displayName: 'Operation',
    name: 'operation',
    type: 'options',
    noDataExpression: true,
    displayOptions: { show: { resource: ['account'] } },
    options: [
      {
        name: 'Get Usage',
        value: 'getUsage',
        action: 'Get account usage',
        description: 'Get the plan and the credits left this month',
      },
    ],
    default: 'getUsage',
  },
];

const documentFields: INodeProperties[] = [
  {
    displayName: 'HTML',
    name: 'html',
    type: 'string',
    typeOptions: { rows: 8 },
    required: true,
    default: '',
    placeholder: 'e.g. <h1>Hello</h1>',
    displayOptions: document('fromHtml'),
    description: 'The HTML to convert. Images and styles can be linked by their public address.',
  },
  {
    displayName: 'URL',
    name: 'url',
    type: 'string',
    required: true,
    default: '',
    placeholder: 'e.g. https://example.com',
    displayOptions: document('fromUrl'),
    description: 'Address of a public web page',
  },
  {
    displayName: 'Template',
    name: 'templateId',
    type: 'resourceLocator',
    required: true,
    default: { mode: 'list', value: '' },
    displayOptions: {
      show: { resource: ['document', 'template'], operation: ['fromTemplate', 'get'] },
    },
    description: 'A template saved in your PrintPipe dashboard',
    modes: [
      {
        displayName: 'From List',
        name: 'list',
        type: 'list',
        typeOptions: { searchListMethod: 'searchTemplates', searchable: true },
      },
      {
        displayName: 'By ID',
        name: 'id',
        type: 'string',
        placeholder: 'e.g. 3f0c8a52-6f0e-4c1e-9a55-0b1f3c1d2e4a',
      },
    ],
  },
  {
    displayName: 'Data',
    name: 'data',
    type: 'json',
    default: '={{ $json }}',
    displayOptions: document('fromTemplate'),
    description: 'The values for the template, as a JSON object. By default, the whole input item.',
  },
  {
    displayName: 'Output Format',
    name: 'output',
    type: 'options',
    options: [
      { name: 'JPEG', value: 'jpeg' },
      { name: 'PDF', value: 'pdf' },
      { name: 'PNG', value: 'png' },
    ],
    default: 'pdf',
    displayOptions: allDocuments,
  },
];

const invoiceFields: INodeProperties[] = [
  {
    displayName: 'E-invoices need the Plus plan or higher',
    name: 'invoiceNotice',
    type: 'notice',
    default: '',
    displayOptions: { show: { resource: ['invoice'] } },
  },
  {
    displayName: 'Input Binary Field',
    name: 'inputBinaryField',
    type: 'string',
    required: true,
    default: 'data',
    displayOptions: invoice('check'),
    hint: 'The name of the input binary field with the invoice',
    description: 'The PDF or its XML. Files in UBL syntax and ISDOC are not supported.',
  },
  {
    displayName: 'Format',
    name: 'invoiceFormat',
    type: 'options',
    options: [
      {
        name: 'Factur-X / ZUGFeRD (PDF)',
        value: 'en16931',
        description: 'A normal-looking PDF with the data inside',
      },
      { name: 'ISDOC (XML)', value: 'isdoc', description: 'For Czech accounting software' },
      { name: 'Peppol BIS Billing 3.0 (XML)', value: 'peppol', description: 'For your Peppol access point' },
      { name: 'XRechnung (PDF)', value: 'xrechnungPdf', description: 'ZUGFeRD with the XRechnung profile' },
      { name: 'XRechnung (XML)', value: 'xrechnung', description: 'For the German public sector' },
    ],
    default: 'en16931',
    displayOptions: invoice('create'),
  },
  {
    displayName: 'Invoice',
    name: 'invoice',
    type: 'json',
    typeOptions: { rows: 12 },
    required: true,
    default: JSON.stringify(EXAMPLE_INVOICE, null, 2),
    displayOptions: invoice('create'),
    description:
      'Seller, customer and items, with prices without VAT. Totals are worked out for you. <a href="https://printpipe.io/docs/e-invoices" target="_blank">All fields</a>.',
  },
];

const outputField: INodeProperties = {
  displayName: 'Put Output File in Field',
  name: 'outputBinaryField',
  type: 'string',
  required: true,
  default: 'data',
  hint: 'The name of the output binary field to put the file in',
  displayOptions: {
    show: { resource: ['document', 'invoice'], operation: ['fromHtml', 'fromTemplate', 'fromUrl', 'create'] },
  },
};

const pdfOnly = { show: { '/output': ['pdf'] } };
const imageOnly = { show: { '/output': ['png', 'jpeg'] } };

/** Named like the API's parameters, so they are sent as they are. */
const documentOptions: INodeProperties = {
  displayName: 'Options',
  name: 'options',
  type: 'collection',
  placeholder: 'Add option',
  default: {},
  displayOptions: allDocuments,
  options: [
    {
      displayName: 'CSS',
      name: 'css',
      type: 'string',
      typeOptions: { rows: 4 },
      default: '',
      displayOptions: { hide: { '/operation': ['fromUrl'] } },
      description: "Styles added after the document's own",
    },
    {
      displayName: 'File Name',
      name: 'filename',
      type: 'string',
      default: '',
      placeholder: 'e.g. invoice-2026-001',
    },
    {
      displayName: 'Footer HTML',
      name: 'footerTemplate',
      type: 'string',
      typeOptions: { rows: 3 },
      default: '',
      placeholder: 'e.g. <span class="pageNumber"></span> / <span class="totalPages"></span>',
      displayOptions: pdfOnly,
      description: 'Repeated at the bottom of each page, inside the bottom margin. Paid plans.',
    },
    {
      displayName: 'Full Page',
      name: 'fullPage',
      type: 'boolean',
      default: true,
      displayOptions: imageOnly,
      description: 'Whether to capture the whole page instead of only the browser window',
    },
    {
      displayName: 'Header HTML',
      name: 'headerTemplate',
      type: 'string',
      typeOptions: { rows: 3 },
      default: '',
      displayOptions: pdfOnly,
      description: 'Repeated at the top of each page, inside the top margin. Paid plans.',
    },
    {
      displayName: 'Height (Pixels)',
      name: 'height',
      type: 'number',
      typeOptions: { minValue: 1 },
      default: 800,
      description: "Height of the page, or of the browser window for images. For PDFs, set 'Width' too.",
    },
    {
      displayName: 'JPEG Quality',
      name: 'quality',
      type: 'number',
      typeOptions: { minValue: 1, maxValue: 100 },
      default: 80,
      displayOptions: { show: { '/output': ['jpeg'] } },
    },
    {
      displayName: 'Landscape',
      name: 'landscape',
      type: 'boolean',
      default: false,
      displayOptions: pdfOnly,
      description: 'Whether to turn the page on its side',
    },
    {
      displayName: 'Margin Bottom (Pixels)',
      name: 'marginBottom',
      type: 'number',
      typeOptions: { minValue: 0 },
      default: 0,
      displayOptions: pdfOnly,
    },
    {
      displayName: 'Margin Left (Pixels)',
      name: 'marginLeft',
      type: 'number',
      typeOptions: { minValue: 0 },
      default: 0,
      displayOptions: pdfOnly,
    },
    {
      displayName: 'Margin Right (Pixels)',
      name: 'marginRight',
      type: 'number',
      typeOptions: { minValue: 0 },
      default: 0,
      displayOptions: pdfOnly,
    },
    {
      displayName: 'Margin Top (Pixels)',
      name: 'marginTop',
      type: 'number',
      typeOptions: { minValue: 0 },
      default: 0,
      displayOptions: pdfOnly,
    },
    {
      displayName: 'Media Type',
      name: 'media',
      type: 'options',
      options: [
        { name: 'Print', value: 'print' },
        { name: 'Screen', value: 'screen' },
      ],
      default: 'screen',
      description: 'Which CSS styles to use',
    },
    {
      displayName: 'Paper Size',
      name: 'format',
      type: 'options',
      options: PAPER_FORMATS.map((name) => ({ name, value: name })),
      default: 'A4',
      displayOptions: pdfOnly,
    },
    {
      displayName: 'Password',
      name: 'userPassword',
      type: 'string',
      typeOptions: { password: true },
      default: '',
      displayOptions: pdfOnly,
      description: 'Needed to open the PDF. Paid plans.',
    },
    {
      displayName: 'PDF/A',
      name: 'pdfa',
      type: 'boolean',
      default: false,
      displayOptions: pdfOnly,
      description: 'Whether to make a PDF/A-3b file for archiving. Plus plan and up.',
    },
    {
      displayName: 'Print Background',
      name: 'printBackground',
      type: 'boolean',
      default: true,
      description: 'Whether to include background colors and images',
    },
    {
      displayName: 'Scale',
      name: 'scale',
      type: 'number',
      typeOptions: { minValue: 0.1, maxValue: 2, numberPrecision: 2 },
      default: 1,
    },
    {
      displayName: 'Single Page',
      name: 'singlePage',
      type: 'boolean',
      default: false,
      displayOptions: pdfOnly,
      description: 'Whether to make one page as tall as the content. Paid plans.',
    },
    {
      displayName: 'Wait (Seconds)',
      name: 'waitFor',
      type: 'number',
      typeOptions: { minValue: 0, maxValue: 10 },
      default: 0,
      description: 'How long to wait before capturing the page, for content that loads late',
    },
    {
      displayName: 'Width (Pixels)',
      name: 'width',
      type: 'number',
      typeOptions: { minValue: 1 },
      default: 1280,
      description: "Width of the page, or of the browser window for images. For PDFs, set 'Height' too.",
    },
  ],
};

const invoiceOptions: INodeProperties = {
  displayName: 'Options',
  name: 'invoiceOptions',
  type: 'collection',
  placeholder: 'Add option',
  default: {},
  displayOptions: invoice('create'),
  options: [
    {
      displayName: 'Accent Color',
      name: 'accent',
      type: 'color',
      default: '#0f766e',
      displayOptions: { show: { '/invoiceFormat': ['en16931', 'xrechnungPdf'] } },
    },
    { displayName: 'File Name', name: 'filename', type: 'string', default: '' },
    {
      displayName: 'Logo URL',
      name: 'logo',
      type: 'string',
      default: '',
      placeholder: 'e.g. https://example.com/logo.png',
      displayOptions: { show: { '/invoiceFormat': ['en16931', 'xrechnungPdf'] } },
      description: 'Public address of your logo',
    },
    {
      displayName: 'Template ID',
      name: 'templateId',
      type: 'string',
      default: '',
      displayOptions: { show: { '/invoiceFormat': ['en16931', 'xrechnungPdf'] } },
      description: 'Your own invoice template, instead of the built-in design',
    },
  ],
};

const listFields: INodeProperties[] = [
  {
    displayName: 'Return All',
    name: 'returnAll',
    type: 'boolean',
    default: false,
    displayOptions: { show: { resource: ['template'], operation: ['getAll'] } },
    description: 'Whether to return all results or only up to a given limit',
  },
  {
    displayName: 'Limit',
    name: 'limit',
    type: 'number',
    typeOptions: { minValue: 1 },
    default: 50,
    displayOptions: { show: { resource: ['template'], operation: ['getAll'], returnAll: [false] } },
    description: 'Max number of results to return',
  },
];

export const properties: INodeProperties[] = [
  ...operations,
  ...documentFields,
  ...invoiceFields,
  outputField,
  ...listFields,
  documentOptions,
  invoiceOptions,
];
