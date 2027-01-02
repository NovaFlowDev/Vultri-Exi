import { execFile } from "node:child_process";
export function run(script: string, input: Buffer) {
  return new Promise<string>((resolve, reject) => {
    const child = execFile(
      "python",
      ["-X", "utf8", "research/" + script + ".py"],
      {
        windowsHide: true,
        timeout: 120000,
        maxBuffer: 32000000,
        env: {
          ...process.env,
          PYTHONPATH: process.cwd() + "/.research-python",
        },
      },
      (err, out) => (err ? reject(err) : resolve(out)),
    );
    child.stdin?.on("error", reject).end(input);
  });
}
