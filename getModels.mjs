const https = require('https');
https.get('https://openrouter.ai/api/v1/models', (resp) => {
  let data = '';
  resp.on('data', (chunk) => { data += chunk; });
  resp.on('end', () => {
    const models = JSON.parse(data).data;
    const freeModels = models.filter(m => m.pricing && m.pricing.prompt === "0" && m.pricing.completion === "0");
    console.log(freeModels.slice(0, 15).map(m => "{ id: '" + m.id + "', name: '" + m.name + "', provider: 'OpenRouter' }").join('\n'));
  });
});
