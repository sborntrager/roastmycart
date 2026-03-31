/**
 * Meme generator — creates shareable meme images via Kie.ai Nano Banana 2.
 * In: roast text + product → Out: meme image URL (R2 or Kie.ai fallback)
 *
 * Pipeline:
 *   1. condense roast → punchy top/bottom meme text
 *   2. extractTheme  → pick character + freestyle scene/costume/mood (OpenAI)
 *   3. buildPrompt   → character base desc + dynamic scene + meme text overlay
 *   4. submitTask    → Kie.ai Nano Banana 2 generates anime scene
 *   5. pollUntilDone → wait for image
 *   6. uploadToR2    → persist image
 */
const { getClient } = require('../openaiClient');
const keyReader = require('../keyReader');
const { getCharacter, getCharacterSummaryForPrompt } = require('../characters');

const KIE_BASE = 'https://api.kie.ai/api/v1';
const POLL_INTERVAL_MS = 3000;
const POLL_MAX_ATTEMPTS = 25;
const POLL_INITIAL_DELAY_MS = 5000; // Give Kie.ai time to start processing
// Total max time: 5 + (25×3) = 80s, safely within Render's 90s HTTP timeout

// ---------------------------------------------------------------------------
// Step 1: Condense roast into punchy top/bottom meme text
// ---------------------------------------------------------------------------

/**
 * Use OpenAI to extract punchy top/bottom meme text from the full roast.
 * Returns { topText, bottomText } — each 1-2 lines max.
 */
async function condenseMemeText(roastText, product) {
  let client;
  try {
    client = await getClient();
  } catch (_) {
    const productName = (product.name && product.name !== 'Unknown Product') ? product.name.toUpperCase() : 'THIS PRODUCT';
    const price = product.price ? ` (${product.price})` : '';
    return { topText: `${productName}${price}`, bottomText: roastText.split(/[.!?]/)[0].trim().slice(0, 80).toUpperCase() };
  }

  const productName = (product.name && product.name !== 'Unknown Product') ? product.name : 'this product';
  const price = product.price ? ` (${product.price})` : '';

  const systemPrompt = `You are a meme text writer. Given a product roast, extract the perfect classic internet meme top/bottom text.

Rules:
- TOP TEXT: 1 short line — product name + price + setup (e.g. "WHEN YOU'RE ABOUT TO DROP $549 ON AIRPODS MAX")
- BOTTOM TEXT: 1-2 lines MAX — the funniest punchline or savage observation from the roast
- ALL CAPS only
- Maximum 60 characters per line
- Be punchy, savage, meme-worthy — think viral Twitter post

Output JSON only: { "topText": "...", "bottomText": "..." }`;

  const userMsg = `Product: ${productName}${price}
Roast: ${roastText}

Extract the best top/bottom meme text. JSON only.`;

  try {
    const response = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMsg },
      ],
      max_tokens: 120,
      temperature: 0.8,
      response_format: { type: 'json_object' },
    });

    const parsed = JSON.parse(response.choices[0].message.content);
    const topText = (parsed.topText || '').trim().slice(0, 80);
    const bottomText = (parsed.bottomText || '').trim().slice(0, 120);
    console.log('[Meme] Condensed text — TOP:', topText, '| BOTTOM:', bottomText);
    return { topText, bottomText };
  } catch (err) {
    console.error('[Meme] Condense step failed, using fallback:', err.message);
    const productNameUp = productName.toUpperCase();
    const topText = `${productNameUp}${price.toUpperCase()}`;
    const bottomText = roastText.split(/[.!?]/)[0].trim().slice(0, 80).toUpperCase();
    return { topText, bottomText };
  }
}

// ---------------------------------------------------------------------------
// Step 2: Extract theme — pick character + freestyle scene/costume/mood
// ---------------------------------------------------------------------------

/**
 * Analyzes roast text and returns structured JSON for dynamic scene generation.
 * Returns { character, theme, costume, scene, mood }
 *
 * If preselectedCharacter is provided (from roastEngine), that character is used
 * and OpenAI only designs the scene/costume/mood — no character selection step.
 *
 * PG-13 guardrails enforced in system prompt.
 */
