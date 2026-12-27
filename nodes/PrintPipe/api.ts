import {
  NodeApiError,
  type IDataObject,
  type IExecuteFunctions,
  type IHttpRequestOptions,
  type ILoadOptionsFunctions,
  type JsonObject,
} from 'n8n-workflow';

const BASE_URL = 'https://api.printpipe.io';
/** A place in the queue and a slow page can take two minutes together. */
const TIMEOUT_MS = 150_000;

interface ApiResponse {
  statusCode: number;
  headers: Record<string, string | undefined>;
  body: Buffer;
}

/** Sends a request and returns the answer's bytes. What the API refuses is thrown in its own words. */
export async function apiRequest(
  context: IExecuteFunctions | ILoadOptionsFunctions,
  options: Pick<IHttpRequestOptions, 'method' | 'body' | 'headers'> & { path: string },
  itemIndex?: number,
): Promise<ApiResponse> {
  const { path, ...rest } = options;
  const response = (await context.helpers.httpRequestWithAuthentication.call(context, 'printPipeApi', {
    ...rest,
    url: BASE_URL + path,
    encoding: 'arraybuffer',
    returnFullResponse: true,
    ignoreHttpStatusErrors: true,
    timeout: TIMEOUT_MS,
  })) as ApiResponse;
  const body = Buffer.from(response.body);
  if (response.statusCode < 400) return { ...response, body };

  const answer = parse(body);
  throw new NodeApiError(context.getNode(), (answer ?? {}) as JsonObject, {
    message: (answer?.message as string) ?? `PrintPipe answered with HTTP status ${response.statusCode}`,
    description: 'What each answer means: https://printpipe.io/docs/errors',
    httpCode: String(response.statusCode),
    itemIndex,
  });
}

export async function apiJson<T = IDataObject>(...args: Parameters<typeof apiRequest>): Promise<T> {
  const { body } = await apiRequest(...args);
  return JSON.parse(body.toString('utf8')) as T;
}

function parse(body: Buffer): IDataObject | undefined {
  try {
    return JSON.parse(body.toString('utf8')) as IDataObject;
  } catch {
    // An answer from a proxy on the way, not from the API.
    return undefined;
  }
}

/** The file name in a Content-Disposition header. */
export function fileNameFrom(disposition = ''): string {
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(disposition)?.[1];
  if (encoded) return decodeURIComponent(encoded);
  return /filename="([^"]+)"/i.exec(disposition)?.[1] ?? 'document';
}
