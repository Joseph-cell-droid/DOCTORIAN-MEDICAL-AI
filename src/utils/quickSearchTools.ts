export interface InstantSearchToolResult {
  kind: 'math' | 'unit';
  label: string;
  expression: string;
  result: string;
  detail?: string;
}

const MAX_EXPR_LENGTH = 80;

/**
 * Safe recursive-descent arithmetic evaluator (+, -, *, /, ^, parentheses).
 * Never uses eval or Function constructor.
 */
function evaluateSafeArithmetic(raw: string): number | null {
  const expr = raw
    .replace(/[×x]/gi, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\s+/g, '');
  if (!expr || expr.length > MAX_EXPR_LENGTH) return null;
  if (!/^[0-9+\-*/^().]+$/.test(expr)) return null;
  if (!/[+\-*/^]/.test(expr)) return null;

  let pos = 0;

  const peek = () => expr[pos] || '';
  const consume = () => expr[pos++] || '';

  const parseNumber = (): number | null => {
    const start = pos;
    let hasDot = false;
    while (pos < expr.length) {
      const ch = expr[pos];
      if (ch >= '0' && ch <= '9') {
        pos++;
      } else if (ch === '.' && !hasDot) {
        hasDot = true;
        pos++;
      } else {
        break;
      }
    }
    if (pos === start) return null;
    const num = Number(expr.slice(start, pos));
    return Number.isFinite(num) ? num : null;
  };

  const parseExpression = (): number | null => {
    let left = parseTerm();
    if (left === null) return null;
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      if (right === null) return null;
      left = op === '+' ? left + right : left - right;
    }
    return Number.isFinite(left) ? left : null;
  };

  const parseTerm = (): number | null => {
    let left = parsePower();
    if (left === null) return null;
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parsePower();
      if (right === null) return null;
      if (op === '/' && right === 0) return null;
      left = op === '*' ? left * right : left / right;
    }
    return Number.isFinite(left) ? left : null;
  };

  const parsePower = (): number | null => {
    const base = parseFactor();
    if (base === null) return null;
    if (peek() === '^') {
      consume();
      const exp = parsePower();
      if (exp === null || Math.abs(exp) > 100) return null;
      const val = Math.pow(base, exp);
      return Number.isFinite(val) ? val : null;
    }
    return base;
  };

  const parseFactor = (): number | null => {
    if (peek() === '+') {
      consume();
      return parseFactor();
    }
    if (peek() === '-') {
      consume();
      const val = parseFactor();
      return val === null ? null : -val;
    }
    if (peek() === '(') {
      consume();
      const val = parseExpression();
      if (val === null || consume() !== ')') return null;
      return val;
    }
    return parseNumber();
  };

  const value = parseExpression();
  if (value === null || pos !== expr.length || !Number.isFinite(value)) return null;
  return value;
}

function formatNumber(val: number): string {
  if (Math.abs(val) >= 1e12 || (Math.abs(val) > 0 && Math.abs(val) < 1e-6)) {
    return val.toExponential(4);
  }
  const rounded = Math.round(val * 10000) / 10000;
  return rounded.toLocaleString(undefined, { maximumFractionDigits: 4 });
}

