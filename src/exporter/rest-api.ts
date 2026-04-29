import type { RestApiConfig } from '../shared/types';

export async function testRestApi(config: RestApiConfig): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(`${config.baseUrl}/`, {
      method: 'GET',
      signal: controller.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

export async function saveToVault(
  content: string,
  filePath: string,
  config: RestApiConfig,
): Promise<void> {
  const headers: Record<string, string> = {
    'Content-Type': 'text/markdown',
  };
  if (config.apiKey) {
    headers['Authorization'] = `Bearer ${config.apiKey}`;
  }

  const encodedPath = filePath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const res = await fetch(`${config.baseUrl}/vault/${encodedPath}`, {
      method: 'PUT',
      headers,
      body: content,
      signal: controller.signal,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`REST API error ${res.status}: ${text || res.statusText}`);
    }
  } finally {
    clearTimeout(timeout);
  }
}
