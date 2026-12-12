/* Trig engine: exact values, conversions, answer checking and explanations.
   Pure functions only — usable in the browser (window.Trig) and in Node (require). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Trig = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const ANGLES = [0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330, 360];
  // Angles whose degree<->radian conversion isn't "obvious"
  const HARD_CONV = new Set([120, 135, 150, 210, 225, 240, 270, 300, 315, 330]);
  const FNS = ['sin', 'cos', 'tan'];
  const QNAME = ['', 'I', 'II', 'III', 'IV'];

  const gcd = (a, b) => (b ? gcd(b, a % b) : a);

  function radParts(deg) {
    if (deg === 0) return { n: 0, d: 1 };
    const g = gcd(deg, 180);
    return { n: deg / g, d: 180 / g };
  }
  function radKey(deg) {
    const { n, d } = radParts(deg);
    return n === 0 ? '0' : n + '/' + d;
  }
  function radText(deg) {
    const { n, d } = radParts(deg);
    if (n === 0) return '0';
    const num = (n === 1 ? '' : n) + 'π';
    return d === 1 ? num : num + '/' + d;
  }
  function quadrant(deg) {
    if (deg % 90 === 0) return 0; // on an axis
    return Math.floor((deg % 360) / 90) + 1;
  }
  function refAngle(deg) {
    const a = deg % 180;
    return a <= 90 ? a : 180 - a;
  }
  function sinSign(deg) {
    const d = deg % 360;
    if (d === 0 || d === 180) return 0;
    return d < 180 ? 1 : -1;
  }
  function cosSign(deg) {
    const d = deg % 360;
    if (d === 90 || d === 270) return 0;
    return d < 90 || d > 270 ? 1 : -1;
  }

  const SIN_MAG = { 0: '0', 30: '1/2', 45: '√2/2', 60: '√3/2', 90: '1' };
  const TAN_MAG = { 0: '0', 30: '√3/3', 45: '1', 60: '√3' };
  const MAG_NUM = {
    '0': 0, '1/2': 0.5, '√2/2': Math.SQRT2 / 2, '√3/2': Math.sqrt(3) / 2,
    '1': 1, '√3/3': Math.sqrt(3) / 3, '√3': Math.sqrt(3),
  };

  function magOf(fn, deg) {
    const r = refAngle(deg);
    if (fn === 'sin') return SIN_MAG[r];
    if (fn === 'cos') return SIN_MAG[90 - r];
    return cosSign(deg) === 0 ? 'undef' : TAN_MAG[r];
  }
  function signOf(fn, deg) {
    if (fn === 'sin') return sinSign(deg);
    if (fn === 'cos') return cosSign(deg);
    return sinSign(deg) * cosSign(deg);
  }
  /** Exact value key, e.g. '-√3/3', '1/2', '0', 'undef' */
  function value(fn, deg) {
    const mag = magOf(fn, deg);
    if (mag === 'undef') return 'undef';
    const sign = signOf(fn, deg);
    if (mag === '0' || sign === 0) return '0';
    return (sign < 0 ? '-' : '') + mag;
  }
  function valueNum(key) {
    if (key === 'undef') return NaN;
    if (key[0] === '-') return -MAG_NUM[key.slice(1)];
    return MAG_NUM[key];
  }

  // ---------- Problems ----------
  function makeProblem(kind, deg, fn, fmt) {
    if (kind === 'trig') return { id: fn + '|' + deg + '|' + fmt, kind, fn, deg, fmt, answer: value(fn, deg) };
    if (kind === 'd2r') return { id: 'd2r|' + deg, kind, deg, answer: radKey(deg) };
    return { id: 'r2d|' + deg, kind: 'r2d', deg, answer: String(deg) };
  }
  function fromId(id) {
    const p = id.split('|');
    if (p[0] === 'd2r' || p[0] === 'r2d') return makeProblem(p[0], +p[1]);
    return makeProblem('trig', +p[1], p[0], p[2]);
  }
  function allProblems() {
    const out = [];
    for (const deg of ANGLES) {
      for (const fn of FNS) for (const fmt of ['deg', 'rad']) out.push(makeProblem('trig', deg, fn, fmt));
      out.push(makeProblem('d2r', deg));
      out.push(makeProblem('r2d', deg));
    }
    return out;
  }
  function tags(p) {
    const conv = p.kind !== 'trig';
    return {
      tan: p.fn === 'tan', sin: p.fn === 'sin', cos: p.fn === 'cos',
      conv, hardConv: conv && HARD_CONV.has(p.deg),
      q34: p.deg > 180 && p.deg < 360,
    };
  }
  /** category used for colour + stats */
  function category(p) { return p.kind === 'trig' ? p.fn : 'conv'; }

  /** input: value key for trig, 'n/d' for d2r, digit string for r2d */
  function check(p, input) {
    if (p.kind === 'trig') return { correct: input === p.answer };
    if (p.kind === 'r2d') return { correct: parseInt(input, 10) === p.deg };
    const [n, d] = String(input).split('/').map(Number);
    const t = radParts(p.deg);
    if (n === 0 || t.n === 0) return { correct: n === t.n };
    if (n === t.n && d === t.d) return { correct: true };
    if (n * t.d === t.n * d) return { correct: false, note: 'Right value — but simplify the fraction!' };
    return { correct: false };
  }

  // ---------- HTML formatting ----------
  const frac = (n, d) => `<span class="frac"><span>${n}</span><span>${d}</span></span>`;
  const rt = (n) => `√<span class="ol">${n}</span>`;
  function radHTMLParts(n, d) {
    if (n === 0) return '0';
    const num = (n === 1 ? '' : n) + 'π';
    return d === 1 ? num : frac(num, d);
  }
  function radHTML(deg) { const { n, d } = radParts(deg); return radHTMLParts(n, d); }
  function magHTML(m) {
    switch (m) {
      case '1/2': return frac('1', '2');
      case '√2/2': return frac(rt(2), '2');
      case '√3/2': return frac(rt(3), '2');
      case '√3/3': return frac(rt(3), '3');
      case '√3': return rt(3);
      case 'undef': return '<span class="undef">undefined</span>';
      default: return m;
    }
  }
  function valueHTML(v) { return v[0] === '-' ? '−' + magHTML(v.slice(1)) : magHTML(v); }
  function argHTML(p) { return p.fmt === 'rad' ? radHTML(p.deg) : p.deg + '°'; }
  function promptHTML(p) {
    if (p.kind === 'trig') return `<span class="fn">${p.fn}</span>${argHTML(p)}`;
    if (p.kind === 'd2r') return p.deg + '°';
    return radHTML(p.deg);
  }
  function promptText(p) {
    if (p.kind === 'trig') return p.fn + ' ' + (p.fmt === 'rad' ? radText(p.deg) : p.deg + '°');
    if (p.kind === 'd2r') return p.deg + '°';
    return radText(p.deg);
  }
  function answerHTML(p) {
    if (p.kind === 'trig') return valueHTML(p.answer);
    if (p.kind === 'd2r') return radHTML(p.deg);
    return p.deg + '°';
  }
  function answerText(p) {
    if (p.kind === 'trig') return p.answer === 'undef' ? 'undefined' : p.answer.replace('-', '−');
    if (p.kind === 'd2r') return radText(p.deg);
    return p.deg + '°';
  }

  // ---------- Explanations ----------
  const UNIT_FOR_DEN = { 1: 180, 2: 90, 3: 60, 4: 45, 6: 30 };
  const ASTC = ['', 'all three are positive', 'only sin is positive', 'only tan is positive', 'only cos is positive'];

  function refFormula(deg) {
    const q = quadrant(deg), r = refAngle(deg);
    if (q === 1) return `${deg}° (already in Q I)`;
    if (q === 2) return `180° − ${deg}° = ${r}°`;
    if (q === 3) return `${deg}° − 180° = ${r}°`;
    return `360° − ${deg}° = ${r}°`;
  }
  function convDegToRadSteps(deg) {
    const { n, d } = radParts(deg);
    if (n === 0) return { short: '0° = 0 radians', steps: ['0° is 0 radians — no turning at all.'] };
    const unit = UNIT_FOR_DEN[d];
    const steps = [`Multiply by ${frac('π', '180°')}: &nbsp;${deg}° × ${frac('π', '180°')} = ${frac(deg + 'π', 180)} = ${radHTML(deg)}`];
    let short;
    if (n === 1) {
      short = `${deg}° = ${radText(deg)} (memorize!)`;
      steps.push(`Anchor fact: ${deg}° = ${radHTML(deg)}.`);
    } else {
      short = `${deg}° = ${n} × ${unit}°, and ${unit}° = ${radText(unit)} → ${radText(deg)}`;
      steps.push(`Shortcut: ${deg}° = ${n} × ${unit}°, and ${unit}° = ${radHTML(unit)}, so ${deg}° = ${radHTML(deg)}.`);
    }
    if (d === 6) steps.push('Denominator 6 ↔ multiples of 30°.');
    if (d === 4) steps.push('Denominator 4 ↔ multiples of 45°.');
    if (d === 3) steps.push('Denominator 3 ↔ multiples of 60°.');
    return { short, steps };
  }
  function convRadToDegSteps(deg) {
    const { n, d } = radParts(deg);
    if (n === 0) return { short: '0 radians = 0°', steps: ['0 radians is 0°.'] };
    const unit = UNIT_FOR_DEN[d];
    const steps = [`Replace π with 180°: &nbsp;${radHTML(deg)} → ${frac((n === 1 ? '' : n + ' · ') + '180°', d)} = ${deg}°`];
    let short;
    if (n === 1) short = `${radText(deg)} = ${deg}° (memorize!)`;
    else {
      short = `${d === 1 ? 'π' : 'π/' + d} = ${unit}° → ${n} × ${unit}° = ${deg}°`;
      steps.push(`Shortcut: ${radHTMLParts(1, d)} = ${unit}°, so ${radHTML(deg)} = ${n} × ${unit}° = ${deg}°.`);
    }
    return { short, steps };
  }
  function explain(p) {
    if (p.kind === 'd2r') return convDegToRadSteps(p.deg);
    if (p.kind === 'r2d') return convRadToDegSteps(p.deg);

    const { fn, deg } = p;
    const steps = [];
    const D = deg + '°';
    const ans = valueHTML(p.answer);
    if (p.fmt === 'rad' && deg !== 0) {
      const { n, d } = radParts(deg);
      const unit = UNIT_FOR_DEN[d];
      steps.push(n === 1 || d === 1
        ? `Convert first: ${radHTML(deg)} = ${D}.`
        : `Convert first: ${radHTML(deg)} = ${n} × ${unit}° = ${D}.`);
    }
    const q = quadrant(deg);
    const sinV = valueHTML(value('sin', deg)), cosV = valueHTML(value('cos', deg));
    let short;
    if (q === 0) {
      const pt = `(${cosV}, ${sinV})`;
      steps.push(`${D} is on an axis. The unit-circle point is ${pt} = (cos, sin).`);
      if (fn === 'sin') steps.push(`sin = y-coordinate = ${ans}.`);
      if (fn === 'cos') steps.push(`cos = x-coordinate = ${ans}.`);
      if (fn === 'tan') {
        if (p.answer === 'undef') steps.push(`tan = y ÷ x = ${sinV} ÷ 0 → can't divide by 0, so tan ${D} is <b>undefined</b>.`);
        else steps.push(`tan = y ÷ x = 0 ÷ ${cosV} = 0.`);
      }
      short = fn === 'tan'
        ? `point ${pt} → tan = y/x = ${ans}`
        : `point ${pt} → ${fn} = ${fn === 'sin' ? 'y' : 'x'} = ${ans}`;
    } else {
      const r = refAngle(deg);
      const sign = signOf(fn, deg);
      steps.push(`${D} is in Quadrant ${QNAME[q]}. Reference angle: ${refFormula(deg)}.`);
      steps.push(`Signs (All Students Take Calculus): in Q ${QNAME[q]}, ${ASTC[q]} → ${fn} is <b>${sign > 0 ? 'positive' : 'negative'}</b>.`);
      steps.push(`${fn} ${r}° = ${magHTML(magOf(fn, r))}, so ${fn} ${D} = ${ans}.`);
      if (fn === 'tan') {
        steps.push(`Check: tan = sin ÷ cos = (${sinV}) ÷ (${cosV}) = ${ans}.`);
        steps.push(`Tan ladder: tan 30° = ${magHTML('√3/3')} (small), tan 45° = 1, tan 60° = ${rt(3)} (big).`);
      }
      short = `Q ${QNAME[q]} · ref ${r}° · ${fn} is ${sign > 0 ? '+' : '−'}`;
    }
    return { short, steps };
  }

  return {
    ANGLES, HARD_CONV, FNS, QNAME,
    radParts, radKey, radText, quadrant, refAngle, value, valueNum, sinSign, cosSign,
    makeProblem, fromId, allProblems, tags, category, check,
    frac, rt, radHTML, radHTMLParts, magHTML, valueHTML, promptHTML, promptText, answerHTML, answerText,
    explain,
  };
});
