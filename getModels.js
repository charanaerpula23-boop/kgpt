async function run() {
  const resp = await fetch('https://openrouter.ai/api/v1/models');
  const items = await resp.json();
  const freeModels = items.data.filter(m => m.pricing && m.pricing.prompt === "0" && m.pricing.completion === "0");
  console.log(freeModels.slice(0, 30).map(m => "{ id: '" + m.id + "', name: '" + m.name.replace(/'/g, "") + "', provider: 'OpenRouter' },").join('\n'));
}
run();
