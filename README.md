# Bytecode VM Playground

A custom stack virtual machine implemented in vanilla JavaScript, with interactive debugging controls.

## Highlights
- Parser with labels and jump resolution.
- Instruction stepping and timed run mode.
- Live stack, instruction pointer, output, and trace views.
- Includes multiple non-trivial bytecode examples.

## Supported Opcodes
`PUSH`, `ADD`, `SUB`, `MUL`, `DIV`, `MOD`, `DUP`, `SWAP`, `POP`, `ROT`, `PRINT`, `JMP`, `JZ`, `HALT`

## Run
Open `index.html` in a modern browser.

Review burst seed PR (2026-02-27).
