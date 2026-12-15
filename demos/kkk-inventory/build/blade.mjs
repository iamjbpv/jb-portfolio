// A small Blade compiler covering what the KKK Inventory views use. Each view becomes a JS
// function (vars, H) => html, where H holds the PHP/Laravel helpers (src/php.js).
//
// Grown from the ticketing demo's compiler: the report templates do their totals in @php blocks,
// so this one also translates simple PHP statements (assignments, if/else, foreach, echo,
// array literals and closures) and adds @switch, @for and @php.
// As in PHP, variables are shared by the whole template: a loop variable outlives its loop.

const DIRECTIVES = new Set([
  "if", "elseif", "else", "endif", "foreach", "endforeach", "forelse", "empty", "endforelse", "for", "endfor",
  "switch", "case", "default", "break", "endswitch", "php", "endphp",
  "include", "extends", "section", "endsection", "yield", "json", "lang", "csrf",
]);
const NO_ARGS = new Set(["else", "endif", "endforeach", "endforelse", "endfor", "default", "break", "endswitch", "php", "endphp", "endsection", "csrf"]);

function tokenize(src) {
  const re = /\s+|\/\/[^\n]*|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|\$[A-Za-z_]\w*|\\?[A-Za-z_][\w\\]*|->|::|\?:|=>|===|!==|==|!=|<=|>=|&&|\|\||\+\+|--|\.=|\+=|-=|\d+(?:\.\d+)?|[-+*/%<>!?:,()[\].=;{}]/gy;
  const toks = [];
  let m;
  while (re.lastIndex < src.length) {
    const at = re.lastIndex;
    if (!(m = re.exec(src))) throw new Error(`php2js: cannot tokenize at "${src.slice(at, at + 60)}"`);
    if (!/^(\s|\/\/)/.test(m[0])) toks.push(m[0]);
  }
  return toks;
}

const OPEN = { "(": ")", "[": "]", "{": "}" };
function close(toks, i) {                       // index of the bracket that closes toks[i]
  let depth = 0;
  for (let j = i; j < toks.length; j++) {
    if (OPEN[toks[j]]) depth++;
    else if (")]}".includes(toks[j]) && --depth === 0) return j;
  }
  throw new Error("php2js: unbalanced " + toks[i]);
}
function split(toks, sep) {                     // split on top-level separators
  const out = [[]];
  let depth = 0;
  for (const t of toks) {
    if (OPEN[t]) depth++;
    else if (")]}".includes(t)) depth--;
    if (depth === 0 && t === sep) out.push([]);
    else out[out.length - 1].push(t);
  }
  return out.filter((p) => p.length);
}

function literal(toks) {                        // contents of [ ... ] or array( ... )
  const parts = split(toks, ",").map((p) => split(p, "=>"));
  if (!parts.some((p) => p.length === 2)) return "[" + parts.map((p) => trans(p[0])).join(",") + "]";
  return "{" + parts.map(([k, val]) => `[${trans(k)}]:${trans(val)}`).join(",") + "}";
}

