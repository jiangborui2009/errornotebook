const GREEK = {
  alpha: 'α', beta: 'β', gamma: 'γ', Gamma: 'Γ', delta: 'δ', Delta: 'Δ',
  epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', Theta: 'Θ',
  vartheta: 'ϑ', iota: 'ι', kappa: 'κ', varkappa: 'ϰ', lambda: 'λ', Lambda: 'Λ',
  mu: 'μ', nu: 'ν', xi: 'ξ', Xi: 'Ξ', omicron: 'ο', pi: 'π', Pi: 'Π', varpi: 'ϖ',
  rho: 'ρ', varrho: 'ϱ', sigma: 'σ', Sigma: 'Σ', varsigma: 'ς', tau: 'τ',
  upsilon: 'υ', Upsilon: 'Υ', phi: 'φ', varphi: 'ϕ', Phi: 'Φ', chi: 'χ',
  psi: 'ψ', Psi: 'Ψ', omega: 'ω', Omega: 'Ω',
};

const SIMPLE = {
  le: '≤', leq: '≤', leqslant: '≤', ge: '≥', geq: '≥', geqslant: '≥',
  ne: '≠', neq: '≠', approx: '≈', approxeq: '≊', equiv: '≡', sim: '∼',
  simeq: '≃', cong: '≅', propto: '∝', ll: '≪', gg: '≫', prec: '≺',
  succ: '≻', preceq: '⪯', succeq: '⪰', doteq: '≐',
  in: '∈', notin: '∉', ni: '∋', subset: '⊂', supset: '⊃', subseteq: '⊆',
  supseteq: '⊇', subsetneq: '⊊', supsetneq: '⊋', cup: '∪', cap: '∩',
  bigcup: '⋃', bigcap: '⋂', setminus: '∖', smallsetminus: '∖',
  forall: '∀', exists: '∃', nexists: '∄', neg: '¬', lnot: '¬',
  land: '∧', wedge: '∧', lor: '∨', vee: '∨', therefore: '∴', because: '∵',
  pm: '±', mp: '∓', times: '×', div: '÷', cdot: '·', ast: '∗', star: '⋆',
  circ: '∘', bullet: '•', oplus: '⊕', ominus: '⊖', otimes: '⊗',
  oslash: '⊘', odot: '⊙', bigcirc: '○',
  sum: '∑', prod: '∏', coprod: '∐', int: '∫', iint: '∬', iiint: '∭', oint: '∮',
  infty: '∞', partial: '∂', nabla: '∇', hbar: 'ℏ', ell: 'ℓ', Re: 'ℜ', Im: 'ℑ',
  aleph: 'ℵ', emptyset: '∅', varnothing: '∅',
  angle: '∠', measuredangle: '∡', triangle: '△', vartriangle: '△',
  triangledown: '▽', square: '□', Box: '□', blacksquare: '■', diamond: '⋄',
  Diamond: '◇', perp: '⊥', parallel: '∥', nparallel: '∦', mid: '|', nmid: '∤',
  langle: '⟨', rangle: '⟩', lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉',
  lbrace: '{', rbrace: '}', lbrack: '[', rbrack: ']', lvert: '|', rvert: '|',
  lVert: '‖', rVert: '‖', vert: '|', Vert: '‖', backslash: '\\',
  prime: '′', doubleprime: '″', degree: '°', textdegree: '°', celsius: '°C',
  textcelsius: '°C', micro: 'µ', textmu: 'µ', ohm: 'Ω', textohm: 'Ω',
  percent: '%', textpercent: '%', textpm: '±', texttimes: '×', textdiv: '÷',
  checkmark: '✓', copyright: '©', registered: '®', trademark: '™',
  pounds: '£', euro: '€', yen: '¥', S: '§', P: '¶',
  dots: '…', ldots: '…', cdots: '…', vdots: '⋮', ddots: '⋱',
  lq: '‘', rq: '’', ldq: '“', rdq: '”',
  rightarrow: '→', to: '→', leftarrow: '←', gets: '←', uparrow: '↑',
  downarrow: '↓', updownarrow: '↕', nearrow: '↗', searrow: '↘',
  swarrow: '↙', nwarrow: '↖', mapsto: '↦', longrightarrow: '⟶',
  longleftarrow: '⟵', longleftrightarrow: '⟷', Longrightarrow: '⟹',
  Longleftarrow: '⟸', Longleftrightarrow: '⟺', Rightarrow: '⇒',
  Leftarrow: '⇐', Leftrightarrow: '⇔', implies: '⇒', impliedby: '⇐', iff: '⇔',
  dagger: '†', ddagger: '‡', flat: '♭', natural: '♮', sharp: '♯',
  clubsuit: '♣', spadesuit: '♠', heartsuit: '♥', diamondsuit: '♦',
  textbackslash: '\\', textbar: '|', textless: '<', textgreater: '>',
  textasciitilde: '~', textasciicircum: '^', textunderscore: '_',
  textbraceleft: '{', textbraceright: '}', textdollar: '$',
  ' ': ' ',
};

