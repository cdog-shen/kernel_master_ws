import type { ServiceName } from './environment';

export async function sendRequest(input: Request, service: ServiceName): Promise<Response> {
  if (__CLASP_DEMO_MODE__) {
    const { demoFetch } = await import('./demo/fetch');
    return demoFetch(input, service);
  }
  return globalThis.fetch(input);
}
