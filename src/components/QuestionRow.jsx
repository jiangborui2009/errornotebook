import React from 'react';
import Icon from './Icon.jsx';
import { Badge, DifficultyBadge, MasteryBadge, Stars, SubjectDot } from './ui.jsx';
import { knowledgeName, errorTypeName, subjectInfo, relativeDay, truncate, formatDate } from '../lib/format.js';

export default function QuestionRow({
  question,
  selected = false,
  onToggleSelect,
  onOpen,
  onToggleFavorite,
  onAddPaper,
  dense = false,
  showCheckbox = true,
}) {
  const subject = subjectInfo(question.subject);
  return (
    <article
      className={`q-row ${selected ? 'is-selected' : ''} ${dense ? 'q-row--dense' : ''}`}
      style={{ '--subject': subject.color }}
      onClick={() => onOpen?.(question)}
    >
      {showCheckbox && (
        <div className="q-row__select" onClick={(e) => e.stopPropagation()}>
          <label className="check" aria-label="加入组卷">
            <input type="checkbox" checked={selected} onChange={() => onToggleSelect?.(question.id)} />
            <span className="check__box">
              <Icon name="check" size={12} strokeWidth={2.6} />
            </span>
          </label>
        </div>
      )}
      <div className="q-row__main">
        <div className="q-row__meta">
          <span className="q-row__subject" style={{ color: subject.color }}>
            <SubjectDot subject={question.subject} />
            {subject.name}
          </span>
          <span className="q-row__divider" />
          <span className="q-row__knowledge">{knowledgeName(question.subject, question.knowledge)}</span>
          <DifficultyBadge level={question.difficulty} compact />
          <Badge tone="plain">{errorTypeName(question.mistakeType)}</Badge>
          <MasteryBadge value={question.mastery} />
        </div>
        <h3 className={`q-row__stem ${dense ? 'clamp-1' : 'clamp-2'}`}>{truncate(question.stem, dense ? 70 : 150)}</h3>
        <div className="q-row__foot">
          <span className="q-row__date">
            <Icon name="clock" size={13} />
            {relativeDay(question.createdAt)}录入
          </span>
          {question.reviewCount > 0 && <span>{question.reviewCount} 次复盘</span>}
          {question.source && <span className="q-row__source">{question.source}</span>}
          {question.tags?.slice(0, 2).map((tag) => (
            <span className="tag tag--tiny" key={tag}>#{tag}</span>
          ))}
        </div>
      </div>
      <div className="q-row__aside" onClick={(e) => e.stopPropagation()}>
        <Stars value={question.stars} readOnly size={13} label={false} />
        <div className="q-row__actions">
          <button
            type="button"
            className={`quiet-btn ${question.favorite ? 'is-active' : ''}`}
            aria-label={question.favorite ? '取消收藏' : '收藏'}
            title={question.favorite ? '取消收藏' : '收藏'}
            onClick={() => onToggleFavorite?.(question.id)}
          >
            <Icon name="bookmark" size={16} fill={question.favorite ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            className="quiet-btn"
            aria-label="加入组卷"
            title={selected ? '从组卷篮移除' : '加入组卷'}
            onClick={() => onAddPaper?.(question.id)}
          >
            <Icon name={selected ? 'checkCircle' : 'plus'} size={16} />
          </button>
          <button type="button" className="quiet-btn" aria-label="查看详情" title="查看详情" onClick={() => onOpen?.(question)}>
            <Icon name="chevronRight" size={16} />
          </button>
        </div>
      </div>
    </article>
  );
}

export function CompactQuestion({ question, onOpen, index }) {
  const subject = subjectInfo(question.subject);
  return (
    <button type="button" className="compact-q" onClick={() => onOpen?.(question)}>
      <span className="compact-q__index">{index != null ? String(index).padStart(2, '0') : <SubjectDot subject={question.subject} />}</span>
      <span className="compact-q__body">
        <span className="compact-q__top">
          <span style={{ color: subject.color }}>{subject.name}</span>
          <span>{knowledgeName(question.subject, question.knowledge)}</span>
          {question.stars >= 4 && <span className="compact-q__hot">{question.stars}★</span>}
        </span>
        <span className="compact-q__stem">{truncate(question.stem, 56)}</span>
      </span>
      <Icon name="chevronRight" size={15} />
    </button>
  );
}

export function QuestionMeta({ question, showSource = true }) {
  const subject = subjectInfo(question.subject);
  return (
    <div className="q-meta-line">
      <span style={{ color: subject.color, fontWeight: 600 }}>{subject.name}</span>
      <span>{knowledgeName(question.subject, question.knowledge)}</span>
      <DifficultyBadge level={question.difficulty} />
      <Badge tone="plain">{errorTypeName(question.mistakeType)}</Badge>
      {showSource && question.source && <span className="q-meta-line__source">{question.source}</span>}
      <span className="q-meta-line__date">{formatDate(question.createdAt, 'YYYY.MM.DD')}</span>
    </div>
  );
}
