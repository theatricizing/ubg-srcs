const fs = require('fs');
const vm = require('vm');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;
const generate = require('@babel/generator').default;
const t = require('@babel/types');

const inFile = process.argv[2];
const outFile = process.argv[3];
const src = fs.readFileSync(inFile, 'utf8');
const ast = parser.parse(src, { sourceType: 'script', allowReturnOutsideFunction: true, errorRecovery: true });
const code = (node) => generate(node, { compact: true }).code;

const sandbox = {
  console: console,
  parseInt: parseInt,
  parseFloat: parseFloat,
  isNaN: isNaN,
  encodeURIComponent: encodeURIComponent,
  decodeURIComponent: decodeURIComponent
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
sandbox.self = sandbox;
const ctx = vm.createContext(sandbox);

for (const node of ast.program.body) {
  if (node.type === 'FunctionDeclaration' && node.id) {
    try { vm.runInContext(code(node), ctx, { timeout: 2000 }); } catch (e) {}
  }
}

for (const node of ast.program.body) {
  if (node.type === 'VariableDeclaration') {
    try { vm.runInContext(code(node), ctx, { timeout: 2000 }); } catch (e) {}
  }
}

for (const node of ast.program.body) {
  if (node.type === 'ExpressionStatement') {
    try { vm.runInContext(code(node), ctx, { timeout: 5000 }); } catch (e) { console.error('rot', e.message); }
    break;
  }
}

const decoders = new Set();
for (const node of ast.program.body) {
  if (node.type !== 'FunctionDeclaration' || !node.id) continue;
  if (!sandbox[node.id.name] || typeof sandbox[node.id.name] !== 'function') continue;
  const body = code(node);
  if (/abcdefghijklmnopqrstuvwxyz|\\x61\\x62\\x63\\x64|charAt/.test(body) && /===undefined/.test(body.replace(/\s/g, ''))) {
    decoders.add(node.id.name);
  }
}
console.error('decoders:', [...decoders].join(','));

function findDecoder(name, scope) {
  if (decoders.has(name)) return name;
  for (let i = 0; i < 8; i++) {
    const binding = scope.getBinding(name);
    if (!binding || !binding.path.isVariableDeclarator()) return null;
    const init = binding.path.node.init;
    if (!init || init.type !== 'Identifier') return null;
    if (decoders.has(init.name)) return init.name;
    name = init.name;
    scope = binding.scope;
  }
  return null;
}

let decoded = 0;

for (let pass = 0; pass < 12; pass++) {
  let changed = 0;

  traverse(ast, {
    Identifier(path) {
      if (!path.isReferencedIdentifier()) return;
      if (decoders.has(path.node.name)) return;
      const name = findDecoder(path.node.name, path.scope);
      if (name) {
        path.node.name = name;
        changed++;
      }
    }
  });

  traverse(ast, {
    MemberExpression(path) {
      if (path.node.computed) return;
      if (path.node.object.type !== 'Identifier') return;
      if (path.node.property.type !== 'Identifier') return;
      const binding = path.scope.getBinding(path.node.object.name);
      if (!binding || !binding.path.isVariableDeclarator()) return;
      const init = binding.path.node.init;
      if (!init || init.type !== 'ObjectExpression') return;
      let value = null;
      for (const prop of init.properties) {
        if (prop.type !== 'ObjectProperty') continue;
        let key = null;
        if (prop.key.type === 'Identifier') key = prop.key.name;
        else if (prop.key.type === 'StringLiteral') key = prop.key.value;
        if (key === path.node.property.name) {
          value = prop.value;
          break;
        }
      }
      if (!value) return;
      if (value.type === 'StringLiteral' || value.type === 'NumericLiteral') {
        path.replaceWith(t.cloneNode(value));
        changed++;
      } else if (value.type === 'UnaryExpression' && value.operator === '-' && value.argument.type === 'NumericLiteral') {
        path.replaceWith(t.numericLiteral(-value.argument.value));
        changed++;
      }
    }
  });

  traverse(ast, {
    CallExpression(path) {
      const callee = path.node.callee;
      if (callee.type !== 'Identifier' || !decoders.has(callee.name)) return;
      const args = path.node.arguments;
      if (!args.length || args.length > 2) return;

      const vals = [];
      for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        if (arg.type === 'StringLiteral' || arg.type === 'NumericLiteral') {
          vals.push(arg.value);
          continue;
        }
        let ev;
        try { ev = path.get('arguments')[i].evaluate(); } catch (e) { return; }
        if (!ev.confident) return;
        vals.push(ev.value);
      }

      let result;
      try { result = sandbox[callee.name].apply(null, vals); } catch (e) { return; }
      if (typeof result === 'string') {
        path.replaceWith(t.stringLiteral(result));
        decoded++;
        changed++;
      }
    }
  });

  if (!changed) break;
}

const out = generate(ast, { jsescOption: { minimal: true }, comments: false }).code;
fs.writeFileSync(outFile, out);
console.error('strings', decoded, 'bytes', out.length);
