import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import fs from 'fs';
import dotenv from 'dotenv';

// Local fallback to load keys from .env.example if missing
if (fs.existsSync(path.resolve(process.cwd(), '.env.example'))) {
  const envConfig = dotenv.parse(fs.readFileSync(path.resolve(process.cwd(), '.env.example')));
  for (const k in envConfig) {
    if (!process.env[k]) {
      process.env[k] = envConfig[k];
    }
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Proxy route for OpenRouter API requests
  app.post('/api/chat', async (req, res) => {
    try {
      const { messages, model } = req.body;
      const apiKey1 = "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";
      const apiKey2 = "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";
      let currentApiKey = apiKey1 || apiKey2;

      if (!currentApiKey) {
        return res.status(500).json({ error: 'OPENROUTER_API_KEY is not set in environment variables. Please set it in your Settings.' });
      }

      if (!messages || !Array.isArray(messages)) {
        return res.status(400).json({ error: 'Invalid messages format.' });
      }

      const fetchWithKey = async (key: string) => {
        return fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${key}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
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
        // Fallback to the second key if the first one is rate limited, blocked, or out of credits
        response = await fetchWithKey(apiKey2);
      }

      if (!response.ok) {
        const errorText = await response.text();
        console.error('OpenRouter API Error:', errorText);
        try {
          const errJson = JSON.parse(errorText);
          if (response.status === 429) {
             const rawMessage = errJson.error?.metadata?.raw || errJson.error?.message || 'Rate limit exceeded.';
             return res.status(429).json({ error: `Rate limited: ${rawMessage} (Tip: Try selecting a different free model from the dropdown).` });
          }
          return res.status(response.status).json({ error: errJson.error?.message || `API Error ${response.status}` });
        } catch(e) {
          return res.status(response.status).json({ error: `API Error: ${response.status} - ${errorText}` });
        }
      }

      if (!response.body) {
        return res.status(500).json({ error: 'No response stream from API.' });
      }

      // Relay the SSE stream from OpenRouter directly to the client
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(decoder.decode(value));
      }
      
      res.end();
    } catch (error: any) {
      console.error('Server error casting request:', error);
      res.status(500).json({ error: error.message || 'Internal Server Error' });
    }
  });

  // Vite middleware for development (handles client side routing, HMR context)
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Serve solid static files in production
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