const SUP = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶',
  '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻', '−': '⁻', '=': '⁼',
  '(': '⁽', ')': '⁾', n: 'ⁿ', i: 'ⁱ', x: 'ˣ', y: 'ʸ', a: 'ᵃ', b: 'ᵇ',
  c: 'ᶜ', d: 'ᵈ', e: 'ᵉ', f: 'ᶠ', g: 'ᵍ', h: 'ʰ', j: 'ʲ', k: 'ᵏ', l: 'ˡ',
  m: 'ᵐ', o: 'ᵒ', p: 'ᵖ', r: 'ʳ', s: 'ˢ', t: 'ᵗ', u: 'ᵘ', v: 'ᵛ', w: 'ʷ',
  z: 'ᶻ',
};

const SUB = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆',
  '7': '₇', '8': '₈', '9': '₉', '+': '₊', '-': '₋', '−': '₋', '=': '₌',
  '(': '₍', ')': '₎', a: 'ₐ', e: 'ₑ', h: 'ₕ', i: 'ᵢ', j: 'ⱼ', k: 'ₖ',
  l: 'ₗ', m: 'ₘ', n: 'ₙ', o: 'ₒ', p: 'ₚ', r: 'ᵣ', s: 'ₛ', t: 'ₜ',
  u: 'ᵤ', v: 'ᵥ', x: 'ₓ', β: 'ᵦ', γ: 'ᵧ', ρ: 'ᵨ', φ: 'ᵩ', χ: 'ᵪ',
};

const DOUBLE_STRUCK = {
  A: '𝔸', B: '𝔹', C: 'ℂ', D: '𝔻', E: '𝔼', F: '𝔽', G: '𝔾', H: 'ℍ', I: '𝕀',
  J: '𝕁', K: '𝕂', L: '𝕃', M: '𝕄', N: 'ℕ', O: '𝕆', P: 'ℙ', Q: 'ℚ', R: 'ℝ',
  S: '𝕊', T: '𝕋', U: '𝕌', V: '𝕍', W: '𝕎', X: '𝕏', Y: '𝕐', Z: 'ℤ',
};

const TEXT_COMMANDS = new Set([
  'text', 'textrm', 'textsf', 'texttt', 'textbf', 'textit', 'textsl',
  'mathrm', 'mathbf', 'mathit', 'mathsf', 'mathtt', 'mathnormal', 'mathup',
  'operatorname', 'boldsymbol', 'bm', 'pmb', 'mathcal', 'mathfrak',
  'mathscr', 'boxed', 'fbox', 'overline', 'underline', 'bar', 'hat', 'tilde',
  'dot', 'ddot', 'vec', 'overrightarrow', 'overleftarrow', 'overleftrightarrow',
  'widehat', 'widetilde', 'underbrace', 'overbrace', 'substack',
]);

