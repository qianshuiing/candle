const ALLOWED_MODELS = ['gemini-helium', 'gemini-3.5-flash-lite'];

export default async function handler(): Promise<Response> {
  const proc = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process;
  const configured = Boolean(proc?.env?.GEMINI_API_KEY?.trim());
  return new Response(
    JSON.stringify({
      ok: true,
      runtime: 'netlify',
      configured,
      models: ALLOWED_MODELS,
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    }
  );
}
