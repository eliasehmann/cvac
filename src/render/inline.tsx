import type { ComponentChildren } from 'preact';

const token =
  /\*\*(?<bold>[^*]+)\*\*|(?<![\w*])\*(?<italic>[^*\s](?:[^*]*[^*\s])?)\*(?![\w*])|`(?<code>[^`]+)`|\[(?<label>[^\]]+)\]\((?<url>(?:https?:\/\/|mailto:)[^)\s]+)\)/g;

/** Draws **bold**, *italic*, `code` and [links](https://example.com). Everything else stays plain text. */
export function Rich({ text }: { text: string }) {
  const out: ComponentChildren[] = [];
  let at = 0;
  for (const m of text.matchAll(token)) {
    const { bold, italic, code, label, url } = m.groups ?? {};
    out.push(text.slice(at, m.index));
    if (bold) out.push(<strong>{bold}</strong>);
    else if (italic) out.push(<em>{italic}</em>);
    else if (code) out.push(<code>{code}</code>);
    else if (url) out.push(<a href={url}>{label}</a>);
    at = m.index + m[0].length;
  }
  return (
    <>
      {out}
      {text.slice(at)}
    </>
  );
}