const FUNCTIONS = new Set([
  'sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'arcsin', 'arccos', 'arctan',
  'sinh', 'cosh', 'tanh', 'log', 'ln', 'lg', 'lim', 'max', 'min', 'sup', 'inf',
  'det', 'gcd', 'mod', 'bmod', 'pmod',
]);

const NOOP = new Set([
  'displaystyle', 'textstyle', 'scriptstyle', 'scriptscriptstyle', 'limits',
  'nolimits', 'mathstrut', 'strut', 'relax', 'protect', 'ensuremath', 'rm',
  'bf', 'it', 'sf', 'tt', 'cal', 'mit', 'small', 'large', 'Large', 'LARGE',
  'huge', 'Huge', 'normalsize', 'tiny', 'scriptsize', 'footnotesize',
  'bfseries', 'mdseries', 'itshape', 'upshape', 'slshape', 'scshape',
  'nonumber', 'notag', 'hline', 'hfill', 'vfill', 'noindent', 'indent',
  'centering', 'raggedright', 'raggedleft', 'newpage', 'clearpage',
  'pagebreak', 'linebreak', 'nolinebreak', 'allowbreak', 'nobreak', 'mathop',
  'mathrel', 'mathbin', 'mathord', 'mathopen', 'mathclose', 'mathpunct',
  'mathinner', 'big', 'Big', 'bigg', 'Bigg', 'bigl', 'bigr', 'Bigl', 'Bigr',
  'biggl', 'biggr', 'Biggl', 'Biggr', 'space', 'enspace', 'enskip',
  'thinspace', 'medspace', 'thickspace', 'negthinspace', 'negmedspace',
  'negthickspace', 'tiny', 'small', 'normalsize', 'large', 'Large', 'LARGE',
]);

const ENV_BRACKETS = {
  pmatrix: ['(', ')'],
  bmatrix: ['[', ']'],
  Bmatrix: ['{', '}'],
  vmatrix: ['|', '|'],
  Vmatrix: ['‖', '‖'],
};

function skipSpaces(text, index) {
  let i = index;
  while (i < text.length && /\s/.test(text[i])) i++;
  return i;
}

function readGroup(text, start) {
  if (text[start] !== '{') return null;
  let depth = 0;
  let i = start;
  const contentStart = start + 1;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '\\') {
      i += 2;
      continue;
    }
    if (ch === '{') {
      depth++;
      i++;
      continue;
    }
    if (ch === '}') {
      depth--;
      if (depth === 0) return { content: text.slice(contentStart, i), end: i + 1 };
      i++;
      continue;
    }
    i++;
  }
  return { content: text.slice(contentStart), end: text.length };
}

function readBracket(text, start) {
  if (text[start] !== '[') return null;
  let depth = 0;
  let i = start;
  const contentStart = start + 1;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '\\') {
      i += 2;
      continue;
    }
    if (ch === '{') {
      depth++;
      i++;
      continue;
    }
    if (ch === '}') {
      depth--;
      i++;
      continue;
    }
    if (ch === ']' && depth === 0) return { content: text.slice(contentStart, i), end: i + 1 };
    i++;
  }
  return null;
}

function readArg(text, start) {
  let i = skipSpaces(text, start);
  if (i >= text.length) return null;
  if (text[i] === '{') {
    const group = readGroup(text, i);
    return group ? { content: group.content, end: group.end } : null;
  }
  if (text[i] === '\\') {
    let j = i + 1;
    if (j >= text.length) return null;
    if (!/[a-zA-Z]/.test(text[j])) {
      const ch = text[j];
      const map = {
        '(': '(', ')': ')', '[': '[', ']': ']', '\\': '\n', ' ': ' ', ',': ' ',
        ';': ' ', ':': ' ', '!': '', '{': '{', '}': '}', '|': '‖', '%': '%',
        '&': '&', '#': '#', '_': '_', '$': '$', '-': '',
      };
      return { content: map[ch] !== undefined ? map[ch] : ch, end: j + 1 };
    }
    let j2 = j;
    while (j2 < text.length && /[a-zA-Z]/.test(text[j2])) j2++;
    const name = text.slice(j, j2);
    const symbol = GREEK[name] || SIMPLE[name];
    return { content: symbol !== undefined ? symbol : name, end: j2 };
  }
  return { content: text[i], end: i + 1 };
}

