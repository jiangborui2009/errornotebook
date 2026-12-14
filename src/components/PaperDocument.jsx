import React from 'react';
import { DIFFICULTY } from '../data/taxonomy.js';
import { formatDate, knowledgeName, subjectInfo } from '../lib/format.js';

function PaperQuestion({ question, index, style, showMeta, answerSpace }) {
  const subject = subjectInfo(question.subject);
  return (
    <article className="paper-question">
      <div className="paper-question__head">
        <span className="paper-question__no">{index + 1}.</span>
        <div className="paper-question__meta">
          {showMeta && (
            <>
              <span>{subject.name}</span>
              <span>{knowledgeName(question.subject, question.knowledge)}</span>
              <span>{DIFFICULTY[question.difficulty]?.name}</span>
            </>
          )}
          {style === 'review' && <span>错因：{question.mistakeType}</span>}
        </div>
      </div>
      <div className="paper-question__stem">{question.stem}</div>
      {question.image && <img className="paper-question__image" src={question.image} alt="" />}
      {style === 'review' && (
        <>
          <div className="paper-review">
            <div>
              <span>我的错因</span>
              {question.myAnswer && <p className="paper-review__myanswer"><em>我的答案：</em>{question.myAnswer}</p>}
              <p>{question.wrongReason || '（未填写个人错因，请补写）'}</p>
            </div>
            <div>
              <span>正确思路</span>
              <p>{question.answer || '—'}</p>
              {question.analysis && <p className="paper-review__analysis">{question.analysis}</p>}
            </div>
          </div>
          {question.analysisImage && <img className="paper-question__image paper-question__image--analysis" src={question.analysisImage} alt="" />}
        </>
      )}
      {style !== 'review' && answerSpace && (
        <div className={`paper-answer-space paper-answer-space--d${question.difficulty}`} aria-label="答题区域">
          <span>答：</span>
        </div>
      )}
    </article>
  );
}

export default function PaperDocument({ questions = [], settings, forPrint = false }) {
  const style = settings?.style || 'questions';
  const title = settings?.title?.trim() || '高三错题重组卷';
  const subtitle = settings?.subtitle?.trim() || '';
  const showMeta = settings?.showMeta !== false;
  const answerSpace = settings?.answerSpace !== false;
  const hasQuestions = questions.length > 0;

  return (
    <article className={`paper-doc ${forPrint ? 'paper-doc--print' : ''}`}>
      <header className="paper-head">
        <div className="paper-head__eyebrow">
          <span className="paper-seal">拾遗</span>
          <span>高三全科错题本 · 内部重组</span>
          <span className="paper-head__style">
            {style === 'questions' ? '只出题' : style === 'full' ? '题目 + 解析' : '只错因复盘'}
          </span>
        </div>
        <h1>{title}</h1>
        {subtitle && <p className="paper-head__subtitle">{subtitle}</p>}
        <div className="paper-head__fields">
          <span>姓名：<i /></span>
          <span>日期：<i /></span>
          <span>限时：<i>分钟</i></span>
          <span>得分：<i /></span>
        </div>
        <div className="paper-head__info">
          <span>共 {questions.length} 题</span>
          <span>生成日期 {formatDate(new Date(), 'YYYY.MM.DD')}</span>
          <span>拾遗 · 仅供个人复习使用</span>
        </div>
      </header>

      {!hasQuestions && (
        <div className="paper-empty">
          <p>还没有选题。</p>
          <span>从错题库勾选题目后，会自动生成 A4 试卷。</span>
        </div>
      )}

      {style !== 'review' && hasQuestions && (
        <section className="paper-questions">
          {questions.map((q, i) => (
            <PaperQuestion
              key={q.id}
              question={q}
              index={i}
              style={style}
              showMeta={showMeta}
              answerSpace={answerSpace}
            />
          ))}
        </section>
      )}

      {style === 'review' && hasQuestions && (
        <section className="paper-questions paper-questions--review">
          {questions.map((q, i) => (
            <PaperQuestion
              key={q.id}
              question={q}
              index={i}
              style={style}
              showMeta={showMeta}
              answerSpace={false}
            />
          ))}
        </section>
      )}

      {style === 'full' && hasQuestions && (
        <section className="paper-answers">
          <h2>参考答案与解析</h2>
          {questions.map((q, i) => (
            <div className="paper-answer" key={q.id}>
              <div className="paper-answer__head">
                <span>{i + 1}.</span>
                <span>{subjectInfo(q.subject).name} · {knowledgeName(q.subject, q.knowledge)}</span>
              </div>
              <p><strong>答案：</strong>{q.answer || '未填写'}</p>
              {q.analysis && <p><strong>解析：</strong>{q.analysis}</p>}
              {settings?.showWrongReason !== false && q.wrongReason && (
                <p className="paper-answer__wrong"><strong>原错因：</strong>{q.wrongReason}</p>
              )}
              {q.analysisImage && <img className="paper-answer__image" src={q.analysisImage} alt="" />}
            </div>
          ))}
        </section>
      )}

      <footer className="paper-foot">
        <span>拾遗 · 高三全科错题本</span>
        <span>把不会的，变成会的。</span>
      </footer>
    </article>
  );
}
