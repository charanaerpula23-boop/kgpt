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
    const apiKey = process.env.OPENROUTER_API_KEY;

    if (!apiKey) {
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

    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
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
