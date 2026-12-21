import { spawn } from "node:child_process";
const result = await Promise.all(
  ["architecture", "typecheck"].map(
    (command) =>
      new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [process.env.npm_execpath, "run", command], {
          stdio: "inherit",
        });
        child.on("error", reject);
        child.on("close", (code) => resolve(code === 0));
      }),
  ),
);
if (!result.every(Boolean)) process.exitCode = 1;