export function evaluateInstantSearchTool(input: string): InstantSearchToolResult | null {
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > MAX_EXPR_LENGTH) return null;

  // Percentage calculation: "18% of 250"
  const pctMatch = trimmed.match(/^(-?\d+(?:\.\d+)?)\s*%\s+of\s+(-?\d+(?:\.\d+)?)$/i);
  if (pctMatch) {
    const pct = Number(pctMatch[1]);
    const base = Number(pctMatch[2]);
    if (Number.isFinite(pct) && Number.isFinite(base)) {
      return {
        kind: 'math',
        label: 'Quick Percentage',
        expression: `${pct}% of ${base}`,
        result: formatNumber((pct / 100) * base),
      };
    }
  }

  // Common unit conversions for clinic & daily work
  const unitMatch = trimmed.match(
    /^(-?\d+(?:\.\d+)?)\s*(kg|kgs|kilograms?|lb|lbs|pounds?|c|°c|celsius|f|°f|fahrenheit|cm|m|ft|feet|km|mi|miles?|ml|oz|l|liters?|litres?)\s+(?:to|in)\s+(kg|kgs|kilograms?|lb|lbs|pounds?|c|°c|celsius|f|°f|fahrenheit|cm|m|ft|feet|km|mi|miles?|ml|oz|l|liters?|litres?)$/i
  );
  if (unitMatch) {
    const n = Number(unitMatch[1]);
    const normUnit = (u: string): string => {
      const l = u.toLowerCase().replace('°', '');
      if (l === 'kg' || l === 'kgs' || l.startsWith('kilo')) return 'kg';
      if (l === 'lb' || l === 'lbs' || l.startsWith('pound')) return 'lb';
      if (l === 'c' || l === 'celsius') return 'C';
      if (l === 'f' || l === 'fahrenheit') return 'F';
      if (l === 'cm') return 'cm';
      if (l === 'm') return 'm';
      if (l === 'ft' || l === 'feet') return 'ft';
      if (l === 'km') return 'km';
      if (l === 'mi' || l.startsWith('mile')) return 'mi';
      if (l === 'ml') return 'mL';
      if (l === 'oz') return 'oz';
      if (l === 'l' || l.startsWith('liter') || l.startsWith('litre')) return 'L';
      return l;
    };

    const from = normUnit(unitMatch[2]);
    const to = normUnit(unitMatch[3]);
    let out: number | null = null;
    let formula = '';

    if (from === 'kg' && to === 'lb') {
      out = n * 2.20462262;
      formula = '× 2.2046';
    } else if (from === 'lb' && to === 'kg') {
      out = n / 2.20462262;
      formula = '÷ 2.2046';
    } else if (from === 'C' && to === 'F') {
      out = (n * 9) / 5 + 32;
      formula = '(°C × 9/5) + 32';
    } else if (from === 'F' && to === 'C') {
      out = ((n - 32) * 5) / 9;
      formula = '(°F − 32) × 5/9';
    } else if (from === 'cm' && to === 'ft') {
      out = n / 30.48;
      formula = '÷ 30.48';
    } else if (from === 'ft' && to === 'cm') {
      out = n * 30.48;
      formula = '× 30.48';
    } else if (from === 'cm' && to === 'm') {
      out = n / 100;
      formula = '÷ 100';
    } else if (from === 'm' && to === 'cm') {
      out = n * 100;
      formula = '× 100';
    } else if (from === 'km' && to === 'mi') {
      out = n * 0.621371;
      formula = '× 0.6214';
    } else if (from === 'mi' && to === 'km') {
      out = n / 0.621371;
      formula = '÷ 0.6214';
    } else if (from === 'mL' && to === 'oz') {
      out = n / 29.5735;
      formula = '÷ 29.5735';
    } else if (from === 'oz' && to === 'mL') {
      out = n * 29.5735;
      formula = '× 29.5735';
    } else if (from === 'mL' && to === 'L') {
      out = n / 1000;
      formula = '÷ 1000';
    } else if (from === 'L' && to === 'mL') {
      out = n * 1000;
      formula = '× 1000';
    }

    if (out !== null && Number.isFinite(out)) {
      return {
        kind: 'unit',
        label: 'Unit Converter',
        expression: `${formatNumber(n)} ${from} → ${to}`,
        result: `${formatNumber(out)} ${to}`,
        detail: formula,
      };
    }
  }

  // Safe arithmetic fallback
  const mathVal = evaluateSafeArithmetic(trimmed);
  if (mathVal !== null) {
    return {
      kind: 'math',
      label: 'Instant Calculator',
      expression: trimmed,
      result: formatNumber(mathVal),
    };
  }

  return null;
}

export function formatSearchBriefMarkdown(opts: {
  query: string;
  answer: string;
  sources: Array<{ title: string; url: string; domain?: string }>;
  timestamp?: string;
}): string {
  const lines: string[] = [
    `# ${opts.query}`,
    ``,
    opts.timestamp ? `*Doctorian Search Brief · ${opts.timestamp}*` : `*Doctorian Search Brief*`,
    ``,
    opts.answer.trim(),
    ``,
  ];
  if (opts.sources.length > 0) {
    lines.push(`## Sources`);
    lines.push(``);
    opts.sources.slice(0, 12).forEach((s, idx) => {
      const domainSuffix = s.domain ? ` (${s.domain})` : '';
      lines.push(`${idx + 1}. [${s.title}](${s.url})${domainSuffix}`);
    });
    lines.push(``);
  }
  return lines.join('\n');
}
