// A tiny Blade compiler covering the subset the KKK views use. Each view becomes a JS
// function (vars, H) => html, where H holds the PHP/Laravel helpers (src/php.js).
//
// Supported: {{ }}, {!! !!}, {{-- --}}, @if/@elseif/@else/@endif, @foreach, @forelse/@empty,
// @include, @extends/@section/@endsection/@yield, @json, @lang, @csrf.
// PHP expressions are translated token by token: $var -> v.var, -> -> ., . -> +, ?: -> ||,
// Class::method / function() -> H.Class.method / H.function().

const DIRECTIVES = new Set([
  "if", "elseif", "else", "endif", "foreach", "endforeach", "forelse", "empty", "endforelse",
  "include", "extends", "section", "endsection", "yield", "json", "lang", "csrf",
]);
const NO_ARGS = new Set(["else", "endif", "endforeach", "endforelse", "endsection", "csrf"]);

export function php2js(expr) {
  const re = /\s+|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|\$[A-Za-z_]\w*|\\?[A-Za-z_][\w\\]*|->|::|\?:|=>|===|!==|==|!=|<=|>=|&&|\|\||\d+(?:\.\d+)?|[-+*/%<>!?:,()[\].=]/gy;
  const toks = [];
  let m;
  while (re.lastIndex < expr.length) {
    const at = re.lastIndex;
    if (!(m = re.exec(expr))) throw new Error(`php2js: cannot tokenize at "${expr.slice(at)}" in: ${expr}`);
    if (!/^\s+$/.test(m[0])) toks.push(m[0]);
  }
  let out = "";
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i], next = toks[i + 1], prev = toks[i - 1];
    if (t[0] === "'") out += JSON.stringify(t.slice(1, -1).replace(/\\(['\\])/g, "$1"));
    else if (t[0] === '"') out += JSON.stringify(JSON.parse(t));
    else if (t[0] === "$") out += "v." + t.slice(1);
    else if (/^[\\A-Za-z_]/.test(t)) {
      const name = t.split("\\").filter(Boolean).pop();
      if (prev === "->" || prev === "::") out += name;                 // property / method name
      else if (["true", "false", "null"].includes(name.toLowerCase())) out += name.toLowerCase();
      else out += "H." + name;                                          // function or class
    } else if (t === "->" || t === "::") out += ".";
    else if (t === "?:") out += "||";
    else if (t === ".") out += "+";
    else out += t;
  }
  return out;
}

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

function splitTop(s, sep) {
  // split on the first top-level occurrence of sep (outside quotes/brackets)
  let depth = 0, q = null;
  for (let j = 0; j < s.length; j++) {
    const c = s[j];
    if (q) { if (c === "\\") j++; else if (c === q) q = null; continue; }
    if (c === "'" || c === '"') q = c;
    else if ("([".includes(c)) depth++;
    else if (")]".includes(c)) depth--;
    else if (depth === 0 && s.startsWith(sep, j)) return [s.slice(0, j), s.slice(j + sep.length)];
  }
  return [s];
}

export function compile(src, name) {
  let code = "let o='';const S={};const stack=[];let ext=null;\n";
  const text = (t) => { if (t) code += `o+=${JSON.stringify(t)};\n`; };
  const loops = [];
  let n = 0;
  const re = /\{\{--[\s\S]*?--\}\}|\{!!([\s\S]+?)!!\}|\{\{([\s\S]+?)\}\}|@([A-Za-z]+)/g;
  let last = 0, m;
  while ((m = re.exec(src))) {
    if (m[3] && !DIRECTIVES.has(m[3])) continue;   // @media, @keyframes, email addresses...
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
      case "if": code += `if(${php2js(args)}){\n`; break;
      case "elseif": code += `}else if(${php2js(args)}){\n`; break;
      case "else": code += "}else{\n"; break;
      case "endif": code += "}\n"; break;
      case "foreach": case "forelse": {
        const [list, target] = splitTop(args, " as ");
        const [a, b] = splitTop(target, "=>").map((x) => x.trim().slice(1));
        const [key, val] = b ? [a, b] : [null, a];
        const id = ++n;
        loops.push(id);
        code += `const p${id}=v;let c${id}=0;for(const [k${id},x${id}] of H.iter(${php2js(list)})){c${id}++;v=Object.create(p${id});` +
          (key ? `v.${key}=k${id};` : "") + `v.${val}=x${id};\n`;
        break;
      }
      case "endforeach": { const id = loops.pop(); code += `}v=p${id};\n`; break; }
      case "empty": { const id = loops[loops.length - 1]; code += `}v=p${id};if(!c${id}){\n`; break; }
      case "endforelse": loops.pop(); code += "}\n"; break;
      case "include": code += `o+=H.view(${php2js(args)},v);\n`; break;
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
  if (loops.length) throw new Error(`${name}: unclosed loop`);
  code += "if(ext){const w=Object.create(v);w.__sections=Object.assign({},v.__sections,S);return H.view(ext,w);}\nreturn o;";
  // Syntax check now rather than in the browser.
  new Function("v", "H", code);
  return `function(v,H){\n${code}\n}`;
}
