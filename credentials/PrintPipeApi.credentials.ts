import type {
  IAuthenticateGeneric,
  Icon,
  ICredentialTestRequest,
  ICredentialType,
  INodeProperties,
} from 'n8n-workflow';

export class PrintPipeApi implements ICredentialType {
  name = 'printPipeApi';

  displayName = 'PrintPipe API';

  icon: Icon = { light: 'file:../icons/printpipe.svg', dark: 'file:../icons/printpipe.dark.svg' };

  documentationUrl = 'https://printpipe.io/docs';

  properties: INodeProperties[] = [
    {
      displayName: 'API Key',
      name: 'apiKey',
      type: 'string',
      typeOptions: { password: true },
      required: true,
      default: '',
      description:
        'Create a free account at printpipe.io, then copy the key from <a href="https://printpipe.io/app/keys" target="_blank">API keys</a>',
    },
  ];

  authenticate: IAuthenticateGeneric = {
    type: 'generic',
    properties: { headers: { 'X-API-Key': '={{$credentials.apiKey}}' } },
  };

  test: ICredentialTestRequest = {
    request: { baseURL: 'https://api.printpipe.io', url: '/v1/usage?days=1' },
  };
}