function mapChars(value, map) {
  let result = '';
  for (const ch of String(value)) {
    if (map[ch] === undefined) return null;
    result += map[ch];
  }
  return result;
}

function wrapScript(value) {
  const text = String(value);
  if (text.length <= 1) return text;
  if (/^[A-Za-z0-9.]+$/.test(text)) return text;
  return '(' + text + ')';
}

function formatScript(value, kind) {
  const text = String(value);
  if (kind === 'sup') {
    if (text === '∘' || text === '°') return '°';
    if (text === '′' || text === '″') return text;
    const mapped = mapChars(text, SUP);
    if (mapped !== null) return mapped;
    return '^' + wrapScript(text);
  }
  const mapped = mapChars(text, SUB);
  if (mapped !== null) return mapped;
  return '_' + wrapScript(text);
}

function isWrapped(value) {
  const text = String(value);
  if (text.length < 2 || text[0] !== '(' || text[text.length - 1] !== ')') return false;
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')') {
      depth--;
      if (depth === 0 && i < text.length - 1) return false;
    }
  }
  return depth === 0;
}

function fraction(num, den) {
  const n = String(num);
  const d = String(den);
  const wrap = (value) => {
    if (!value) return '';
    if (isWrapped(value)) return value;
    if (/[+\-−/\s]/.test(value)) return '(' + value + ')';
    return value;
  };
  return wrap(n) + '/' + wrap(d);
}

function sqrtText(index, content) {
  const value = String(content);
  let prefix = '√';
  if (index === '3') prefix = '∛';
  else if (index === '4') prefix = '∜';
  else if (index && index !== '2') prefix = formatScript(index, 'sup') + '√';
  if (!value) return prefix;
  if (isWrapped(value) || !/[+\-−/\s×·]/.test(value)) return prefix + value;
  return prefix + '(' + value + ')';
}

function doubleStruck(value) {
  return Array.from(String(value)).map((ch) => DOUBLE_STRUCK[ch] || ch).join('');
}

function toSup(value) {
  return mapChars(value, SUP);
}

function toSub(value) {
  return mapChars(value, SUB);
}

function chemistry(value) {
  let text = String(value)
    .replace(/<=>/g, '⇌')
    .replace(/<->/g, '↔')
    .replace(/->/g, '→')
    .replace(/<-/g, '←');
  text = text.replace(
    /(^|[\s+（(])([A-Z][a-z]?)(\d{0,2})([+-])(?=[\s)）\]，,。;；]|$)/g,
    (match, prefix, element, digits, sign) => {
      const sup = toSup(digits + sign);
      return prefix + element + (sup !== null ? sup : sign === '+' ? '⁺' : '⁻');
    },
  );
  text = text.replace(/([A-Za-z)\]])(\d+)/g, (match, left, digits) => {
    const sub = toSub(digits);
    return left + (sub !== null ? sub : digits);
  });
  text = text.replace(
    /([A-Za-z0-9₀-₉⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻)\]])([+-])(?=(?:\s|$|[,，。；;、)）]))/g,
    (match, left, sign) => left + (sign === '+' ? '⁺' : '⁻'),
  );
  return text;
}

function findEnvEnd(text, from, env) {
  const beginToken = '\\begin{' + env + '}';
  const endToken = '\\end{' + env + '}';
  let depth = 1;
  let i = from;
  while (i < text.length) {
    const begin = text.indexOf(beginToken, i);
    const end = text.indexOf(endToken, i);
    if (end === -1) return -1;
    if (begin !== -1 && begin < end) {
      depth++;
      i = begin + beginToken.length;
    } else {
      depth--;
      if (depth === 0) return end;
      i = end + endToken.length;
    }
  }
  return -1;
}

