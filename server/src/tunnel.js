import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const localBinary = path.resolve(__dirname, '../bin/cloudflared.exe');

export class TunnelManager {
  constructor(port, onChange) {
    this.port = port;
    this.onChange = onChange;
    this.proc = null;
    this.status = 'stopped'; // 'stopped' | 'starting' | 'running' | 'error'
    this.publicUrl = '';
    this.startedAt = null;
    this.lastError = '';
    this.waiters = [];

    const cleanup = () => this.stop();
    process.once('exit', cleanup);
    process.once('SIGINT', () => {
      cleanup();
      process.exit(0);
    });
    process.once('SIGTERM', () => {
      cleanup();
      process.exit(0);
    });
  }

  getBinaryPath() {
    if (fs.existsSync(localBinary)) return localBinary;
    return 'cloudflared';
  }

  hasBinary() {
    return fs.existsSync(localBinary);
  }

  getSnapshot() {
    const wsUrl = this.publicUrl ? `${this.publicUrl.replace(/^https:/, 'wss:')}/ws` : '';
    return {
      status: this.status,
      publicUrl: this.publicUrl,
      wsUrl,
      startedAt: this.startedAt,
      lastError: this.lastError,
      binaryReady: this.hasBinary(),
    };
  }

  notify() {
    if (typeof this.onChange === 'function') {
      this.onChange(this.getSnapshot());
    }
  }

  resolveWaiters(snapshot) {
    while (this.waiters.length > 0) {
      const fn = this.waiters.shift();
      fn(snapshot);
    }
  }

  async start(timeoutMs = 20_000) {
    if (this.status === 'running' && this.publicUrl) {
      return this.getSnapshot();
    }
    if (this.proc) {
      this.stop();
    }

    const bin = this.getBinaryPath();
    this.status = 'starting';
    this.publicUrl = '';
    this.lastError = '';
    this.startedAt = new Date().toISOString();
    this.notify();

    try {
      const child = spawn(
        bin,
        ['tunnel', '--url', `http://127.0.0.1:${this.port}`, '--no-autoupdate'],
        {
          stdio: ['ignore', 'pipe', 'pipe'],
          windowsHide: true,
        }
      );
      this.proc = child;

      const handleOutput = (chunk) => {
        const text = chunk.toString();
        const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
        if (match && !this.publicUrl) {
          this.publicUrl = match[0];
          this.status = 'running';
          this.lastError = '';
          this.startedAt = new Date().toISOString();
          console.log(`[Kristo Office] Tunnel Publik Aktif: ${this.publicUrl}`);
          this.notify();
          this.resolveWaiters(this.getSnapshot());
        }
      };

      child.stdout.on('data', handleOutput);
      child.stderr.on('data', handleOutput);

      child.on('error', (err) => {
        this.status = 'error';
        this.lastError = `Gagal menjalankan cloudflared: ${err.message}`;
        this.proc = null;
        this.notify();
        this.resolveWaiters(this.getSnapshot());
      });

      child.on('close', (code) => {
        if (this.proc === child) {
          this.proc = null;
          if (this.status !== 'stopped') {
            this.status = code === 0 ? 'stopped' : 'error';
            if (code !== 0 && !this.lastError) {
              this.lastError = `Tunnel berhenti dengan kode ${code}`;
            }
            this.publicUrl = '';
            this.notify();
            this.resolveWaiters(this.getSnapshot());
          }
        }
      });

      return await new Promise((resolve) => {
        const timer = setTimeout(() => {
          const idx = this.waiters.indexOf(done);
          if (idx !== -1) this.waiters.splice(idx, 1);
          resolve(this.getSnapshot());
        }, timeoutMs);

        const done = (snap) => {
          clearTimeout(timer);
          resolve(snap);
        };
        this.waiters.push(done);
      });
    } catch (err) {
      this.status = 'error';
      this.lastError = err instanceof Error ? err.message : String(err);
      this.notify();
      return this.getSnapshot();
    }
  }

  stop() {
    const child = this.proc;
    this.proc = null;
    this.status = 'stopped';
    this.publicUrl = '';
    this.startedAt = null;
    this.lastError = '';
    if (child && !child.killed) {
      try {
        child.kill();
      } catch {
        // ignore
      }
    }
    this.notify();
    this.resolveWaiters(this.getSnapshot());
    return this.getSnapshot();
  }
}
