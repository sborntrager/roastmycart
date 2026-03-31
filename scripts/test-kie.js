/**
 * Quick test for Kie.ai API - test different params to diagnose 500 issue
 */
const keyReader = require('../modules/keyReader');

async function main() {
  const key = await keyReader.get('KIE_API_KEY');
  if (!key) {
    console.log('ERROR: KIE_API_KEY not found in DB');
    return;
  }
  console.log('Key found, first 8 chars:', key.slice(0, 8));

  // Test 1: minimal params (no resolution, no output_format)
  console.log('\n--- Test 1: minimal params ---');
  const r1 = await fetch('https://api.kie.ai/api/v1/jobs/createTask', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'nano-banana-2',
      input: { prompt: 'anime character looking shocked in a store', aspect_ratio: '1:1' }
    })
  });
  const d1 = await r1.json();
  console.log('Status:', r1.status, '| Response:', JSON.stringify(d1));

  // Poll for 15 seconds to see if it starts
  if (d1.data && d1.data.taskId) {
    const taskId = d1.data.taskId;
    console.log('Polling taskId:', taskId);
    for (let i = 0; i < 5; i++) {
      await new Promise(r => setTimeout(r, 3000));
      const pr = await fetch(`https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${taskId}`, {
        headers: { 'Authorization': `Bearer ${key}` }
      });
      const pd = await pr.json();
      console.log(`Poll ${i+1}/5: state=${pd.data && pd.data.state} | failMsg=${pd.data && pd.data.failMsg}`);
      if (pd.data && (pd.data.state === 'success' || pd.data.state === 'fail' || pd.data.state === 'failed')) {
        console.log('Final result:', JSON.stringify(pd.data));
        break;
      }
    }
  }
}

main().catch(console.error);
