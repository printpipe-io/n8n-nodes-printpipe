// Tests of the built node, with n8n and the API replaced by fakes: npm test
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const require = createRequire(import.meta.url);
const { PrintPipe } = require('../dist/nodes/PrintPipe/PrintPipe.node.js');

const file = {
  statusCode: 200,
  headers: {
    'content-type': 'application/pdf',
    'content-disposition': 'attachment; filename="a.pdf"',
    'x-credits-charged': '1',
    'x-credits-remaining': '99',
  },
  body: Buffer.from('%PDF'),
};
const json = (body, statusCode = 200) => ({
  statusCode,
  headers: {},
  body: Buffer.from(JSON.stringify(body)),
});

/** Runs the node once per set of parameters; the API gives `answer` every time. */
async function run(items, answer, { continueOnFail = false } = {}) {
  const requests = [];
  const context = {
    getInputData: () => items.map(() => ({ json: {} })),
    getNode: () => ({ name: 'PrintPipe', type: 'printPipe', typeVersion: 1, parameters: {} }),
    continueOnFail: () => continueOnFail,
    getNodeParameter: (name, i, fallback) => {
      const value = name in items[i] ? items[i][name] : fallback;
      assert.notEqual(value, undefined, `parameter ${name} was read but is not shown`);
      return value;
    },
    helpers: {
      httpRequestWithAuthentication: async (credential, options) => {
        assert.equal(credential, 'printPipeApi');
        requests.push(options);
        return answer;
      },
      getBinaryDataBuffer: async () => Buffer.from('<xml/>'),
      prepareBinaryData: async (data, fileName, mimeType) => ({ data, fileName, mimeType }),
    },
  };
  const [output] = await new PrintPipe().execute.call(context);
  return { output, requests };
}

const html = {
  resource: 'document',
  operation: 'fromHtml',
  html: '<p>Hi</p>',
  output: 'pdf',
  outputBinaryField: 'data',
};
const invoice = {
  resource: 'invoice',
  operation: 'create',
  invoice: '{"number":"1"}',
  invoiceFormat: 'en16931',
  outputBinaryField: 'data',
};

test('HTML: sends the options that were filled in and returns the file', async () => {
  const { output, requests } = await run([{ ...html, options: { format: 'A5', filename: '' } }], file);
  assert.deepEqual(requests[0].body, { html: '<p>Hi</p>', output: 'pdf', format: 'A5' });
  assert.deepEqual(output[0].json, {
    fileName: 'a.pdf',
    mimeType: 'application/pdf',
    fileSize: 4,
    creditsCharged: 1,
    creditsRemaining: 99,
  });
  assert.equal(output[0].binary.data.fileName, 'a.pdf');
  assert.deepEqual(output[0].pairedItem, { item: 0 });
});

test('URL: refuses what is not an address, which the API would print as text', async () => {
  const url = { ...html, operation: 'fromUrl', url: 'example.com' };
  await assert.rejects(run([url], file), /must start with http/);
  const { requests } = await run([{ ...url, url: ' https://example.com ' }], file);
  assert.equal(requests[0].body.html, 'https://example.com');
});

test('template: takes the data as an object or as text', async () => {
  const template = { ...html, operation: 'fromTemplate', templateId: 'abc' };
  for (const data of [{ name: 'Ada' }, '{"name":"Ada"}']) {
    const { requests } = await run([{ ...template, data }], file);
    assert.deepEqual(requests[0].body, { output: 'pdf', templateId: 'abc', data: { name: 'Ada' } });
  }
  await assert.rejects(run([{ ...template, data: '{name' }], file), /'Data' is not valid JSON/);
  await assert.rejects(run([{ ...template, data: '[1]' }], file), /'Data' must be a JSON object/);
});

test('e-invoice: each choice becomes the right format and output', async () => {
  const sent = async (invoiceFormat, invoiceOptions = {}) =>
    (await run([{ ...invoice, invoiceFormat, invoiceOptions }], file)).requests[0].body;
  assert.deepEqual(await sent('en16931', { accent: '#ff0000' }), {
    output: 'pdf',
    invoice: { number: '1', format: 'en16931' },
    data: { accent: '#ff0000' },
  });
  assert.deepEqual(await sent('xrechnungPdf'), {
    output: 'pdf',
    invoice: { number: '1', format: 'xrechnung' },
  });
  // Options left over from a PDF format don't go along with an XML file: the API refuses them.
  assert.deepEqual(await sent('peppol', { accent: '#ff0000', templateId: 'abc' }), {
    output: 'xml',
    invoice: { number: '1', format: 'peppol' },
  });
});

test("a refusal is shown in the API's words", async () => {
  const refusal = json({ errorCode: 30, message: 'No credits left' }, 403);
  await assert.rejects(run([html], refusal), (error) => {
    assert.equal(error.message, 'No credits left');
    assert.equal(error.httpCode, '403');
    assert.equal(error.context.itemIndex, 0);
    return true;
  });
  const { output } = await run([html, html], refusal, { continueOnFail: true });
  assert.deepEqual(
    output.map((item) => item.json.error),
    ['No credits left', 'No credits left'],
  );
  await assert.rejects(run([html], { ...file, statusCode: 502 }), /HTTP status 502/);
});

test('templates: up to the limit, or all', async () => {
  const answer = json({ templates: [{ id: '1' }, { id: '2' }] });
  const getAll = { resource: 'template', operation: 'getAll' };
  assert.equal((await run([{ ...getAll, returnAll: false, limit: 1 }], answer)).output.length, 1);
  assert.equal((await run([{ ...getAll, returnAll: true }], answer)).output.length, 2);
});
