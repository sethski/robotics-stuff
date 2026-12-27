import { api, constants, startBoard, type Board, type Instruction } from './runtimeBoard';
import { SketchError, tokenize, type Token } from './runtimeTokens';

export { SketchError };

type Expression = { read: (board: Board) => number; decimal: boolean };
type Variable = Expression & { slot: number; constant: boolean; convert: (n: number) => number };

const types = new Map<string, (n: number) => number>([
  ['int', Math.trunc], ['short', Math.trunc], ['long', Math.trunc],
  ['uint8_t', n => n & 255], ['byte', n => n & 255],
  ['uint16_t', n => n & 65535], ['uint32_t', n => n >>> 0],
  ['float', Number], ['double', Number],
  ['bool', n => Number(!!n)], ['boolean', n => Number(!!n)],
]);
// Reject C++ keywords even when the corresponding language feature is outside this subset.
const keywords = new Set([...types.keys(), 'Serial', 'setup', 'loop', ...`
  alignas alignof and and_eq asm auto bitand bitor break case catch char char16_t char32_t
  class compl const constexpr const_cast continue decltype default delete do dynamic_cast
  else enum explicit export extern for friend goto if inline mutable namespace new noexcept
  not not_eq nullptr operator or or_eq private protected public register reinterpret_cast
  return signed sizeof static static_assert static_cast struct switch template this thread_local
  throw try typedef typeid typename union unsigned using virtual void volatile wchar_t while xor xor_eq
`.trim().split(/\s+/)]);
const precedence = new Map([
  ['||', 1], ['&&', 2], ['==', 3], ['!=', 3],
  ['>', 4], ['>=', 4], ['<', 4], ['<=', 4],
  ['+', 5], ['-', 5], ['*', 6], ['/', 6], ['%', 6],
]);

function finite(n: number, line: number) {
  if (!Number.isFinite(n)) throw new SketchError(line, 'Number outside the supported range.');
  return n;
}

function literal(n: number, decimal = false): Expression {
  return { read: () => n, decimal };
}

function binary(a: Expression, op: Token, b: Expression): Expression {
  if (op.text === '%' && (a.decimal || b.decimal)) {
    throw new SketchError(op.line, 'Use integers on both sides of %.');
  }
  const decimal = (a.decimal || b.decimal) && precedence.get(op.text)! >= 5;
  return {
    decimal,
    read(board) {
      const x = a.read(board);
      if (op.text === '&&') return Number(!!x && !!b.read(board));
      if (op.text === '||') return Number(!!x || !!b.read(board));
      const y = b.read(board);
      if ((op.text === '/' || op.text === '%') && y === 0) {
        throw new SketchError(op.line, 'Cannot divide by zero.');
      }
      switch (op.text) {
        case '==': return Number(x === y);
        case '!=': return Number(x !== y);
        case '>': return Number(x > y);
        case '>=': return Number(x >= y);
        case '<': return Number(x < y);
        case '<=': return Number(x <= y);
        case '+': return finite(x + y, op.line);
        case '-': return finite(x - y, op.line);
        case '*': return finite(x * y, op.line);
        case '/': return finite(decimal ? x / y : Math.trunc(x / y), op.line);
        case '%': return x % y;
        default: throw new SketchError(op.line, 'Unsupported operator.');
      }
    },
  };
}

/** Resolve names to numeric slots and build a bounded sequence of board operations.
 * Sketch text never becomes host code. Each run gets a new board and slot array. */
