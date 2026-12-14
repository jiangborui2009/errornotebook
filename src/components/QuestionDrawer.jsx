import React, { useEffect, useState } from 'react';
import Icon from './Icon.jsx';
import { Badge, Button, DifficultyBadge, Drawer, MasteryBadge, Stars } from './ui.jsx';
import { formatDate, knowledgeName, relativeDay, starLabel, subjectInfo } from '../lib/format.js';
import { MASTERY } from '../data/taxonomy.js';

export default function QuestionDrawer({
  question,
  open,
  onClose,
  onEdit,
  onDelete,
  onToggleFavorite,
  onAddPaper,
  isInPaper,
  onStartReview,
  onAI,
  aiReady,
  onConfigureAI,
  onSaveAIResult,
}) {
  const [revealed, setRevealed] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setRevealed(false);
    setConfirmDelete(false);
    setCopied(false);
  }, [question?.id]);

  if (!question) return null;
  const subject = subjectInfo(question.subject);

  async function copyStem() {
    try {
      await navigator.clipboard.writeText(
        `${question.stem}\n\n答案：${question.answer || '未填写'}\n解析：${question.analysis || '未填写'}`,
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="错题详情"
      subtitle={`${subject.name} · ${knowledgeName(question.subject, question.knowledge)}`}
      width={640}
      footer={
        <div className="detail-footer">
          <div className="detail-footer__left">
            <button
              type="button"
              className={`text-action ${question.favorite ? 'is-active' : ''}`}
              onClick={() => onToggleFavorite(question.id)}
            >
              <Icon name="bookmark" size={17} fill={question.favorite ? 'currentColor' : 'none'} />
              {question.favorite ? '已收藏' : '收藏'}
            </button>
            <button type="button" className="text-action" onClick={() => onAddPaper(question.id)}>
              <Icon name={isInPaper ? 'checkCircle' : 'plus'} size={17} />
              {isInPaper ? '在组卷篮中' : '加入组卷'}
            </button>
          </div>
          <div className="detail-footer__right">
            <Button variant="ghost" size="sm" icon="edit" onClick={() => { onClose(); onEdit(question); }}>
              编辑
            </Button>
            <Button size="sm" icon="refresh" onClick={() => { onClose(); onStartReview(question.id); }}>
              开始复盘
            </Button>
          </div>
        </div>
      }
    >
      <div className="detail">
        <div className="detail__topline">
          <div className="detail__chips">
            <DifficultyBadge level={question.difficulty} />
            <Badge tone="plain">{question.mistakeType}</Badge>
            <MasteryBadge value={question.mastery} />
            <Stars value={question.stars} readOnly size={14} />
          </div>
        </div>

        {(question.source || question.createdAt) && (
          <div className="detail__source">
            <Icon name="file" size={12} />
            {question.source && <span>{question.source}</span>}
            <span className="detail__source-date">录入 {formatDate(question.createdAt, 'YYYY.MM.DD')}</span>
          </div>
        )}

        <div className="detail__paper">
          <div className="detail__paper-head">
            <span>题目</span>
            <div>
              <button type="button" className="mini-action" onClick={copyStem}>
                <Icon name={copied ? 'check' : 'copy'} size={14} />
                {copied ? '已复制' : '复制'}
              </button>
            </div>
          </div>
          <div className="detail__stem">{question.stem}</div>
          {question.image && (
            <details className="detail__image-wrap">
              <summary>查看原题图片</summary>
              <img src={question.image} alt="错题原图" className="detail__image" />
            </details>
          )}
        </div>

        {question.wrongReason && (
          <section className="detail-block detail-block--wrong">
            <header><Icon name="target" size={16} /> 我的错因</header>
            <p>{question.wrongReason}</p>
            {question.myAnswer && (
              <div className="detail__my-answer">
                <span>我的答案：</span>
                {question.myAnswer}
              </div>
            )}
            {question.tags.length > 0 && (
              <div className="detail__tags">
                {question.tags.map((tag) => <span className="tag tag--tiny" key={tag}>#{tag}</span>)}
              </div>
            )}
          </section>
        )}

        <section className={`detail-block detail-block--answer ${revealed ? 'is-revealed' : ''}`}>
          <header>
            <span><Icon name="checkCircle" size={16} /> 答案与解析</span>
            <button type="button" className="mini-action" onClick={() => setRevealed((v) => !v)}>
              <Icon name={revealed ? 'eyeOff' : 'eye'} size={14} />
              {revealed ? '收起' : '显示'}
            </button>
          </header>
          {revealed ? (
            <div className="answer-content">
              <div>
                <span className="answer-label">正确答案</span>
                <p>{question.answer || '尚未填写答案。'}</p>
              </div>
              <div>
                <span className="answer-label">解题思路</span>
                <p>{question.analysis || '尚未填写解析。'}</p>
              </div>
              {question.analysisImage && (
                <details className="detail__image-wrap">
                  <summary>查看答案/解析原图</summary>
                  <img src={question.analysisImage} alt="答案与解析原图" className="detail__image" />
                </details>
              )}
            </div>
          ) : (
            <button type="button" className="answer-veil" onClick={() => setRevealed(true)}>
              <Icon name="eye" size={20} />
              <span>先独立重做，再查看答案</span>
              <em>点击显示</em>
            </button>
          )}
        </section>

        <section className="ai-block">
          <div className="ai-block__head">
            <div className="ai-orb"><Icon name="sparkles" size={17} /></div>
            <div>
              <h3>AI 错题精讲</h3>
              <p>{aiReady ? '按「考点 → 错因 → 解法 → 迁移」拆解' : '配置模型后，可一键生成精讲与同类题'}</p>
            </div>
            <Badge tone={aiReady ? 'success' : 'plain'}>{aiReady ? '已连接' : '未配置'}</Badge>
          </div>
          <div className="ai-block__actions">
            <Button size="sm" variant="secondary" icon="sparkles" onClick={() => (aiReady ? onAI('explain', question) : onConfigureAI())}>
              AI 精讲
            </Button>
            <Button size="sm" variant="ghost" icon="layers" onClick={() => (aiReady ? onAI('similar', question) : onConfigureAI())}>
              同类题变式
            </Button>
          </div>
          {question.aiExplanation && (
            <details className="ai-saved">
              <summary>已保存的 AI 精讲</summary>
              <pre>{question.aiExplanation}</pre>
            </details>
          )}
          {question.aiSimilar && (
            <details className="ai-saved">
              <summary>已保存的同类题</summary>
              <pre>{question.aiSimilar}</pre>
            </details>
          )}
        </section>

        <section className="detail-block">
          <header><Icon name="review" size={16} /> 复盘记录 <span className="count">{question.reviewCount}</span></header>
          {question.reviewRecords?.length ? (
            <ol className="review-timeline">
              {[...question.reviewRecords].reverse().map((record) => (
                <li key={record.id}>
                  <span className={`timeline-dot timeline-dot--${record.result}`} />
                  <div className="review-timeline__body">
                    <div className="review-timeline__head">
                      <strong>
                        {record.result === 'good' ? '已掌握' : record.result === 'fuzzy' ? '仍模糊' : '未掌握'}
                      </strong>
                      <span>{formatDate(record.at, 'MM.DD HH:mm')}</span>
                    </div>
                    {record.note && <p>{record.note}</p>}
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="muted">还没有复盘记录。建议按星级间隔进行二次重做。</p>
          )}
        </section>

        <div className="detail__danger">
          {confirmDelete ? (
            <div className="confirm-inline">
              <span>删除后不可恢复，确认删除这道错题？</span>
              <Button size="sm" variant="danger" onClick={() => onDelete(question.id)}>确认删除</Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>取消</Button>
            </div>
          ) : (
            <button type="button" className="text-action text-action--danger" onClick={() => setConfirmDelete(true)}>
              <Icon name="trash" size={15} /> 删除这道错题
            </button>
          )}
        </div>
      </div>
    </Drawer>
  );
}
