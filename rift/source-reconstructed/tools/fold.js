const fs = require('fs');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;
const generate = require('@babel/generator').default;
const t = require('@babel/types');

const inFile = process.argv[2];
const outFile = process.argv[3];
const src = fs.readFileSync(inFile, 'utf8');
const ast = parser.parse(src, { sourceType: 'script', allowReturnOutsideFunction: true, errorRecovery: true });

function evalPath(path) {
  try {
    const ev = path.evaluate();
    if (ev.confident && (typeof ev.value === 'string' || typeof ev.value === 'number')) return ev;
  } catch (e) {}
  return null;
}

const ops = ['+', '-', '*', '/', '%', '**', '<<', '>>', '>>>', '|', '&', '^'];

for (let pass = 0; pass < 6; pass++) {
  let changed = 0;

  traverse(ast, {
    BinaryExpression(path) {
      const node = path.node;
      if (ops.indexOf(node.operator) === -1) return;
      if (!t.isLiteral(node.left) && !t.isBinaryExpression(node.left) && !t.isUnaryExpression(node.left)) return;
      if (!t.isLiteral(node.right) && !t.isBinaryExpression(node.right) && !t.isUnaryExpression(node.right)) return;

      if (node.operator === '+' && (t.isStringLiteral(node.left) || t.isStringLiteral(node.right))) {
        const ev = evalPath(path);
        if (ev) {
          path.replaceWith(t.stringLiteral(String(ev.value)));
          changed++;
        }
        return;
      }

      const ev = evalPath(path);
      if (ev) {
        path.replaceWith(t.valueToNode(ev.value));
        changed++;
      }
    },

    UnaryExpression(path) {
      const op = path.node.operator;
      if (op === '!' || op === 'void' || op === 'typeof') return;
      if (!t.isLiteral(path.node.argument)) return;
      const ev = evalPath(path);
      if (ev) {
        path.replaceWith(t.valueToNode(ev.value));
        changed++;
      }
    },

    TemplateLiteral(path) {
      if (path.node.expressions.length) return;
      path.replaceWith(t.stringLiteral(path.node.quasis[0].value.cooked));
      changed++;
    }
  });

  if (!changed) break;
}

const out = generate(ast, { jsescOption: { minimal: true }, comments: false }).code;
fs.writeFileSync(outFile, out);
console.log(outFile, out.length);
