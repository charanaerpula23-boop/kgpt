export const config = {
  runtime: 'edge',
};

export default async function handler(req: Request) {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { 
      status: 405, 
      headers: { 'Content-Type': 'application/json' } 
    });
  }

  try {
    const { messages, model } = await req.json();
    const apiKey1 = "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";
    const apiKey2 = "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";
    let currentApiKey = apiKey1 || apiKey2;

    if (!currentApiKey) {
      return new Response(
        JSON.stringify({ error: 'OPENROUTER_API_KEY is not set in environment variables. Please set it in your Settings.' }), 
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (!messages || !Array.isArray(messages)) {
      return new Response(
        JSON.stringify({ error: 'Invalid messages format.' }), 
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const fetchWithKey = async (key: string) => {
      return fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${key}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.APP_URL || 'https://vercel.app',
          'X-Title': 'OpenRouter Demo Chat',
        },
        body: JSON.stringify({
          model,
          messages,
          stream: true,
        }),
      });
    };

    let response = await fetchWithKey(currentApiKey);

    if (!response.ok && currentApiKey === apiKey1 && apiKey2) {
      // Fallback to the second key if the first one is rate limited or fails
      response = await fetchWithKey(apiKey2);
    }

    if (!response.ok) {
      const errorText = await response.text();
      try {
        const errJson = JSON.parse(errorText);
        if (response.status === 429) {
           const rawMessage = errJson.error?.metadata?.raw || errJson.error?.message || 'Rate limit exceeded.';
           return new Response(
             JSON.stringify({ error: `Rate limited: ${rawMessage} (Tip: Try selecting a different free model from the dropdown).` }),
             { status: 429, headers: { 'Content-Type': 'application/json' } }
           );
        }
        return new Response(
          JSON.stringify({ error: errJson.error?.message || `API Error ${response.status}` }), 
          { status: response.status, headers: { 'Content-Type': 'application/json' } }
        );
      } catch(e) {
        return new Response(
          JSON.stringify({ error: `API Error: ${response.status} - ${errorText}` }), 
          { status: response.status, headers: { 'Content-Type': 'application/json' } }
        );
      }
    }

    return new Response(response.body, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });

  } catch (error: any) {
    return new Response(
      JSON.stringify({ error: error.message || 'Internal Server Error' }), 
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
