import React, { useEffect, useMemo, useState } from 'react';
import { Button, IconButton, Modal } from '../ui.jsx';
import TeachField from './TeachField.jsx';
import { formatDate } from '../../lib/format.js';
import { addPaper, parseRoster, teachId, upsertItem, validateItemInput } from '../../lib/teach.js';
import { readImageFile } from '../../lib/teachImage.js';

let rowSeq = 0;
const emptyRow = () => ({
  key: `row_${Date.now()}_${rowSeq++}`,
  number: '',
  wrongCount: '',
  totalStudents: '',
  stem: '',
  answer: '',
  tag: '',
  rosterText: '',
  image: '',
});

const isBlankRow = (row) =>
  !row.number && !row.wrongCount && !row.stem && !row.answer && !row.tag && !row.rosterText && !row.image;

export default function TeachEntryModal({ open, onClose, teach, onChangeTeach, onToast }) {
  const [paperMode, setPaperMode] = useState('new');
  const [paperId, setPaperId] = useState('');
  const [paperName, setPaperName] = useState('');
  const [paperDate, setPaperDate] = useState('');
  const [paperTotal, setPaperTotal] = useState('');
  const [rows, setRows] = useState([emptyRow()]);
  const [rowErrors, setRowErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPaperMode(teach.papers.length ? 'existing' : 'new');
    setPaperId(teach.papers[0]?.id || '');
    setPaperName('');
    setPaperDate(formatDate(new Date(), 'YYYY-MM-DD'));
    setPaperTotal('');
    setRows([emptyRow()]);
    setRowErrors({});
    setFormError('');
  }, [open, teach.papers]);

  const rosterPreviews = useMemo(() => rows.map((row) => parseRoster(row.rosterText)), [rows]);

  function updateRow(key, patch) {
    setRows((prev) => prev.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }

  function addRow() {
    setRows((prev) => [...prev, emptyRow()]);
  }

  function removeRow(key) {
    setRows((prev) => (prev.length > 1 ? prev.filter((row) => row.key !== key) : prev));
  }

  async function handleImage(key, file) {
    if (!file) return;
    try {
      const dataUrl = await readImageFile(file);
      updateRow(key, { image: dataUrl });
    } catch (error) {
      onToast?.({ type: 'error', message: error?.message || '图片读取失败' });
    }
  }

  function handleSave() {
    setFormError('');
    const errors = {};
    const prepared = [];
    const existingPaper = teach.papers.find((paper) => paper.id === paperId);
    // 校验用的总人数：题目自己填的优先，否则用试卷的（新建试卷用刚填的）
    const paperTotalForCheck = paperMode === 'new' ? paperTotal : existingPaper?.totalStudents ?? '';
    rows.forEach((row) => {
      if (isBlankRow(row)) return;
      const result = validateItemInput({
        number: row.number,
        wrongCount: row.wrongCount,
        totalStudents: row.totalStudents === '' ? paperTotalForCheck : row.totalStudents,
        rosterText: row.rosterText,
      });
      if (!result.ok) {
        errors[row.key] = result.errors;
        return;
      }
      prepared.push({ row, result });
    });

    if (paperMode === 'new') {
      if (!paperName.trim()) {
        setFormError('请填写试卷名称');
        return;
      }
      if (!paperDate) {
        setFormError('请填写考试日期');
        return;
      }
    } else if (!paperId) {
      setFormError('请选择要追加题目的试卷');
      return;
    }
    if (!prepared.length) {
      setFormError('请至少填写一道题（题号 + 答错人数）');
      return;
    }
    if (Object.keys(errors).length) {
      setRowErrors(errors);
      setFormError('有题目未通过校验，请按提示修改');
      return;
    }

    const newPaperId = paperMode === 'new' ? teachId('tp') : '';
    const paperTotalValue = paperTotal === '' ? null : Number(paperTotal);
    let created = 0;
    let updated = 0;
    let deduped = 0;

    onChangeTeach?.((prev) => {
      let next = prev;
      if (paperMode === 'new') {
        next = addPaper(next, {
          id: newPaperId,
          name: paperName.trim(),
          date: paperDate,
          totalStudents: Number.isFinite(paperTotalValue) && paperTotalValue > 0 ? paperTotalValue : null,
          isDemo: false,
        });
      }
      for (const { row, result } of prepared) {
        const outcome = upsertItem(next, {
          paperId: paperMode === 'new' ? newPaperId : paperId,
          number: result.number,
          wrongCount: result.wrongCount,
          // 题目级总人数留空时沿用试卷，不写死
          totalStudents: row.totalStudents === '' ? null : Number(row.totalStudents),
          stem: row.stem.trim(),
          answer: row.answer.trim(),
          tag: row.tag.trim(),
          roster: result.roster.names,
          image: row.image,
        });
        next = outcome.teach;
        if (outcome.action === 'created') created += 1;
        else updated += 1;
        deduped += result.roster.duplicateCount;
      }
      return next;
    });

    setSaving(true);
    const parts = [`已录入 ${created} 道题`];
    if (updated) parts.push(`覆盖更新 ${updated} 道同题号记录（未重复累加）`);
    if (deduped) parts.push(`名单去重 ${deduped} 条`);
    onToast?.({ type: 'success', message: parts.join('，') });
    setSaving(false);
    onClose?.();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="录入试卷与错题"
      subtitle="同一份试卷的同一题号重复录入会覆盖更新，不会累加答错人数。"
      size="lg"
      className="teach-entry-modal"
      footer={(
        <>
          <Button variant="ghost" onClick={onClose}>取消</Button>
          <Button icon="check" onClick={handleSave} loading={saving}>保存到本机</Button>
        </>
      )}
    >
      <div className="teach-entry">
        <div className="teach-entry__paper">
          <div className="teach-entry__modes">
            <button
              type="button"
              className={`chip ${paperMode === 'existing' ? 'is-on' : ''}`}
              onClick={() => setPaperMode('existing')}
              disabled={!teach.papers.length}
            >
              追加到已有试卷
            </button>
            <button
              type="button"
              className={`chip ${paperMode === 'new' ? 'is-on' : ''}`}
              onClick={() => setPaperMode('new')}
            >
              新建试卷
            </button>
          </div>

          {paperMode === 'existing' ? (
            <TeachField label="选择试卷" required>
              <select value={paperId} onChange={(event) => setPaperId(event.target.value)}>
                {teach.papers.map((paper) => (
                  <option key={paper.id} value={paper.id}>
                    {paper.name}（{paper.date || '日期未填'}）{paper.isDemo ? ' · 虚构演示' : ''}
                  </option>
                ))}
              </select>
            </TeachField>
          ) : (
            <div className="teach-entry__grid">
              <TeachField label="试卷名称" required>
                <input value={paperName} onChange={(event) => setPaperName(event.target.value)} placeholder="例如：周测五" />
              </TeachField>
              <TeachField label="考试日期" required>
                <input type="date" value={paperDate} onChange={(event) => setPaperDate(event.target.value)} />
              </TeachField>
              <TeachField label="参与统计的学生总数" hint="可选，留空则不计算错误率">
                <input
                  type="number"
                  min="1"
                  value={paperTotal}
                  onChange={(event) => setPaperTotal(event.target.value)}
                  placeholder="例如：42"
                />
              </TeachField>
            </div>
          )}
        </div>

        <div className="teach-entry__rows">
          {rows.map((row, index) => {
            const roster = rosterPreviews[index];
            const errors = rowErrors[row.key] || [];
            return (
              <div className="teach-entry-row" key={row.key}>
                <div className="teach-entry-row__head">
                  <strong>第 {index + 1} 条</strong>
                  {rows.length > 1 && (
                    <IconButton icon="trash" label="删除这一条" onClick={() => removeRow(row.key)} />
                  )}
                </div>
                <div className="teach-entry__grid">
                  <TeachField label="题号" required>
                    <input value={row.number} onChange={(event) => updateRow(row.key, { number: event.target.value })} placeholder="例如：12" />
                  </TeachField>
                  <TeachField label="答错人数" required hint={roster.names.length ? '以名单去重后人数为准' : ''}>
                    <input
                      type="number"
                      min="0"
                      value={roster.names.length ? roster.names.length : row.wrongCount}
                      onChange={(event) => updateRow(row.key, { wrongCount: event.target.value })}
                      disabled={roster.names.length > 0}
                      placeholder="例如：9"
                    />
                  </TeachField>
                  <TeachField label="参与总人数" hint="可选，留空用试卷的">
                    <input
                      type="number"
                      min="1"
                      value={row.totalStudents}
                      onChange={(event) => updateRow(row.key, { totalStudents: event.target.value })}
                      placeholder="留空则沿用试卷"
                    />
                  </TeachField>
                  <TeachField label="考点标签" hint="可选，仅用于你自己归并">
                    <input value={row.tag} onChange={(event) => updateRow(row.key, { tag: event.target.value })} placeholder="例如：导数与最值" />
                  </TeachField>
                </div>
                <TeachField label="题目文本" hint="可稍后在右侧补充">
                  <textarea
                    rows={2}
                    value={row.stem}
                    onChange={(event) => updateRow(row.key, { stem: event.target.value })}
                    placeholder="粘贴题干，或上传题目图片"
                  />
                </TeachField>
                <div className="teach-entry__grid">
                  <TeachField label="正确答案" hint="可选，留空则显示待教师补充">
                    <input value={row.answer} onChange={(event) => updateRow(row.key, { answer: event.target.value })} />
                  </TeachField>
                  <TeachField label="题目图片" hint="可选" htmlFor={`entry-image-${row.key}`}>
                    <div className="teach-entry__image">
                      <input id={`entry-image-${row.key}`} type="file" accept="image/*" onChange={(event) => handleImage(row.key, event.target.files?.[0])} />
                      {row.image && (
                        <button type="button" className="chip chip--ghost" onClick={() => updateRow(row.key, { image: '' })}>
                          移除图片
                        </button>
                      )}
                    </div>
                  </TeachField>
                </div>
                <TeachField
                  label="答错学生名单"
                  hint="可选；用逗号或换行分隔，同一学生重复出现只算一次"
                >
                  <textarea
                    rows={2}
                    value={row.rosterText}
                    onChange={(event) => updateRow(row.key, { rosterText: event.target.value })}
                    placeholder="例如：张三，李四，张三"
                  />
                </TeachField>
                {roster.rawCount > 0 && (
                  <p className={`teach-entry__note ${roster.duplicateCount ? 'is-warn' : ''}`}>
                    名单共 {roster.rawCount} 条，去重后 {roster.names.length} 人
                    {roster.duplicateCount ? `，已忽略重复 ${roster.duplicateCount} 条（${roster.duplicates.join('、')}）` : ''}
                  </p>
                )}
                {errors.length > 0 && (
                  <ul className="teach-entry__errors">
                    {errors.map((message) => (
                      <li key={message}>{message}</li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
          <Button variant="secondary" icon="plus" onClick={addRow}>再加一道题</Button>
        </div>

        {formError && <p className="teach-entry__form-error">{formError}</p>}
      </div>
    </Modal>
  );
}
