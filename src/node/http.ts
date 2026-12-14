import type { IncomingMessage, ServerResponse } from 'node:http';
import { isIP } from 'node:net';

export const types = {
  html: 'text/html; charset=utf-8',
  text: 'text/plain; charset=utf-8',
  json: 'application/json',
  pdf: 'application/pdf',
} as const;

export function send(res: ServerResponse, type: string, body: string | Buffer, status = 200): void {
  res.statusCode = status;
  res.setHeader('content-type', type);
  res.setHeader('cache-control', 'no-store');
  res.setHeader('x-content-type-options', 'nosniff');
  res.end(body);
}
export const sendJson = (res: ServerResponse, data: unknown, status = 200) => send(res, types.json, JSON.stringify(data), status);
export const redirect = (res: ServerResponse, location: string): void => {
  res.writeHead(302, { location }).end();
};
export const escapeHtml = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;');

/** A plain page with a message, for errors. */
export const messagePage = (message: string) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>cvac</title></head><body><pre style="font:15px/1.5 ui-monospace,monospace;padding:2rem;white-space:pre-wrap">${escapeHtml(message)}</pre></body></html>`;

/**
 * Whether a request was addressed to this computer by a local name or an IP address.
 * A website that points its own name at 127.0.0.1 (DNS rebinding) sends its own name, so it is turned away.
 */
export function localHost(req: IncomingMessage): boolean {
  const host = req.headers.host;
  if (!host) return false;
  const name = host.startsWith('[') ? host.slice(1, host.indexOf(']')) : host.replace(/:\d+$/, '');
  return name === 'localhost' || name.endsWith('.localhost') || isIP(name) !== 0;
}

/** Reads a request body, up to a limit. */
export async function readBody(req: IncomingMessage, limit: number): Promise<Buffer> {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req as AsyncIterable<Buffer>) {
    size += part.length;
    if (size > limit) throw new Error('that is too large');
    parts.push(part);
  }
  return Buffer.concat(parts);
}