function convertEnvironment(env, body, depth) {
  const name = env.replace(/\*$/, '');
  let text = convert(body, depth + 1);
  text = text.replace(/^\s+|\s+$/g, '');
  if (name === 'cases') return '{\n' + text + '\n}';
  const brackets = ENV_BRACKETS[name];
  if (brackets) return brackets[0] + '\n' + text + '\n' + brackets[1];
  return text;
}

function handleCommand(name, text, index, depth) {
  const command = name;

  if (command === 'frac' || command === 'dfrac' || command === 'tfrac') {
    const numerator = readArg(text, index);
    const denominator = numerator ? readArg(text, numerator.end) : null;
    if (!numerator || !denominator) return { text: '', end: numerator ? numerator.end : index };
    return {
      text: fraction(convert(numerator.content, depth + 1), convert(denominator.content, depth + 1)),
      end: denominator.end,
    };
  }

  if (command === 'binom' || command === 'dbinom' || command === 'tbinom') {
    const top = readArg(text, index);
    const bottom = top ? readArg(text, top.end) : null;
    if (!top || !bottom) return { text: '', end: top ? top.end : index };
    return {
      text: 'C(' + convert(top.content, depth + 1) + ',' + convert(bottom.content, depth + 1) + ')',
      end: bottom.end,
    };
  }

  if (command === 'sqrt') {
    let cursor = skipSpaces(text, index);
    let root = '';
    if (text[cursor] === '[') {
      const bracket = readBracket(text, cursor);
      if (bracket) {
        root = convert(bracket.content, depth + 1);
        cursor = bracket.end;
      }
    }
    const argument = readArg(text, cursor);
    if (!argument) return { text: '√', end: cursor };
    return { text: sqrtText(root, convert(argument.content, depth + 1)), end: argument.end };
  }

  if (TEXT_COMMANDS.has(command)) {
    const argument = readArg(text, index);
    if (!argument) return { text: '', end: index };
    const content = convert(argument.content, depth + 1);
    if (command === 'mathbb') return { text: doubleStruck(content), end: argument.end };
    if (command === 'overline') return { text: content.length === 1 ? content + '\u0305' : content, end: argument.end };
    if (command === 'underline') return { text: content.length === 1 ? content + '\u0332' : content, end: argument.end };
    if (command === 'bar') return { text: content.length === 1 ? content + '\u0304' : content, end: argument.end };
    if (command === 'hat' || command === 'widehat') return { text: content.length === 1 ? content + '\u0302' : content, end: argument.end };
    if (command === 'tilde' || command === 'widetilde') return { text: content.length === 1 ? content + '\u0303' : content, end: argument.end };
    if (command === 'dot') return { text: content.length === 1 ? content + '\u0307' : content, end: argument.end };
    if (command === 'ddot') return { text: content.length === 1 ? content + '\u0308' : content, end: argument.end };
    if (command === 'vec' || command === 'overrightarrow') return { text: content + '→', end: argument.end };
    if (command === 'overleftarrow') return { text: content + '←', end: argument.end };
    if (command === 'overleftrightarrow') return { text: content + '↔', end: argument.end };
    return { text: content, end: argument.end };
  }

  if (command === 'mathbb') {
    const argument = readArg(text, index);
    if (!argument) return { text: '', end: index };
    return { text: doubleStruck(convert(argument.content, depth + 1)), end: argument.end };
  }

  if (command === 'begin') {
    const envArg = readArg(text, index);
    if (!envArg) return { text: '', end: index };
    const env = envArg.content.trim();
    let bodyStart = envArg.end;
    if (/^array$/i.test(env)) {
      const columns = readArg(text, bodyStart);
      if (columns) bodyStart = columns.end;
    }
    const endMarker = '\\end{' + env + '}';
    const endIndex = findEnvEnd(text, bodyStart, env);
    if (endIndex === -1) return { text: '', end: bodyStart };
    return {
      text: convertEnvironment(env, text.slice(bodyStart, endIndex), depth),
      end: endIndex + endMarker.length,
    };
  }

  if (command === 'end') {
    const envArg = readArg(text, index);
    return { text: '', end: envArg ? envArg.end : index };
  }

  if (command === 'ce') {
    const argument = readArg(text, index);
    if (!argument) return { text: '', end: index };
    return { text: chemistry(convert(argument.content, depth + 1)), end: argument.end };
  }

  if (command === 'pu') {
    const argument = readArg(text, index);
    if (!argument) return { text: '', end: index };
    return { text: convert(argument.content, depth + 1), end: argument.end };
  }

  if (command === 'not') {
    const next = readArg(text, index);
    if (!next) return { text: '¬', end: index };
    const map = {
      '=': '≠', '<': '≮', '>': '≯', '∈': '∉', '∋': '∌', '⊂': '⊄',
      '⊃': '⊅', '⊆': '⊈', '⊇': '⊉', '≤': '≰', '≥': '≱', '≡': '≢',
      '≈': '≉', '∼': '≁',
    };
    return { text: map[next.content] || '¬' + next.content, end: next.end };
  }

  if (command === 'left' || command === 'right') {
    let cursor = skipSpaces(text, index);
    if (text[cursor] === '.') cursor++;
    return { text: '', end: cursor };
  }

  if (command === 'middle') return { text: '|', end: index };

  if (command === 'quad') return { text: '  ', end: index };
  if (command === 'qquad') return { text: '    ', end: index };
  if (command === 'space' || command === 'enspace' || command === 'enskip' || command === 'thinspace' || command === 'medspace' || command === 'thickspace') {
    return { text: ' ', end: index };
  }
  if (command === 'negthinspace' || command === 'negmedspace' || command === 'negthickspace') {
    return { text: '', end: index };
  }
  if (command === 'newline' || command === 'par' || command === 'cr') return { text: '\n', end: index };
  if (command === 'hspace') {
    const argument = readArg(text, index);
    return { text: ' ', end: argument ? argument.end : index };
  }
  if (command === 'vspace' || command === 'phantom' || command === 'hphantom' || command === 'vphantom') {
    const argument = readArg(text, index);
    return { text: '', end: argument ? argument.end : index };
  }
  if (command === 'rule') {
    const first = readArg(text, index);
    const second = first ? readArg(text, first.end) : null;
    return { text: '', end: second ? second.end : first ? first.end : index };
  }
  if (command === 'label' || command === 'tag' || command === 'ref' || command === 'eqref') {
    const argument = readArg(text, index);
    return { text: '', end: argument ? argument.end : index };
  }
  if (command === 'color') {
    const argument = readArg(text, index);
    return { text: '', end: argument ? argument.end : index };
  }
  if (command === 'textcolor' || command === 'colorbox') {
    const color = readArg(text, index);
    const content = color ? readArg(text, color.end) : null;
    if (!content) return { text: '', end: color ? color.end : index };
    return { text: convert(content.content, depth + 1), end: content.end };
  }
  if (command === 'fcolorbox') {
    const first = readArg(text, index);
    const second = first ? readArg(text, first.end) : null;
    const content = second ? readArg(text, second.end) : null;
    if (!content) return { text: '', end: second ? second.end : first ? first.end : index };
    return { text: convert(content.content, depth + 1), end: content.end };
  }
  if (command === 'definecolor' || command === 'colorlet' || command === 'pagecolor') {
    let cursor = index;
    for (let k = 0; k < 3; k++) {
      const argument = readArg(text, cursor);
      if (!argument) break;
      cursor = argument.end;
    }
    return { text: '', end: cursor };
  }
  if (command === 'overset' || command === 'stackrel') {
    const above = readArg(text, index);
    const base = above ? readArg(text, above.end) : null;
    if (!above || !base) return { text: '', end: base ? base.end : above ? above.end : index };
    return {
      text: convert(base.content, depth + 1) + '^(' + convert(above.content, depth + 1) + ')',
      end: base.end,
    };
  }
  if (command === 'underset') {
    const below = readArg(text, index);
    const base = below ? readArg(text, below.end) : null;
    if (!below || !base) return { text: '', end: base ? base.end : below ? below.end : index };
    return {
      text: convert(base.content, depth + 1) + '_(' + convert(below.content, depth + 1) + ')',
      end: base.end,
    };
  }

  if (NOOP.has(command)) return { text: '', end: index };

  const symbol = GREEK[command] || SIMPLE[command];
  if (symbol !== undefined) return { text: symbol, end: index };

  if (FUNCTIONS.has(command)) return { text: command, end: index };

  let cursor = skipSpaces(text, index);
  if (text[cursor] === '{') {
    const group = readGroup(text, cursor);
    if (group) return { text: convert(group.content, depth + 1), end: group.end };
  }
  return { text: command, end: index };
}

