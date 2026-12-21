/**
 * cleanAiResponse.ts
 * Normalizes AI chat responses so text flows cleanly on an open canvas
 * without raw markdown asterisks, horizontal rule artifacts, or redundant markup.
 */

export function cleanAiResponse(text: string): string {
  if (!text || typeof text !== 'string') return '';

  const cleaned = text
    // Strip robotic bracketed local channel headers or log footers if any model emits them
    .replace(/^\[Doctorian[^\]]*\]\s*\n*/i, '')
    .replace(/\n*\*?Self-Correction Logs:[\s\S]*$/i, '')
    // Strip bolding double-asterisks: **text** -> text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    // Strip single-asterisk italics/emphasis: *text* -> text
    .replace(/\*(.*?)\*/g, '$1')
    // Strip any remaining lone double asterisks
    .replace(/\*\*/g, '')
    // Strip lone single asterisks that are not bullets
    .replace(/(^|\s)\*(?!\s)/g, '$1')
    .replace(/\*(?=\s|$)/g, '')
    // Convert markdown headers like ### Title into clean text
    .replace(/^#{1,6}\s+/gm, '')
    // Remove bare horizontal markdown rules (---, ___, ***)
    .replace(/^\s*[-_*]{3,}\s*$/gm, '')
    // Strip inline single backticks cleanly while preserving fenced ``` blocks
    .replace(/(?<!`)`([^`\n]+)`(?!`)/g, '$1')
    // Convert markdown bullet asterisks or dashes into clean round bullets
    .replace(/^\s*[\*\-]\s+/gm, '• ')
    // Normalize trailing spaces on lines and collapse excessive blank lines
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return cleaned;
}

/**
 * Ensures clean response presentation without injecting artificial headers.
 */
export function ensureModernEmojiInteractivity(text: string): string {
  return cleanAiResponse(text);
}

/**
 * Parses a bot message and extracts concise, contextual clinical follow-up
 * prompts only when they add real value (avoids cluttering simple greetings/short replies).
 */
export function extractInteractiveSuggestions(text: string): string[] {
  const clean = (text || '').trim();
  if (clean.length < 110) return [];

  const lower = clean.toLowerCase();
  const suggestions: string[] = [];

  const pushUnique = (item: string) => {
    if (!suggestions.includes(item)) suggestions.push(item);
  };

  // Look for direct clinical questions asked by the assistant
  const lines = clean.split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (
      trimmed.endsWith('?') &&
      (trimmed.includes('how') ||
        trimmed.includes('have you') ||
        trimmed.includes('do you') ||
        trimmed.includes('when') ||
        trimmed.includes('temperature') ||
        trimmed.includes('fever') ||
        trimmed.includes('pain') ||
        trimmed.startsWith('❓'))
    ) {
      if (trimmed.includes('temperature') || trimmed.includes('fever')) {
        pushUnique('My temperature is normal');
        pushUnique('I have a high fever (>38°C)');
      } else if (trimmed.includes('how long') || trimmed.includes('days') || trimmed.includes('when did')) {
        pushUnique('Symptoms started today');
        pushUnique('Started 2–3 days ago');
      } else if (trimmed.includes('pain') || trimmed.includes('severe')) {
        pushUnique('Pain is mild');
        pushUnique('Pain is severe or worsening');
      }
    }
  }

  // Contextual follow-ups based on clinical topic
  if (lower.includes('fever') || lower.includes('temperature') || lower.includes('musujja')) {
    if (suggestions.length < 3) pushUnique('What fever medicine is safest?');
  } else if (lower.includes('malaria') || lower.includes('mosquito')) {
    if (suggestions.length < 3) pushUnique('When should I take an RDT test?');
  } else if (lower.includes('cough') || lower.includes('breathe') || lower.includes('chest')) {
    if (suggestions.length < 3) pushUnique('Pneumonia warning signs');
  } else if (lower.includes('headache') || lower.includes('migraine')) {
    if (suggestions.length < 3) pushUnique('Non-drug relief options');
  }

  return suggestions.slice(0, 3);
}
