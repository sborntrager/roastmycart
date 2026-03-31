/**
 * Character config module — five original anime characters for the meme generator.
 *
 * These are CHARACTER MODEL SHEETS, not static stamps. Reference images show face,
 * body type, outfit style, and personality. The image generator uses these as reference
 * points — characters appear in varied poses, costumes, and scenes based on roast content.
 *
 * Character selection is tone-driven: the roast content determines who shows up.
 */

const CHARACTERS = {
  kai: {
    name: 'Kai',
    referenceUrl: 'https://pub-629428d185ca4960a0a73c850d32294b.r2.dev/company_50028/images/b3adc482-6867-4644-9227-3066f24a7606.png',
    personality: 'loudmouth, chaotic, always mid-roast, maximum energy, can\'t believe what you just bought',
    personalityTags: ['loud', 'chaotic', 'shocked', 'hype', 'aggressive roast'],
    roastTones: ['shocked price reveal', 'impulse buy', 'chaotic spend', 'HOW MUCH DID YOU PAY', 'you absolute clown', 'wild/absurd purchase'],
    baseDescription: `A young adult anime male character: spiky dark hair with electric orange highlights, sharp expressive eyes, wearing an oversized graphic hoodie (bright colors, anime print), baggy cargo pants, and chunky streetwear sneakers. Loud personality radiates from every pose — finger guns, arms spread wide, mouth open mid-yell, always in motion. Exaggerated anime expressions. High energy, high contrast art style.`,
    artStyle: 'vibrant saturated colors, dynamic action lines, exaggerated anime expressions, high contrast, explosive energy',
  },

  zara: {
    name: 'Zara',
    referenceUrl: 'https://pub-629428d185ca4960a0a73c850d32294b.r2.dev/company_50028/images/2ac354d9-2a73-4af8-b549-a19f99090260.png',
    personality: 'calm authority, always knew this would happen, measured judgment, "I told you so" incarnate',
    personalityTags: ['calm', 'authoritative', 'dismissive', 'composed', 'superior'],
    roastTones: ['sophisticated burn', 'brand critique', 'I-told-you-so', 'calm devastation', 'obvious poor decision', 'trend chasing'],
    baseDescription: `A young adult anime female character: sleek straight dark hair cut sharp at the jaw, cool-toned skin, sharp cat eyeliner, wearing a fitted dark blazer over a crisp white shirt, minimalist silver jewelry. Composed and deliberate — slight eyebrow raised, arms crossed or one hand adjusting glasses, expression of patient judgment. Cool aesthetic. Polished and precise.`,
    artStyle: 'cool blue-grey tones, clean precise linework, minimal background detail, composed lighting, cinematic stillness',
  },

  sven: {
    name: 'Sven',
    referenceUrl: 'https://pub-629428d185ca4960a0a73c850d32294b.r2.dev/company_50028/images/6896646f-2f09-4008-89b0-ce398740dde7.png',
    personality: 'deadpan, dry as the Sahara, barely present until he speaks — then it destroys you',
    personalityTags: ['deadpan', 'dry', 'minimal', 'sardonic', 'underwhelmed'],
    roastTones: ['understated sarcasm', 'premium overpriced', 'slow burn', 'nothing matters', 'existential purchase regret', 'tech gadget nonsense'],
    baseDescription: `A young adult anime male character: pale complexion, platinum-white hair styled simply, flat affect expression, slightly half-lidded eyes of perpetual mild boredom. Wearing a plain oversized pale grey or light blue hoodie, simple dark jeans. Standing slightly off to one side, one hand in pocket. Expression: not quite a frown, not quite anything. The absence of reaction IS the reaction.`,
    artStyle: 'muted desaturated palette, flat cel shading, minimal linework, sparse background, quiet negative space, deadpan energy',
  },

  diego: {
    name: 'Diego',
    referenceUrl: 'https://pub-629428d185ca4960a0a73c850d32294b.r2.dev/company_50028/images/76668223-8760-4412-9407-593a688a3d3e.png',
    personality: 'disappointed older brother who saw this coming, judging you while still loving you, why bro',
    personalityTags: ['disappointed', 'facepalm', 'judging', 'older-brother', 'why would you'],
    roastTones: ['bro why', 'you knew better', 'subscription trap', 'fitness gadget regret', 'impulse buy shame', 'overpriced basics', 'should have asked me first'],
    baseDescription: `A young adult anime male character: warm brown skin, dark curly hair slightly disheveled, warm brown eyes full of resigned disappointment. Wearing a casual unbuttoned short-sleeve shirt over a plain tee, straight-cut jeans. Expression: arms crossed, facepalm, or pinching the bridge of his nose. The look of someone who has been there, seen it, and is tired. Still caring — just deeply, deeply disappointed.`,
    artStyle: 'warm earth tones, soft cel shading, expressive eye linework, gentle lighting, relatable everyday setting energy',
  },

  priya: {
    name: 'Priya',
    referenceUrl: 'https://pub-629428d185ca4960a0a73c850d32294b.r2.dev/company_50028/images/4c71faf1-1537-49d8-a242-17b5e5cb56a2.png',
    personality: 'sweet exterior hiding a brutally honest core — the kindest most devastating thing you\'ve ever heard',
    personalityTags: ['sweet', 'gentle devastation', 'passive-aggressive', 'oh honey', 'wellness brutality'],
    roastTones: ['wellness product', 'beauty scam', 'lifestyle purchase', 'oh sweetie', 'gentle evisceration', 'overpriced self-care', 'influencer trap'],
    baseDescription: `A young adult anime female character: long dark hair with soft waves, warm golden-brown skin, round warm-frame glasses, big soft eyes. Wearing an oversized cream-colored sweater, comfortable aesthetic. Expression: warm smile that doesn't quite reach the judgment behind it — head slightly tilted, the picture of sweetness delivering a lethal truth. Think: compliment that's actually a burn.`,
    artStyle: 'warm cream and peach tones, soft rounded linework, cozy gentle lighting, deceptively sweet visual energy',
  },
};

/**
 * Returns all character keys as an array.
 */
function getCharacterList() {
  return Object.keys(CHARACTERS);
}

/**
 * Returns the full character config for a given key (case-insensitive).
 * Falls back to 'kai' if not found.
 */
function getCharacter(key) {
  const normalized = (key || '').toLowerCase().trim();
  return CHARACTERS[normalized] || CHARACTERS.kai;
}

/**
 * Returns a minimal summary of all characters for use in an OpenAI system prompt —
 * helps the model understand who each character is when deciding who to select.
 */
function getCharacterSummaryForPrompt() {
  return Object.entries(CHARACTERS).map(([key, c]) => {
    return `- "${key}": ${c.personality}. Best for: ${c.roastTones.slice(0, 4).join(', ')}.`;
  }).join('\n');
}

module.exports = { CHARACTERS, getCharacter, getCharacterList, getCharacterSummaryForPrompt };