function trans(toks) {
  let out = "";
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i], prev = toks[i - 1];
    if (t[0] === "'") { out += JSON.stringify(t.slice(1, -1).replace(/\\(['\\])/g, "$1")); continue; }
    if (t[0] === '"') { out += JSON.stringify(JSON.parse(t)); continue; }
    if (t[0] === "$") { out += "v." + t.slice(1); continue; }
    if (t === "[" && (prev === undefined || /^(\(|,|=|=>|\?|:|return|\[|\{|;)$/.test(prev))) {
      const end = close(toks, i);
      out += literal(toks.slice(i + 1, end)); i = end; continue;
    }
    if (/^[\\A-Za-z_]/.test(t)) {
      const name = t.split("\\").filter(Boolean).pop();
      if (prev === "->" || prev === "::") { out += name; continue; }
      const low = name.toLowerCase();
      if (["true", "false", "null"].includes(low)) { out += low; continue; }
      if (["return", "new", "else"].includes(low)) { out += low + " "; continue; }
      if (low === "if") { out += "if"; continue; }
      if (low === "elseif") { out += "else if"; continue; }
      if (low === "array" && toks[i + 1] === "(") {
        const end = close(toks, i + 1);
        out += literal(toks.slice(i + 2, end)); i = end; continue;
      }
      if (low === "echo") {
        let j = i + 1;
        while (j < toks.length && toks[j] !== ";") j++;
        out += `o+=H.raw(${trans(toks.slice(i + 1, j))});`; i = j; continue;
      }
      if (low === "foreach") {
        const end = close(toks, i + 1);
        out += loopHead(toks.slice(i + 2, end)); i = end + 1; continue;   // skips the "{"
      }
      if (low === "function") {
        const pe = close(toks, i + 1);
        const params = toks.slice(i + 2, pe).filter((x) => x[0] === "$").map((x) => x.slice(1));
        let j = pe + 1;
        if (toks[j] === "use") j = close(toks, j + 1) + 1;
        const be = close(toks, j);
        out += `(p=>function(${params.map((_, k) => "a" + k)}){const v=Object.create(p);${params.map((p, k) => `v.${p}=a${k};`).join("")}${trans(toks.slice(j + 1, be))}})(v)`;
        i = be; continue;
      }
      out += "H." + name; continue;
    }
    if (t === "->" || t === "::") out += ".";
    else if (t === "?:") out += "||";
    else if (t === ".") out += "+";
    else if (t === ".=") out += "+=";
    else out += t;
  }
  return out;
}

let uid = 0;
function loopHead(toks, counter) {              // $list as $key => $value
  const k = toks.lastIndexOf("as");
  const target = split(toks.slice(k + 1), "=>").map((x) => x[0].slice(1));
  const [key, val] = target.length === 2 ? target : [null, target[0]];
  const id = ++uid;
  return `for(const [k${id},x${id}] of H.iter(${trans(toks.slice(0, k))})){` +
    (counter ? `${counter}++;` : "") + (key ? `v.${key}=k${id};` : "") + `v.${val}=x${id};`;
}

export const php2js = (src) => trans(tokenize(src));

function readArgs(src, i) {
  // src[i] === "(" ; returns [inner, indexAfterClose]
  let depth = 0, j = i, q = null;
  for (; j < src.length; j++) {
    const c = src[j];
    if (q) { if (c === "\\") j++; else if (c === q) q = null; continue; }
    if (c === "'" || c === '"') q = c;
    else if (c === "(") depth++;
    else if (c === ")" && --depth === 0) return [src.slice(i + 1, j), j + 1];
  }
  throw new Error("unbalanced directive arguments near: " + src.slice(i, i + 80));
}

export function compile(src, name) {
  let code = "let o='';const S={};const stack=[];let ext=null;\n";
  let skipText = false;                         // between @switch and its first @case
  const text = (t) => { if (t && !skipText) code += `o+=${JSON.stringify(t)};\n`; };
  const empties = [];
  let depth = 0;
  const re = /\{\{--[\s\S]*?--\}\}|\{!!([\s\S]+?)!!\}|\{\{([\s\S]+?)\}\}|@([A-Za-z]+)/g;
  let last = 0, m;
  while ((m = re.exec(src))) {
    if (m[3] && !DIRECTIVES.has(m[3])) continue;   // @media, @page, email addresses...
    text(src.slice(last, m.index));
    last = re.lastIndex;
    if (m[0].startsWith("{{--")) continue;
    if (m[1] !== undefined) { code += `o+=H.raw(${php2js(m[1].trim())});\n`; continue; }
    if (m[2] !== undefined) { code += `o+=H.e(${php2js(m[2].trim())});\n`; continue; }

    const d = m[3];
    let args = null;
    if (!NO_ARGS.has(d)) {
      let k = re.lastIndex;
      while (src[k] === " ") k++;
      if (src[k] === "(") { [args, re.lastIndex] = readArgs(src, k); last = re.lastIndex; }
    }
    switch (d) {
      case "php": {
        const end = src.indexOf("@endphp", last);
        if (end < 0) throw new Error(`${name}: @php without @endphp`);
        code += php2js(src.slice(last, end)) + "\n";
        last = re.lastIndex = end + "@endphp".length;
        break;
      }
      case "if": depth++; code += `if(${php2js(args)}){\n`; break;
      case "elseif": code += `}else if(${php2js(args)}){\n`; break;
      case "else": code += "}else{\n"; break;
      case "endif": depth--; code += "}\n"; break;
      case "switch": depth++; code += `switch(String(${php2js(args)})){\n`; skipText = true; break;
      case "case": skipText = false; code += `case String(${php2js(args)}):\n`; break;
      case "default": skipText = false; code += "default:\n"; break;
      case "break": code += "break;\n"; break;
      case "endswitch": depth--; skipText = false; code += "}\n"; break;
      case "for": depth++; code += `for(${php2js(args)}){\n`; break;
      case "foreach": depth++; code += loopHead(tokenize(args)) + "\n"; break;
      case "forelse": { depth++; const c = "n" + ++uid; empties.push(c); code += `let ${c}=0;` + loopHead(tokenize(args), c) + "\n"; break; }
      case "endforeach": case "endfor": depth--; code += "}\n"; break;
      case "empty": code += `}if(!${empties[empties.length - 1]}){\n`; break;
      case "endforelse": depth--; empties.pop(); code += "}\n"; break;
      case "include": code += `o+=H.view(${php2js(args)},Object.create(v));\n`; break;
      case "extends": code += `ext=${php2js(args)};\n`; break;
      case "section": code += `stack.push([${php2js(args)},o]);o='';\n`; break;
      case "endsection": code += "{const [nm,prev]=stack.pop();S[nm]=o;o=prev;}\n"; break;
      case "yield": code += `o+=(v.__sections&&v.__sections[${php2js(args)}])||'';\n`; break;
      case "json": code += `o+=JSON.stringify(${php2js(args)});\n`; break;
      case "lang": code += `o+=H.e(H.lang(${php2js(args)}));\n`; break;
      case "csrf": code += "o+=H.csrf_field().__html;\n"; break;
    }
  }
  text(src.slice(last));
  if (depth) throw new Error(`${name}: unclosed block`);
  code += "if(ext){const w=Object.create(v);w.__sections=Object.assign({},v.__sections,S);return H.view(ext,w);}\nreturn o;";
  try { new Function("v", "H", code); }         // syntax check now rather than in the browser
  catch (err) { throw new Error(`${name}: ${err.message}\n${code.slice(0, 4000)}`); }
  return `function(v,H){\n${code}\n}`;
}
