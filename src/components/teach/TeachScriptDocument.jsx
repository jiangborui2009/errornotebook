import React from 'react';
import { scriptSections } from '../../lib/teach.js';

// 讲稿文档：屏幕预览与打印共用同一套字段，缺内容统一显示「待教师补充」。
export default function TeachScriptDocument({ rows, title, note, generatedAt }) {
  const hasDemo = rows.some((row) => row.paperIsDemo);
  return (
    <div className="teach-doc">
      <h1>{title || '讲题草稿'}</h1>
      <div className="teach-doc__meta">
        共 {rows.length} 题{generatedAt ? ` · 生成时间 ${generatedAt}` : ''}
      </div>
      {hasDemo && (
        <div className="teach-doc__banner">本稿包含虚构演示数据，仅用于试用，不代表任何真实班级。</div>
      )}
      {note && <div className="teach-doc__note">{note}</div>}

      {rows.map((row, index) => {
        const section = scriptSections(row);
        return (
          <section className="teach-doc__item" key={row.id}>
            <header>
              <h3>{index + 1}. {section.heading}</h3>
              <span className="teach-doc__src">{section.source}</span>
              {section.isDemo && <span className="teach-tag teach-tag--demo">虚构演示数据</span>}
              {section.aiUnchecked && <span className="teach-tag teach-tag--ai">AI 草稿，需教师核对</span>}
            </header>
            <div className="teach-doc__field">
              <h4>原题</h4>
              {section.stemPending ? (
                <p className="teach-doc__pending">待教师补充（原题未录入）</p>
              ) : (
                <p>{section.stem}</p>
              )}
              {section.image && <img src={section.image} alt={`第 ${row.number} 题原图`} />}
            </div>
            {section.fields.map((field) => (
              <div className="teach-doc__field" key={field.key}>
                <h4>{field.label}</h4>
                {field.pending ? (
                  <p className="teach-doc__pending">待教师补充</p>
                ) : (
                  <p>{field.text}</p>
                )}
              </div>
            ))}
          </section>
        );
      })}

      <footer className="teach-doc__foot">
        由拾遗 · 讲题台生成。系统排序只是建议，最终取舍由教师决定；AI 生成内容需教师核对后方可使用。
      </footer>
    </div>
  );
}
