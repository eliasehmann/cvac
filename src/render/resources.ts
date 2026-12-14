/** Everything the renderer needs from outside. Passing it in keeps rendering free of files and network. */
export interface Resources {
  css: string;
  photo?: string | undefined;
  /** The month "present" means, such as 2026-05. */
  now: string;
  icon(name: string): string;
  logo(name: string): string | undefined;
  qr(url: string): string;
  repository(name: string): Repository | undefined;
}
export interface Repository {
  name: string;
  url: string;
  summary?: string | undefined;
  language?: string | undefined;
  stars: number;
  forks: number;
}