async function extractTheme(roastText, product, preselectedCharacter) {
  const VALID_CHARACTERS = ['kai', 'zara', 'sven', 'diego', 'priya'];
  const forcedChar = preselectedCharacter && VALID_CHARACTERS.includes(preselectedCharacter.toLowerCase())
    ? preselectedCharacter.toLowerCase()
    : null;

  let client;
  try {
    client = await getClient();
  } catch (_) {
    return {
      character: forcedChar || 'kai',
      theme: 'online shopping chaos',
      costume: 'default streetwear',
      scene: 'sitting at a cluttered desk covered in empty shopping boxes, laptop glowing',
      mood: 'chaotic disbelief',
    };
  }

  let systemPrompt;

  if (forcedChar) {
    // Character is pre-selected by the roast engine — only design the scene
    const characterSummary = getCharacterSummaryForPrompt();
    systemPrompt = `You are a creative director for an anime meme generator. The character has already been chosen: "${forcedChar}". Design a dynamic scene for them.

## Characters (for reference)
${characterSummary}

## Your Job
Return a JSON object with these fields:
- "character": must be "${forcedChar}" (already chosen)
- "theme": short phrase for the overall vibe (e.g. "tech bro regret", "wellness scam", "Amazon impulse spiral")
- "costume": what ${forcedChar} is wearing in THIS scene (can differ from base outfit — match the scene context)
- "scene": a specific, vivid setting where ${forcedChar} is reacting (e.g. "standing in front of an enormous pile of unopened Amazon boxes, one hand on hip", "sitting at a cafe table looking at a receipt with mild horror")
- "mood": ${forcedChar}'s expression/energy in this scene (e.g. "stunned silence", "slow nodding of disapproval", "barely-concealed glee at your mistake")

## Rules
- Character is LOCKED to "${forcedChar}" — do not change it
- Make scene and costume SPECIFIC and VISUAL — this goes into an image prompt
- Vary the setting and pose — no two memes should look the same
- PG-13 ONLY: no nudity, no violence or weapons, no religious imagery, no real people or political figures, no explicitly sexual content. Saturday morning anime tone.
- Characters are NOT frozen in reference poses — they should be in natural, varied stances

Output JSON only: { "character": "${forcedChar}", "theme": "...", "costume": "...", "scene": "...", "mood": "..." }`;
  } else {
    // No character pre-selected — let OpenAI pick based on roast tone
    const characterSummary = getCharacterSummaryForPrompt();
    systemPrompt = `You are a creative director for an anime meme generator. Given a product roast, choose the best character and design a dynamic scene.

## Characters
${characterSummary}

## Your Job
Return a JSON object with these fields:
- "character": one of "kai", "zara", "sven", "diego", "priya" — pick who fits the roast TONE best
- "theme": short phrase for the overall vibe (e.g. "tech bro regret", "wellness scam", "Amazon impulse spiral")
- "costume": what the character is wearing in THIS scene (can differ from base outfit — match the scene context)
- "scene": a specific, vivid setting where the character is reacting (e.g. "standing in front of an enormous pile of unopened Amazon boxes, one hand on hip", "sitting at a cafe table looking at a receipt with mild horror")
- "mood": character's expression/energy in this scene (e.g. "stunned silence", "slow nodding of disapproval", "barely-concealed glee at your mistake")

## Rules
- Pick the character whose PERSONALITY matches the roast tone — don't just rotate
- Make scene and costume SPECIFIC and VISUAL — this goes into an image prompt
- Vary the setting and pose — no two memes should look the same
- PG-13 ONLY: no nudity, no violence or weapons, no religious imagery, no real people or political figures, no explicitly sexual content. Saturday morning anime tone.
- Characters are NOT frozen in reference poses — they should be in natural, varied stances

Output JSON only: { "character": "...", "theme": "...", "costume": "...", "scene": "...", "mood": "..." }`;
  }

  const productName = (product && product.name && product.name !== 'Unknown Product') ? product.name : 'unknown product';
  const price = (product && product.price) ? ` priced at ${product.price}` : '';

  const userMsg = forcedChar
    ? `Product: ${productName}${price}
Roast: ${roastText}

Design the scene for ${forcedChar}. JSON only.`
    : `Product: ${productName}${price}
Roast: ${roastText}

Pick the right character and design the scene. JSON only.`;

  try {
    const response = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMsg },
      ],
      max_tokens: 200,
      temperature: 0.9,
      response_format: { type: 'json_object' },
    });

    const parsed = JSON.parse(response.choices[0].message.content);
    const theme = {
      // If character was forced, always use it — don't trust OpenAI to honor the lock
      character: forcedChar || (parsed.character || 'kai').toLowerCase().trim(),
      theme: (parsed.theme || 'online shopping chaos').trim(),
      costume: (parsed.costume || 'streetwear').trim(),
      scene: (parsed.scene || 'standing dramatically with shopping bags everywhere').trim(),
      mood: (parsed.mood || 'disbelief').trim(),
    };
    console.log('[Meme] Theme extracted:', JSON.stringify(theme));
    return theme;
  } catch (err) {
    console.error('[Meme] Theme extraction failed, using fallback:', err.message);
    return {
      character: forcedChar || 'kai',
      theme: 'shopping chaos',
      costume: 'default streetwear',
      scene: 'surrounded by shopping bags with a look of bewilderment',
      mood: 'chaotic disbelief',
    };
  }
}

