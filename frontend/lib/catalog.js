import 'server-only';

export async function getCatalog(kind, filters) {
  const base = process.env.BACKEND_URL || (process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:4000' : '');
  if (!base) return null;
  try {
    const url = new URL(`/api/${kind}`, base);
    for (const [key, value] of Object.entries(filters)) {
      if (typeof value === 'string' && value.length <= 100) url.searchParams.set(key, value);
    }
    const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(10000) });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}