export function compileSketch(source: string) {
  const tokens = tokenize(source);
  const globals: Instruction[] = [];
  const functions = new Map<string, Instruction[]>();
  const scopes: Map<string, Variable>[] = [new Map()];
  let code = globals;
  let cursor = 0;
  let slotCount = 0;
  let expressionStart = 0;

  const peek = () => tokens[cursor];
  function take(text: string) {
    if (peek().text !== text) return false;
    cursor++;
    return true;
  }
  function expect(text: string) {
    if (take(text)) return;
    const after = text === ';' ? tokens[cursor - 1] : peek();
    throw new SketchError(after.line, `Expected "${text}".`);
  }
  function identifier() {
    const token = peek();
    if (!/^[a-zA-Z_]/.test(token.text)) throw new SketchError(token.line, 'Expected a name.');
    cursor++;
    return token;
  }
  function variable({ text, line }: Token) {
    for (let i = scopes.length - 1; i >= 0; i--) {
      const found = scopes[i].get(text);
      if (found) return found;
    }
    throw new SketchError(line, `Unknown name "${text}". Declare it first.`);
  }

  function call(name: string, line: number, depth: number, statement = false): Expression {
    const fn = api.get(name);
    if (!fn) throw new SketchError(line, `Unsupported function "${name}".`);
    if (fn.action && !statement) throw new SketchError(line, `${name} does not return a value.`);
    expect('(');
    const args: Expression[] = [];
    if (!take(')')) {
      do { args.push(expression(1, depth)); } while (take(','));
      expect(')');
    }
    if (!fn.arity.includes(args.length)) {
      throw new SketchError(line, `${name} expects ${fn.arity.join(' or ')} argument(s).`);
    }
    return {
      decimal: ['abs', 'min', 'max', 'constrain'].includes(name) && args.some(arg => arg.decimal),
      read: board => finite(fn.run(board, args.map(arg => arg.read(board)), line) ?? 0, line),
    };
  }

  function primary(depth: number): Expression {
    const token = peek();
    const { text, line } = token;
    if (take('(')) {
      const inner = expression(1, depth + 1);
      expect(')');
      return inner;
    }
    if (take('!') || take('-') || take('+')) {
      const arg = expression(7, depth + 1);
      if (text === '+') return arg;
      if (text === '!') return { decimal: false, read: b => Number(!arg.read(b)) };
      return { decimal: arg.decimal, read: b => -arg.read(b) };
    }
    if (/^(\d|\.\d)/.test(text)) {
      cursor++;
      if (/^0\d+$/.test(text)) {
        throw new SketchError(line, 'Remove the leading zero. Octal integers are unsupported.');
      }
      const decimal = !/^0x/i.test(text) && /[.eE]/.test(text);
      return literal(finite(Number(text), line), decimal);
    }
    if (!/^[a-zA-Z_]/.test(text)) throw new SketchError(line, 'Expected a numeric expression.');
    cursor++;
    if (peek().text === '(') return call(text, line, depth + 1);
    const value = constants.get(text);
    return value === undefined ? variable(token) : literal(value);
  }

  function expression(min = 1, depth = 0): Expression {
    if (depth === 0) expressionStart = cursor;
    // Bound both recursive descent and the evaluation depth of long left-associative chains.
    if (depth > 48 || cursor - expressionStart > 256) {
      throw new SketchError(peek().line, 'Split this expression into smaller steps.');
    }
    let left = primary(depth);
    while ((precedence.get(peek().text) ?? 0) >= min) {
      const op = tokens[cursor++];
      const right = expression(precedence.get(op.text)! + 1, depth + 1);
      left = binary(left, op, right);
    }
    return left;
  }

  function declaration() {
    const constant = take('const');
    const unsigned = take('unsigned');
    const type = unsigned && !types.has(peek().text) ? 'int' : identifier().text;
    let convert = types.get(type);
    if (unsigned) {
      convert = type === 'long' ? types.get('uint32_t') :
        ['int', 'short'].includes(type) ? types.get('uint16_t') : undefined;
    }
    if (!convert) throw new SketchError(tokens[cursor - 1].line, `Unsupported type "${type}".`);
    const scope = scopes.at(-1)!;
    do {
      const { text, line } = identifier();
      if (scope.has(text) || keywords.has(text) || api.has(text) || constants.has(text)) {
        throw new SketchError(line, `Name "${text}" is already in use.`);
      }
      if (constant && peek().text !== '=') throw new SketchError(line, 'Give this constant a value.');
      const init = take('=') ? expression() : literal(0);
      const slot = slotCount++;
      scope.set(text, { constant, slot, convert, decimal: convert === Number, read: b => b.slots[slot] });
      code.push(b => { b.slots[slot] = convert(init.read(b)); });
    } while (take(','));
    expect(';');
  }

  function print(name: string, line: number) {
    expect('(');
    let render: (b: Board) => string;
    if (peek().text.startsWith('"')) {
      const value = tokens[cursor++].text;
      let string: string;
      try { string = JSON.parse(value); }
      catch { throw new SketchError(line, 'Invalid escape in string.'); }
      render = () => string;
    } else if (peek().text === ')' && name === 'Serial.println') {
      render = () => '';
    } else {
      const arg = expression();
      render = b => arg.decimal ? arg.read(b).toFixed(2) : String(arg.read(b));
    }
    expect(')');
    code.push(b => { b.serial.push(render(b) + (name === 'Serial.println' ? '\n' : '')); });
  }

  function assignment(token: Token) {
    const target = variable(token);
    if (target.constant) throw new SketchError(token.line, `Cannot change constant "${token.text}".`);
    const op = peek();
    let value: Expression;
    if (take('=')) {
      value = expression();
    } else if (take('++') || take('--')) {
      value = binary(target, { ...op, text: op.text[0] }, literal(1));
    } else if (/^[+*/%-]=$/.test(op.text)) {
      cursor++;
      value = binary(target, { ...op, text: op.text[0] }, expression());
    } else {
      throw new SketchError(op.line, 'Expected an assignment.');
    }
    code.push(b => { b.slots[target.slot] = target.convert(value.read(b)); });
  }

  function scopedStatement(depth: number) {
    scopes.push(new Map());
    statement(depth + 1);
    scopes.pop();
  }

  function statement(depth: number) {
    const { text, line } = peek();
    if (depth > 48) throw new SketchError(line, 'Too many nested blocks.');
    if (take(';')) return;
    if (take('{')) {
      scopes.push(new Map());
      while (!take('}')) {
        if (!peek().text) throw new SketchError(line, 'Close this block with }.');
        statement(depth + 1);
      }
      scopes.pop();
      return;
    }
    if (take('if')) {
      expect('(');
      const test = expression();
      expect(')');
      let otherwise: number;
      code.push(b => { if (!test.read(b)) b.pc = otherwise; });
      scopedStatement(depth);
      if (take('else')) {
        const skipElse = code.length;
        code.push(skipElse + 1);
        otherwise = code.length;
        scopedStatement(depth);
        code[skipElse] = code.length;
      } else {
        otherwise = code.length;
      }
      return;
    }
    if (text === 'const' || text === 'unsigned' || types.has(text)) return declaration();
    const token = identifier();
    if (text === 'Serial' && take('.')) token.text += '.' + identifier().text;
    if (token.text === 'Serial.print' || token.text === 'Serial.println') {
      print(token.text, line);
    } else if (peek().text === '(') {
      code.push(call(token.text, line, 0, true).read);
    } else {
      assignment(token);
    }
    expect(';');
  }

  while (peek().text) {
    if (!take('void')) {
      declaration();
      continue;
    }
    const { text, line } = identifier();
    if (text !== 'setup' && text !== 'loop') throw new SketchError(line, `Unsupported function "${text}".`);
    if (functions.has(text)) throw new SketchError(line, `Only define ${text} once.`);
    expect('(');
    take('void');
    expect(')');
    if (peek().text !== '{') throw new SketchError(peek().line, `Start ${text} with {.`);
    code = [];
    functions.set(text, code);
    statement(0);
    code = globals;
  }
  const setup = functions.get('setup');
  const loop = functions.get('loop');
  if (!setup || !loop) throw new SketchError(peek().line, `Add void ${setup ? 'loop' : 'setup'}() {}.`);
  return () => startBoard(globals, setup, loop);
}