function convert(text, depth) {
  if (depth > 20) return text;
  let output = '';
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '\\') {
      const next = text[i + 1];
      if (next === undefined) {
        output += '\\';
        i++;
        continue;
      }
      if (!/[a-zA-Z]/.test(next)) {
        if (next === '\\') {
          let cursor = i + 2;
          while (cursor < text.length && /\s/.test(text[cursor])) cursor++;
          if (text[cursor] === '[') {
            const bracket = readBracket(text, cursor);
            if (bracket) cursor = bracket.end;
          }
          output += '\n';
          i = cursor;
          continue;
        }
        if (next === '(' || next === ')' || next === '[' || next === ']') {
          i += 2;
          continue;
        }
        const punct = {
          '\\': '\n', ' ': ' ', ',': ' ', ';': ' ', ':': ' ', '!': '', '>': ' ',
          '{': '{', '}': '}', '%': '%', '&': '&', '#': '#', '_': '_', '$': '$',
          '|': '‖', '-': '',
        };
        output += punct[next] !== undefined ? punct[next] : next;
        i += 2;
        continue;
      }
      let cursor = i + 1;
      while (cursor < text.length && /[a-zA-Z]/.test(text[cursor])) cursor++;
      const name = text.slice(i + 1, cursor);
      if (text[cursor] === '*') cursor++;
      const result = handleCommand(name, text, cursor, depth);
      output += result.text;
      i = result.end;
      continue;
    }
    if (ch === '{') {
      const group = readGroup(text, i);
      if (group) {
        output += convert(group.content, depth + 1);
        i = group.end;
        continue;
      }
      i++;
      continue;
    }
    if (ch === '}') {
      i++;
      continue;
    }
    if (ch === '^' || ch === '_') {
      let nextIndex = skipSpaces(text, i + 1);
      const next = text[nextIndex];
      const allowed = next !== undefined && (/[A-Za-z0-9{+\-=(\\)]/.test(next) || /[\u0370-\u03ff]/.test(next));
      if (!allowed) {
        output += ch;
        i++;
        continue;
      }
      const argument = readArg(text, i + 1);
      if (!argument) {
        output += ch;
        i++;
        continue;
      }
      output += formatScript(convert(argument.content, depth + 1), ch === '^' ? 'sup' : 'sub');
      i = argument.end;
      continue;
    }
    if (ch === '$') {
      i++;
      continue;
    }
    if (ch === '&') {
      output += ' ';
      i++;
      continue;
    }
    if (ch === '~') {
      output += ' ';
      i++;
      continue;
    }
    output += ch;
    i++;
  }
  return output;
}

export function latexToText(input) {
  if (input == null) return '';
  const source = String(input).replace(/\r\n?/g, '\n');
  const result = convert(source, 0);
  return result
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]*([×÷·])[ \t]*/g, '$1')
    .trim();
}
