import React from 'react';

function inline(text, keyPrefix = 'i') {
  const nodes = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0;
  let match;
  let i = 0;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const token = match[0];
    if (token.startsWith('**')) {
      nodes.push(<strong key={`${keyPrefix}-b-${i}`}>{token.slice(2, -2)}</strong>);
    } else {
      nodes.push(<code key={`${keyPrefix}-c-${i}`}>{token.slice(1, -1)}</code>);
    }
    last = match.index + token.length;
    i += 1;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

/** 安全的轻量 Markdown 渲染，足够呈现 AI 精讲/计划。 */
export default function Markdown({ text, className = '' }) {
  if (!text) return null;
  const lines = String(text).replace(/\r/g, '').split('\n');
  const blocks = [];
  let list = null;
  let table = null;

  const flushList = () => {
    if (list) {
      blocks.push(
        <ul key={`ul-${blocks.length}`} className="md-list">
          {list.map((item, i) => (
            <li key={i}>{inline(item, `li-${i}`)}</li>
          ))}
        </ul>,
      );
      list = null;
    }
  };
  const flushTable = () => {
    if (table) {
      const [head, ...rows] = table;
      blocks.push(
        <div className="md-table-wrap" key={`tb-${blocks.length}`}>
          <table className="md-table">
            <thead>
              <tr>{head.map((cell, i) => <th key={i}>{inline(cell, `th-${i}`)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((row, r) => (
                <tr key={r}>{row.map((cell, c) => <td key={c}>{inline(cell, `td-${r}-${c}`)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      table = null;
    }
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (line.startsWith('|') && line.endsWith('|')) {
      flushList();
      const cells = line.split('|').slice(1, -1).map((c) => c.trim());
      if (cells.every((c) => /^:?-{2,}:?$/.test(c))) return;
      if (!table) table = [];
      table.push(cells);
      return;
    }
    flushTable();
    if (!line) {
      flushList();
      return;
    }
    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      flushList();
      const level = Math.min(4, heading[1].length + 2);
      const Tag = `h${level}`;
      blocks.push(<Tag key={`h-${index}`} className="md-heading">{inline(heading[2], `h-${index}`)}</Tag>);
      return;
    }
    const numbered = line.match(/^(\d+)[.、)]\s+(.*)$/);
    const bullet = line.match(/^[-*•]\s+(.*)$/);
    if (numbered || bullet) {
      if (!list) list = [];
      list.push(numbered ? numbered[2] : bullet[1]);
      return;
    }
    flushList();
    if (/^>\s?/.test(line)) {
      blocks.push(<blockquote key={`q-${index}`}>{inline(line.replace(/^>\s?/, ''), `q-${index}`)}</blockquote>);
      return;
    }
    blocks.push(<p key={`p-${index}`}>{inline(line, `p-${index}`)}</p>);
  });
  flushList();
  flushTable();

  return <div className={`md ${className}`}>{blocks}</div>;
}
