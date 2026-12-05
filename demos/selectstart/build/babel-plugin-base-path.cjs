/*
 * Babel plugin that lets the original Selectstart frontend run from a sub-path
 * (e.g. /projects/selectstart) without editing its source:
 *
 *  - root-relative string / template literals ("/boards", `/board/${id}`) are
 *    prefixed with the base path, except where they are compared or used as
 *    search arguments (split("/"), includes("/x"), === "/boards" ...);
 *  - reads of location.pathname return the path *without* the base path, so
 *    route checks like pathname.split("/")[1] === "board" keep working;
 *  - assignments to location / location.href, window.open, history.pushState
 *    etc. are routed through window.__ssUrl() which adds the base path and
 *    intercepts external OAuth redirects for the demo.
 *
 * Only files under the ss_v2 resources/js folder are transformed.
 */
module.exports = function basePathPlugin({ types: t }, opts) {
  const base = opts.base;
  const include = (opts.include || '').replace(/\\/g, '/').toLowerCase();

  const NO_PREFIX_METHODS = new Set(['includes', 'startsWith', 'endsWith', 'indexOf', 'lastIndexOf', 'split', 'replace', 'replaceAll', 'match', 'search', 'join', 'test']);
  const COMPARE = new Set(['==', '===', '!=', '!==']);

  const isLocation = (node) =>
    (t.isIdentifier(node, { name: 'location' })) ||
    (t.isMemberExpression(node) && !node.computed && t.isIdentifier(node.property, { name: 'location' }) &&
      (t.isIdentifier(node.object, { name: 'window' }) || t.isIdentifier(node.object, { name: 'document' })));

  const isPathLike = (s) => typeof s === 'string' && s.startsWith('/') && !s.startsWith('//') && !s.startsWith(base + '/') && s !== base;
  const call = (name, arg) =>
    t.callExpression(t.memberExpression(t.identifier('window'), t.identifier(name)), arg ? [arg] : []);

  /** Should the literal at `path` (a StringLiteral / TemplateLiteral) be prefixed? */
  function shouldPrefix(path, value) {
    if (!isPathLike(value)) return false;
    // walk up through a "+" concatenation chain – only the left-most operand is a path start
    let child = path;
    let parent = path.parentPath;
    while (parent && parent.isBinaryExpression({ operator: '+' })) {
      if (parent.node.left !== child.node) return false;
      child = parent;
      parent = parent.parentPath;
    }
    if (!parent) return false;
    const p = parent.node;
    if (parent.isImportDeclaration() || parent.isExportNamedDeclaration() || parent.isExportAllDeclaration()) return false;
    if (parent.isCallExpression() && (t.isIdentifier(p.callee, { name: 'require' }) || t.isImport(p.callee))) return false;
    if (parent.isBinaryExpression() && COMPARE.has(p.operator)) return false;
    if (parent.isSwitchCase()) return false;
    if (parent.isObjectProperty() && p.key === child.node) return false;
    if (parent.isCallExpression() && t.isMemberExpression(p.callee) && !p.callee.computed &&
      t.isIdentifier(p.callee.property) && NO_PREFIX_METHODS.has(p.callee.property.name)) return false;
    if (parent.isNewExpression() && t.isIdentifier(p.callee, { name: 'RegExp' })) return false;
    // a bare "/" is too ambiguous unless it's clearly a link target
    if (value === '/' && child.node === path.node) {
      return parent.isJSXAttribute() || parent.isJSXExpressionContainer() || parent.isObjectProperty() ||
        parent.isConditionalExpression() || parent.isAssignmentExpression() || parent.isReturnStatement();
    }
    // API calls are answered by the mock adapter either way; keep them readable
    if (value.startsWith('/api/') || value === '/api') return false;
    return true;
  }

  return {
    name: 'selectstart-base-path',
    visitor: {
      Program(path, state) {
        const file = (state.filename || state.file.opts.filename || '').replace(/\\/g, '/').toLowerCase();
        state.skip = !include || !file.includes(include);
      },
      StringLiteral(path, state) {
        if (state.skip || path.node.__ssDone) return;
        const v = path.node.value;
        if (!shouldPrefix(path, v)) return;
        const n = t.stringLiteral(v === '/' ? base + '/' : base + v);
        n.__ssDone = true;
        path.replaceWith(n);
      },
      TemplateLiteral(path, state) {
        if (state.skip || path.node.__ssDone) return;
        const first = path.node.quasis[0];
        const v = first.value.cooked;
        if (!shouldPrefix(path, v)) return;
        first.value = { raw: base + first.value.raw, cooked: base + first.value.cooked };
        path.node.__ssDone = true;
      },
      JSXAttribute(path, state) {
        // href="/boards" in JSX is a JSXAttribute with a StringLiteral value; handled by StringLiteral,
        // but JSX string values need to stay StringLiteral nodes – nothing else to do here.
        if (state.skip) return;
      },
      MemberExpression(path, state) {
        if (state.skip) return;
        const n = path.node;
        if (n.computed || !t.isIdentifier(n.property, { name: 'pathname' }) || !isLocation(n.object)) return;
        // don't touch assignment targets
        if (path.parentPath.isAssignmentExpression() && path.parentPath.node.left === n) return;
        path.replaceWith(call('__ssPath'));
      },
      AssignmentExpression(path, state) {
        if (state.skip) return;
        const { left, right } = path.node;
        const target = isLocation(left) ||
          (t.isMemberExpression(left) && !left.computed && t.isIdentifier(left.property, { name: 'href' }) && isLocation(left.object));
        if (!target || right.__ssWrapped) return;
        const wrapped = call('__ssUrl', right);
        wrapped.__ssWrapped = true;
        path.node.right = wrapped;
      },
      CallExpression(path, state) {
        if (state.skip) return;
        const { callee, arguments: args } = path.node;
        if (!t.isMemberExpression(callee) || callee.computed || !t.isIdentifier(callee.property)) return;
        const name = callee.property.name;
        let idx = -1;
        if ((name === 'assign' || name === 'replace') && isLocation(callee.object)) idx = 0;
        else if (name === 'open' && t.isIdentifier(callee.object, { name: 'window' })) idx = 0;
        else if ((name === 'pushState' || name === 'replaceState') &&
          (t.isIdentifier(callee.object, { name: 'history' }) ||
            (t.isMemberExpression(callee.object) && t.isIdentifier(callee.object.property, { name: 'history' })))) idx = 2;
        if (idx < 0 || !args[idx] || args[idx].__ssWrapped) return;
        const wrapped = call('__ssUrl', args[idx]);
        wrapped.__ssWrapped = true;
        args[idx] = wrapped;
      },
    },
  };
};
