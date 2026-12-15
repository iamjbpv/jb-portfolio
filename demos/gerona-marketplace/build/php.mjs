// Compiles the marketplace's CodeIgniter views (plain PHP templates) to JS functions.
// Covers what those views use: echo, foreach, if/else, assignments, ternaries, a few built-ins,
// $this->session and $_GET. Anything it does not know is a build error.

const FUNCS = ["count", "number_format", "base_url", "round"];

function tokens(src, where) {
  const out = [];
  const re = /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|\$\w+|\w+(?:\.\d+)?|->|=>|[=!]==?|[-+*/.]=|&&|\|\||[-+*/.%<>=!?:;,(){}\[\]]/gy;
  let i = 0;
  while (i < src.length) {
    re.lastIndex = i;
    const m = re.exec(src);
    if (!m) throw new Error(`${where}: cannot read PHP near: ${src.slice(i, i + 60)}`);
    i = re.lastIndex;
    if (!/^(\s|\/\/|\/\*)/.test(m[0])) out.push(m[0]);
  }
  return out;
}

function expr(ts, where) {
  let js = "";
  for (let i = 0; i < ts.length; i++) {
    const t = ts[i];
    if (t === "$this") {
      if (ts[i + 1] !== "->" || ts[i + 2] !== "session") throw new Error(`${where}: $this used for something else`);
      js += "S"; i += 2;
    } else if (t === "$_GET") js += "G";
    else if (t[0] === "$") js += `V.${t.slice(1)}`;
    else if (t === "->") js += ".";
    else if (t === ".") js += " + ";
    else if (t === "NULL" || t === "null") js += "null";
    else if (/^[A-Za-z_]/.test(t) && ts[i - 1] !== "->") {
      if (!FUNCS.includes(t)) throw new Error(`${where}: unknown name ${t}`);
      js += `P.${t}`;
    } else js += t;
  }
  return js;
}

function code(src, where) {
  const ts = tokens(src, where);
  let js = "", i = 0;
  const group = () => {
    // ts[i] is "(": returns what is inside and moves past the matching ")"
    let depth = 0; const from = i + 1;
    for (; i < ts.length; i++) {
      if (ts[i] === "(") depth++;
      else if (ts[i] === ")" && --depth === 0) return ts.slice(from, i++);
    }
    throw new Error(`${where}: unbalanced (`);
  };
  while (i < ts.length) {
    const t = ts[i];
    if (t === ";") { i++; continue; }
    if (t === "{" || t === "}") { js += t; i++; continue; }
    if (t === "else") { js += " else "; i++; continue; }
    if (t === "if") { i++; js += `if (${expr(group(), where)}) `; continue; }
    if (t === "foreach") {
      i++;
      const g = group(), as = g.indexOf("as");
      if (ts[i] !== "{") throw new Error(`${where}: foreach without {`);
      i++;
      js += `for (const it of P.list(${expr(g.slice(0, as), where)})) { V.${g[as + 1].slice(1)} = it;`;
      continue;
    }
    let end = i;
    while (end < ts.length && ts[end] !== ";") end++;
    const st = ts.slice(i, end);
    js += st[0] === "echo" ? `o.push(P.str(${expr(st.slice(1), where)}));` : `${expr(st, where)};`;
    i = end;
  }
  return js;
}

export function compile(src, where) {
  let js = "function(V,S,G,P){const o=[];", at = 0;
  for (const m of src.matchAll(/<\?(?:php|=)?([\s\S]*?)(?:\?>\r?\n?|$(?![\s\S]))/g)) {
    if (m.index > at) js += `o.push(${JSON.stringify(src.slice(at, m.index))});`;
    js += code(m[1], where) + "\n";
    at = m.index + m[0].length;
  }
  js += `o.push(${JSON.stringify(src.slice(at))});return o.join("");}`;
  try { new Function(`return ${js}`); } catch (e) { throw new Error(`${where}: ${e.message}\n${js}`); }
  return js;
}
