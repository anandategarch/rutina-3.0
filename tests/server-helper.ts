import { spawn, type ChildProcess } from "node:child_process";

/**
 * Helper test: men-boot server Next dev dengan DATABASE_URL tertentu dan
 * menunggunya siap (root 200). Server dev = kompilasi on-demand per route —
 * persis karakteristik cold start yang dihadapi pengguna pertama kali.
 */
export interface TestServer {
  port: number;
  url: string;
  proc: ChildProcess;
  stop: () => Promise<void>;
}

export async function bootServer(port: number, databaseUrl: string): Promise<TestServer> {
  const proc = spawn("bunx", ["next", "dev", "-p", String(port)], {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const logs: string[] = [];
  // Duplikat log ke file agar kegagalan runtime server test bisa diaudit
  // (server di-spawn dengan stdio pipe — tanpa ini log-nya hilang).
  const logSink = (await import("node:fs")).createWriteStream(`/tmp/rutina-testserver-${port}.log`);
  proc.stdout?.on("data", (d) => {
    logs.push(String(d));
    logSink.write(d);
  });
  proc.stderr?.on("data", (d) => {
    logs.push(String(d));
    logSink.write(d);
  });
  proc.once("exit", () => logSink.end());

  const url = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 120_000;
  let lastErr = "";
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(3_000) });
      if (res.ok) {
        return {
          port,
          url,
          proc,
          stop: async () => {
            const died = new Promise<void>((resolve) => {
              proc.once("exit", () => resolve());
              setTimeout(() => resolve(), 5_000);
            });
            proc.kill("SIGTERM");
            await died;
          },
        };
      }
    } catch (e) {
      lastErr = e instanceof Error ? e.message : String(e);
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  proc.kill("SIGKILL");
  throw new Error(`Server :${port} tidak siap dalam 120 dtk. Log: ${logs.join("").slice(-1500)} ${lastErr}`);
}

/** Tunggu endpoint API mengembalikan status yang diharapkan (kompilasi route dev bisa lama). */
export async function waitForApi(
  url: string,
  expectStatus: (s: number) => boolean = (s) => s < 500,
  timeoutMs = 60_000
): Promise<number> {
  const deadline = Date.now() + timeoutMs;
  let lastStatus = 0;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      lastStatus = res.status;
      if (expectStatus(res.status)) return res.status;
    } catch {
      /* server masih kompilasi — ulangi */
    }
    await new Promise((r) => setTimeout(r, 700));
  }
  throw new Error(`Endpoint ${url} tidak mencapai status yang diharapkan (terakhir: ${lastStatus})`);
}
