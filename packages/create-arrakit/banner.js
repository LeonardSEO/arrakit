import { setTimeout as wait } from "node:timers/promises";

const logo = [
  "      ▄██       ▄██████▄                           ██      ▄▄   ██",
  "     ▄██ ▄     ██▀    ▀██  ██▄███ ██▄███  ▄█████▄  ██  ▄██ ▀▀ ▄█████",
  "    ▄██ ███    ██▄▄▄▄▄▄██  ███▀   ███▀    ▄▄▄▄▄██  ██▄██▀  ██   ██",
  "   ▄██   ███   ██▀▀▀▀▀▀██  ██     ██     ██▀  ▄██  ██▀██▄  ██   ██",
  "  ▄██ ▄█▄ ███  ██      ██  ██     ██     ▀████▀██  ██  ▀██ ██   ▀███",
];
const width = Math.max(...logo.map((line) => line.length));
const sand = [230, 223, 222, 215, 209];
const end = width + (logo.length - 1) * 2 + 10;
const step = 5;

export function interactive(output, env) {
  return Boolean(output.isTTY && !env.CI && env.TERM !== "dumb" && !("NO_COLOR" in env));
}

function ink(color, colors) {
  if (colors) return "\x1b[38;5;" + color + "m";
  if (color === 238) return "\x1b[0;2m";
  if (color === 202 || color === 208) return "\x1b[0;31m";
  return color === 231 ? "\x1b[0;1m" : "\x1b[0;33m";
}

function frame(front, colors) {
  return logo
    .map((line, y) => {
      let row = "";
      let previous;
      for (const [x, pixel] of [...line].entries()) {
        if (pixel === " ") {
          row += pixel;
          continue;
        }
        const distance = front - x - y * 2;
        const base = x < 15 ? (x + y < 10 ? 202 : 222) : sand[y];
        const color = distance < 0 ? 238 : distance < 5 ? 208 : distance < 10 ? 231 : base;
        if (color !== previous) {
          row += ink(color, colors);
          previous = color;
        }
        row += pixel;
      }
      return row + "\x1b[0m";
    })
    .join("\n");
}

export async function banner(output, env) {
  if (!interactive(output, env) || !(output.columns > width && output.rows >= 12)) {
    output.write("Arrakit\n");
    return;
  }
  const colors = output.hasColors(256);
  output.write("\n");
  for (let front = env.ARRAKIT_NO_MOTION ? end : 10; ; front += step) {
    output.write(frame(front, colors));
    if (front >= end) break;
    await wait(30);
    if (output.columns <= width || output.rows < 12) break;
    output.write("\r\x1b[" + (logo.length - 1) + "A");
  }
  output.write("\n\n");
}
