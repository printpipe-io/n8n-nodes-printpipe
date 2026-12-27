import {
  NodeApiError,
  NodeConnectionTypes,
  NodeOperationError,
  type IDataObject,
  type IExecuteFunctions,
  type ILoadOptionsFunctions,
  type INodeExecutionData,
  type INodeListSearchResult,
  type INodeType,
  type INodeTypeDescription,
  type JsonObject,
} from 'n8n-workflow';
import { apiJson, apiRequest, fileNameFrom } from './api';
import { properties } from './fields';

interface TemplateList {
  templates: Array<IDataObject & { id: string; name: string; disabled: boolean }>;
}

export class PrintPipe implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'PrintPipe',
    name: 'printPipe',
    icon: { light: 'file:../../icons/printpipe.svg', dark: 'file:../../icons/printpipe.dark.svg' },
    group: ['transform'],
    version: 1,
    subtitle: '={{ $parameter["operation"] + ": " + $parameter["resource"] }}',
    description: 'Create PDFs, screenshots and e-invoices from HTML, web pages, templates and JSON',
    defaults: { name: 'PrintPipe' },
    usableAsTool: true,
    inputs: [NodeConnectionTypes.Main],
    outputs: [NodeConnectionTypes.Main],
    credentials: [{ name: 'printPipeApi', required: true }],
    properties,
  };

  methods = {
    listSearch: {
      async searchTemplates(this: ILoadOptionsFunctions, filter = ''): Promise<INodeListSearchResult> {
        const { templates } = await apiJson<TemplateList>(this, { method: 'GET', path: '/v1/templates' });
        return {
          results: templates
            .filter(({ name, disabled }) => !disabled && name.toLowerCase().includes(filter.toLowerCase()))
            .map(({ id, name }) => ({ name, value: id, url: 'https://printpipe.io/app/templates' })),
        };
      },
    },
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const results: INodeExecutionData[] = [];
    for (let i = 0; i < this.getInputData().length; i++) {
      try {
        const made = await run.call(this, i);
        results.push(...made.map((item) => ({ ...item, pairedItem: { item: i } })));
      } catch (error) {
        if (!this.continueOnFail()) {
          throw error instanceof NodeOperationError
            ? error
            : new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i });
        }
        results.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
      }
    }
    return [results];
  }
}

async function run(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
  const resource = this.getNodeParameter('resource', i) as string;
  const operation = this.getNodeParameter('operation', i) as string;
  switch (`${resource}.${operation}`) {
    case 'document.fromHtml':
    case 'document.fromTemplate':
    case 'document.fromUrl':
      return [await generate.call(this, i, documentRequest.call(this, i, operation))];
    case 'invoice.create':
      return [await generate.call(this, i, invoiceRequest.call(this, i))];
    case 'invoice.check': {
      const field = this.getNodeParameter('inputBinaryField', i) as string;
      const body = await this.helpers.getBinaryDataBuffer(i, field);
      const headers = { 'Content-Type': 'application/octet-stream' };
      return [
        { json: await apiJson(this, { method: 'POST', path: '/v1/invoices/check', body, headers }, i) },
      ];
    }
    case 'template.get': {
      const id = this.getNodeParameter('templateId', i, '', { extractValue: true }) as string;
      const path = `/v1/templates/${encodeURIComponent(id)}`;
      const { template } = await apiJson(this, { method: 'GET', path }, i);
      return [{ json: template as IDataObject }];
    }
    case 'template.getAll': {
      const { templates } = await apiJson<TemplateList>(this, { method: 'GET', path: '/v1/templates' }, i);
      const limit = this.getNodeParameter('returnAll', i)
        ? undefined
        : (this.getNodeParameter('limit', i) as number);
      return templates.slice(0, limit).map((json) => ({ json }));
    }
    case 'account.getUsage': {
      const { plan, credits } = await apiJson(this, { method: 'GET', path: '/v1/usage?days=1' }, i);
      return [{ json: { plan: (plan as IDataObject).name, ...(credits as IDataObject) } }];
    }
    default:
      throw new NodeOperationError(this.getNode(), `The operation '${operation}' is not supported`, {
        itemIndex: i,
      });
  }
}

/** Makes the file and returns it as binary data, with its cost. */
async function generate(
  this: IExecuteFunctions,
  i: number,
  request: IDataObject,
): Promise<INodeExecutionData> {
  const field = this.getNodeParameter('outputBinaryField', i) as string;
  const { body, headers } = await apiRequest(
    this,
    { method: 'POST', path: '/v1/generate', body: request },
    i,
  );
  const fileName = fileNameFrom(headers['content-disposition']);
  const mimeType = headers['content-type']?.split(';')[0];
  return {
    json: {
      fileName,
      mimeType,
      fileSize: body.length,
      creditsCharged: Number(headers['x-credits-charged']),
      creditsRemaining: Number(headers['x-credits-remaining']),
    },
    binary: { [field]: await this.helpers.prepareBinaryData(body, fileName, mimeType) },
  };
}

function documentRequest(this: IExecuteFunctions, i: number, operation: string): IDataObject {
  const request: IDataObject = {
    ...withoutEmpty(this.getNodeParameter('options', i, {}) as IDataObject),
    output: this.getNodeParameter('output', i) as string,
  };
  if (operation === 'fromTemplate') {
    request.templateId = this.getNodeParameter('templateId', i, '', { extractValue: true }) as string;
    request.data = jsonParameter.call(this, 'data', 'Data', i);
    return request;
  }
  if (operation === 'fromHtml') {
    request.html = this.getNodeParameter('html', i) as string;
    return request;
  }
  const url = (this.getNodeParameter('url', i) as string).trim();
  // The API takes anything that isn't an address for HTML, and would print it as text.
  if (!/^https?:\/\/[^\s<>]+$/i.test(url)) {
    throw new NodeOperationError(this.getNode(), "'URL' must start with http:// or https://", {
      itemIndex: i,
    });
  }
  return { ...request, html: url };
}

function invoiceRequest(this: IExecuteFunctions, i: number): IDataObject {
  const choice = this.getNodeParameter('invoiceFormat', i) as string;
  const asPdf = choice === 'en16931' || choice === 'xrechnungPdf';
  const { filename, templateId, ...data } = withoutEmpty(
    this.getNodeParameter('invoiceOptions', i, {}) as IDataObject,
  );
  const format = choice === 'xrechnungPdf' ? 'xrechnung' : choice;
  return {
    output: asPdf ? 'pdf' : 'xml',
    invoice: { ...jsonParameter.call(this, 'invoice', 'Invoice', i), format },
    ...(filename ? { filename } : {}),
    ...(asPdf && templateId ? { templateId } : {}),
    ...(asPdf && Object.keys(data).length ? { data } : {}),
  };
}

/** A JSON field: text typed into it, or an object from an expression. */
function jsonParameter(this: IExecuteFunctions, name: string, label: string, i: number): IDataObject {
  let value = this.getNodeParameter(name, i) as unknown;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value || '{}');
    } catch {
      throw new NodeOperationError(this.getNode(), `'${label}' is not valid JSON`, { itemIndex: i });
    }
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new NodeOperationError(this.getNode(), `'${label}' must be a JSON object`, { itemIndex: i });
  }
  return value as IDataObject;
}

/** An option that was added but left empty means the same as one that wasn't. */
const withoutEmpty = (options: IDataObject): IDataObject =>
  Object.fromEntries(Object.entries(options).filter(([, value]) => value !== ''));