// ---------------------------------------------------------------------------
// Step 3: Build image prompt from character + scene + meme text
// ---------------------------------------------------------------------------

/**
 * Builds the Kie.ai image prompt from:
 *   - character base description (from characters config)
 *   - dynamic costume/scene/mood from themeExtractor
 *   - top/bottom meme text overlay
 *
 * No hardcoded flames/fire. Scene is fully determined by roast content.
 */
function buildPrompt(topText, bottomText, themeData) {
  const safeTop = topText.replace(/"/g, "'");
  const safeBottom = bottomText.replace(/"/g, "'");

  const character = getCharacter(themeData.character);

  // Character visual identity
  const charDesc = character.baseDescription;
  const artStyle = character.artStyle;

  // Dynamic scene elements from theme extraction
  const { costume, scene, mood } = themeData;

  return [
    `Anime cel-shaded illustration. One anime character in a dynamic scene.`,
    `Character: ${charDesc}`,
    `In this scene, the character is wearing: ${costume}.`,
    `Scene: ${scene}.`,
    `Character's expression and energy: ${mood}.`,
    `Art style: ${artStyle}. Vibrant illustrated style, no photorealism, pure anime/manga aesthetic with strong contrast.`,
    `Square 1:1 format. No additional characters or people. No text in the illustration itself.`,
    `Internet meme image format: bold white text at top and bottom edges (added as overlay, not in scene).`,
    `TOP TEXT (large bold white Impact font, thick black outline stroke, centered at very top): "${safeTop}"`,
    `BOTTOM TEXT (large bold white Impact font, thick black outline stroke, centered at very bottom): "${safeBottom}"`,
    `PG-13 only. No nudity, no weapons, no religious imagery. Saturday morning anime tone.`,
  ].join(' ');
}

// ---------------------------------------------------------------------------
// Main: createMeme — orchestrates the full pipeline
// ---------------------------------------------------------------------------

/**
 * Create a meme image for a product roast.
 * @param {string} roastText
 * @param {{name:string, price:string, imageUrl:string, sourceStore:string}} product
 * @param {string} [character] - Optional pre-selected character key from roastEngine (e.g. 'kai', 'zara')
 * @returns {Promise<string>} Public URL of the meme image
 */
async function createMeme(roastText, product, character) {
  const kieKey = await keyReader.get('KIE_API_KEY');
  if (!kieKey) throw new Error('KIE_API_KEY not configured. Add it in the admin panel.');

  // Step 1: Condense roast into punchy top/bottom meme text
  const { topText, bottomText } = await condenseMemeText(roastText, product);

  // Step 2: Extract theme — use pre-selected character if provided, else pick by tone
  const themeData = await extractTheme(roastText, product, character);

  // Step 3: Build image prompt
  const prompt = buildPrompt(topText, bottomText, themeData);
  console.log('[Meme] Character selected:', themeData.character, '| Theme:', themeData.theme);
  console.log('[Meme] Built prompt:', prompt);

  // Step 4: Submit task to Kie.ai
  const taskId = await submitTask(kieKey, prompt);

  // Step 5: Poll until image is ready
  const imageUrl = await pollUntilDone(kieKey, taskId);

  // Step 6: Upload to R2 for persistent hosting
  try {
    const r2Url = await uploadToR2(imageUrl);
    return r2Url;
  } catch (uploadErr) {
    console.error('[Meme] R2 upload failed, using Kie.ai URL directly:', uploadErr.message);
    return imageUrl;
  }
}

// ---------------------------------------------------------------------------
// Kie.ai API helpers
// ---------------------------------------------------------------------------

async function submitTask(apiKey, prompt) {
  const requestBody = {
    model: 'nano-banana-2',
    input: {
      prompt,
      aspect_ratio: '1:1',
    },
  };

  console.log('[Meme] createTask request payload:', JSON.stringify(requestBody));

  const res = await fetch(`${KIE_BASE}/jobs/createTask`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(requestBody),
  });

  const data = await res.json();
  console.log('[Meme] createTask response status:', res.status, '| body:', JSON.stringify(data));

  // Response shape: { code, msg, data: { taskId } }
  const taskId = data && data.data && (data.data.taskId || data.data.task_id);
  if (!res.ok || !taskId) {
    throw new Error(`Kie.ai task creation failed: ${JSON.stringify(data)}`);
  }

  console.log('[Meme] Task created, taskId:', taskId);
  return taskId;
}

async function pollUntilDone(apiKey, taskId) {
  // Give Kie.ai time to start processing before first poll
  await sleep(POLL_INITIAL_DELAY_MS);

  for (let attempt = 0; attempt < POLL_MAX_ATTEMPTS; attempt++) {
    await sleep(POLL_INTERVAL_MS);

    // Correct endpoint: /jobs/recordInfo?taskId=<id>  (NOT /jobs/getTaskStatus?task_id=)
    const res = await fetch(`${KIE_BASE}/jobs/recordInfo?taskId=${encodeURIComponent(taskId)}`, {
      headers: { 'Authorization': `Bearer ${apiKey}` },
    });

    const envelope = await res.json();
    console.log(`[Meme] Poll attempt ${attempt + 1}/${POLL_MAX_ATTEMPTS} status: ${res.status} | body: ${JSON.stringify(envelope)}`);

    if (!res.ok) {
      throw new Error(`Kie.ai status check failed: ${JSON.stringify(envelope)}`);
    }

    // Response shape: { code, msg, data: { state, resultJson, failMsg } }
    const taskData = envelope && envelope.data;
    if (!taskData) {
      console.log(`[Meme] Polling attempt ${attempt + 1}/${POLL_MAX_ATTEMPTS}, no data yet`);
      continue;
    }

    const state = (taskData.state || '').toLowerCase();

    if (state === 'success') {
      // resultJson is a JSON string: '{"resultUrls":["https://..."]}'
      let url = null;
      try {
        const result = JSON.parse(taskData.resultJson || '{}');
        url = (result.resultUrls && result.resultUrls[0]) || result.url || result.output_url;
      } catch (e) {
        url = taskData.output_url || taskData.image_url || taskData.url;
      }
      console.log('[Meme] Task succeeded, image URL:', url);
      if (!url) throw new Error('Kie.ai task done but no image URL in response');
      return url;
    }

    if (state === 'fail' || state === 'failed' || state === 'error') {
      throw new Error(`Kie.ai task failed: ${taskData.failMsg || JSON.stringify(envelope)}`);
    }

    // Still pending (waiting, queuing, generating) — keep polling
    console.log(`[Meme] Polling attempt ${attempt + 1}/${POLL_MAX_ATTEMPTS}, state: ${state}`);
  }

  throw new Error('Meme generation timed out after polling');
}

async function uploadToR2(imageUrl) {
  const r2Base = process.env.MEDIA_PROXY_BASE_URL;
  const apiKey = process.env.MEDIA_PROXY_API_KEY;

  if (!r2Base || !apiKey) throw new Error('R2 proxy not configured');

  // Download image from Kie.ai
  const imgRes = await fetch(imageUrl);
  if (!imgRes.ok) throw new Error(`Failed to download meme image: ${imgRes.status}`);
  const imgBuffer = await imgRes.arrayBuffer();
  const imgBytes = Buffer.from(imgBuffer);

  // Upload to R2 via configured media proxy
  const form = new FormData();
  const blob = new Blob([imgBytes], { type: 'image/webp' });
  form.append('file', blob, `meme-${Date.now()}.webp`);

  const uploadRes = await fetch(`${r2Base}/api/r2/upload`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${apiKey}` },
    body: form,
  });

  const uploadData = await uploadRes.json();
  if (!uploadRes.ok || !uploadData.url) {
    throw new Error(`R2 upload failed: ${JSON.stringify(uploadData)}`);
  }

  return uploadData.url;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = { createMeme };
