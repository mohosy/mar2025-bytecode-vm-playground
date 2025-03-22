const exampleSelect = document.getElementById("example");
const loadBtn = document.getElementById("load");
const stepBtn = document.getElementById("step");
const runBtn = document.getElementById("run");
const resetBtn = document.getElementById("reset");
const speedInput = document.getElementById("speed");
const statusEl = document.getElementById("status");

const programEl = document.getElementById("program");
const ipEl = document.getElementById("ip");
const stackEl = document.getElementById("stack");
const outputEl = document.getElementById("output");
const traceEl = document.getElementById("trace");

const examples = {
  fib: `# Produce first 8 Fibonacci numbers using two registers on stack
PUSH 0
PUSH 1
PUSH 8
loop:
DUP
JZ done
SWAP
DUP
PRINT
SWAP
DUP
ROT
ADD
ROT
PUSH 1
SUB
JMP loop
done:
HALT`,
  sum: `# Sum from 1..10
PUSH 10
PUSH 0
loop:
DUP
JZ done
SWAP
ADD
SWAP
PUSH 1
SUB
JMP loop
done:
PRINT
HALT`,
  expr: `# ((8 + 4) * 3 - 6) / 2
PUSH 8
PUSH 4
ADD
PUSH 3
MUL
PUSH 6
SUB
PUSH 2
DIV
PRINT
HALT`,
};

let program = [];
let labels = {};
let ip = 0;
let stack = [];
let output = [];
let halted = false;
let runTimer = null;

function speedMs() {
  return Math.max(0, 120 - Number(speedInput.value) * 1.1);
}

function log(msg) {
  const div = document.createElement("div");
  div.className = "log";
  div.textContent = msg;
  traceEl.prepend(div);
  while (traceEl.children.length > 90) {
    traceEl.removeChild(traceEl.lastChild);
  }
}

function parseProgram(src) {
  const lines = src.split(/\r?\n/);
  const parsed = [];
  const lbls = {};

  for (const raw of lines) {
    const clean = raw.split("#")[0].trim();
    if (!clean) continue;

    if (clean.endsWith(":")) {
      const name = clean.slice(0, -1).trim();
      if (!name) throw new Error("empty label");
      if (lbls[name] !== undefined) throw new Error(`duplicate label: ${name}`);
      lbls[name] = parsed.length;
      continue;
    }

    const parts = clean.split(/[\s,]+/).filter(Boolean);
    parsed.push({ op: parts[0].toUpperCase(), arg: parts[1] });
  }

  return { parsed, lbls };
}

function resetVM() {
  try {
    const result = parseProgram(programEl.value);
    program = result.parsed;
    labels = result.lbls;

    ip = 0;
    stack = [];
    output = [];
    halted = false;
    traceEl.innerHTML = "";
    outputEl.textContent = "";

    statusEl.textContent = `Loaded ${program.length} instructions`;
    render();
  } catch (err) {
    statusEl.textContent = `Parse error: ${err.message}`;
  }
}

function top(n = 1) {
  if (stack.length < n) throw new Error("stack underflow");
}

function resolveJump(arg) {
  if (arg === undefined) throw new Error("missing jump target");
  if (/^-?\d+$/.test(arg)) return Number(arg);
  if (labels[arg] === undefined) throw new Error(`unknown label: ${arg}`);
  return labels[arg];
}

function stepVM() {
  if (halted) return;
  if (ip < 0 || ip >= program.length) {
    halted = true;
    statusEl.textContent = "Halted (IP out of range)";
    stopRun();
    return;
  }

  const ins = program[ip];
  const op = ins.op;
  const arg = ins.arg;

  try {
    let jumped = false;

    if (op === "PUSH") {
      if (!/^-?\d+(\.\d+)?$/.test(arg || "")) throw new Error("PUSH needs number");
      stack.push(Number(arg));
    } else if (op === "ADD") {
      top(2);
      const b = stack.pop();
      const a = stack.pop();
      stack.push(a + b);
    } else if (op === "SUB") {
      top(2);
      const b = stack.pop();
      const a = stack.pop();
      stack.push(a - b);
    } else if (op === "MUL") {
      top(2);
      const b = stack.pop();
      const a = stack.pop();
      stack.push(a * b);
    } else if (op === "DIV") {
      top(2);
      const b = stack.pop();
      const a = stack.pop();
      if (b === 0) throw new Error("division by zero");
      stack.push(a / b);
    } else if (op === "MOD") {
      top(2);
      const b = stack.pop();
      const a = stack.pop();
      if (b === 0) throw new Error("mod by zero");
      stack.push(a % b);
    } else if (op === "DUP") {
      top(1);
      stack.push(stack[stack.length - 1]);
    } else if (op === "SWAP") {
      top(2);
      const b = stack.pop();
      const a = stack.pop();
      stack.push(b, a);
    } else if (op === "POP") {
      top(1);
      stack.pop();
    } else if (op === "ROT") {
      top(3);
      const c = stack.pop();
      const b = stack.pop();
      const a = stack.pop();
      stack.push(b, c, a);
    } else if (op === "PRINT") {
      top(1);
      const v = stack[stack.length - 1];
      output.push(v);
      outputEl.textContent = output.join("\n");
    } else if (op === "JMP") {
      ip = resolveJump(arg);
      jumped = true;
    } else if (op === "JZ") {
      top(1);
      const v = stack.pop();
      if (v === 0) {
        ip = resolveJump(arg);
        jumped = true;
      }
    } else if (op === "HALT") {
      halted = true;
      statusEl.textContent = "HALT";
      stopRun();
    } else {
      throw new Error(`unknown opcode: ${op}`);
    }

    log(`IP ${ip} | ${op}${arg ? " " + arg : ""} | stack=[${stack.join(", ")}]`);

    if (!jumped && !halted) ip += 1;

    render();
  } catch (err) {
    halted = true;
    statusEl.textContent = `Runtime error: ${err.message}`;
    stopRun();
    render();
  }
}

function render() {
  const current = program[ip];
  ipEl.textContent = halted
    ? "halted"
    : `IP=${ip} | ${current ? `${current.op}${current.arg ? " " + current.arg : ""}` : "<out-of-range>"}`;

  stackEl.innerHTML = "";
  if (stack.length === 0) {
    const slot = document.createElement("div");
    slot.className = "slot";
    slot.textContent = "(empty stack)";
    stackEl.appendChild(slot);
  } else {
    [...stack].reverse().forEach((v, i) => {
      const slot = document.createElement("div");
      slot.className = "slot";
      slot.textContent = i === 0 ? `top -> ${v}` : String(v);
      stackEl.appendChild(slot);
    });
  }

  if (!halted) statusEl.textContent = `Running VM | instructions=${program.length}`;
}

function stopRun() {
  if (!runTimer) return;
  clearInterval(runTimer);
  runTimer = null;
  runBtn.textContent = "Run";
}

function toggleRun() {
  if (runTimer) {
    stopRun();
    return;
  }
  if (halted) resetVM();
  runTimer = setInterval(stepVM, speedMs());
  runBtn.textContent = "Stop";
}

function loadExample() {
  programEl.value = examples[exampleSelect.value] || examples.fib;
  resetVM();
}

loadBtn.addEventListener("click", loadExample);
stepBtn.addEventListener("click", () => {
  if (halted) return;
  stepVM();
});
runBtn.addEventListener("click", toggleRun);
resetBtn.addEventListener("click", resetVM);

speedInput.addEventListener("input", () => {
  if (runTimer) {
    clearInterval(runTimer);
    runTimer = setInterval(stepVM, speedMs());
  }
});

loadExample();
