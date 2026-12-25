import React, { useMemo } from 'react';
import Icon from '../Icon.jsx';
import { buildCalibrationReport } from '../../lib/modeling/backtest.js';
import { formatNumber } from '../../lib/modeling/metrics.js';

/**
 * 复盘完成页 / 概览用的紧凑校准卡片：
 * 展示模型 Brier vs 两个基线、分桶预测—实际对照，以及诚实的结论。
 */
export default function CalibrationCard({ questions, onOpen }) {
  const report = useMemo(() => buildCalibrationReport(questions), [questions]);

  if (!report.ready) {
    return (
      <div className="cal-card cal-card--empty">
        <div className="cal-card__head">
          <span><Icon name="target" size={15} /> 模型校准 · 复盘预测闭环</span>
        </div>
        <p>
          每次复盘时，模型会先给出「本次达到已掌握」的概率并记录在案；复盘结果出现后再计算 Brier 分数、校准分桶，
          并与「全局通过率」「上次结果」两个基线比较。完成带预测的复盘后，这里会出现第一份校准报告。
        </p>
        {onOpen && (
          <button type="button" className="text-action" onClick={onOpen}>
            了解预测—结果闭环 <Icon name="arrowRight" size={13} />
          </button>
        )}
      </div>
    );
  }

  const scope = report.n > report.recent.limit ? report.recent : report.overall;
  const { model, baselines, n } = scope;
  const buckets = model.buckets.filter((bucket) => bucket.n > 0);
  const highBuckets = model.buckets.filter((bucket) => bucket.lo >= 0.6 && bucket.n > 0);
  const highN = highBuckets.reduce((sum, bucket) => sum + bucket.n, 0);
  const highGood = highBuckets.reduce((sum, bucket) => sum + bucket.good, 0);

  return (
    <div className="cal-card">
      <div className="cal-card__head">
        <span><Icon name="target" size={15} /> 模型校准（近 {n} 次复盘）</span>
        <span className={`cal-verdict cal-verdict--${report.verdict.status}`}>{report.verdict.label}</span>
      </div>
      <div className="cal-card__scores">
        <div>
          <span>模型 Brier</span>
          <strong>{formatNumber(model.brier)}</strong>
        </div>
        <div>
          <span>基线 · 全局通过率</span>
          <strong>{formatNumber(baselines.global.brier)}</strong>
        </div>
        <div>
          <span>基线 · 上次结果</span>
          <strong>{formatNumber(baselines.lastResult.brier)}</strong>
        </div>
      </div>
      <p className="cal-card__line">
        {highN > 0
          ? `预测 60–100% 掌握的题，实际掌握 ${highGood}/${highN}；`
          : ''}
        {report.verdict.note}
        {report.verdict.smallSample ? ` 当前样本 n=${report.n}，区间较宽，仅作观察。` : ''}
      </p>
      {buckets.length > 0 && (
        <div className="cal-card__buckets">
          {buckets.map((bucket) => (
            <span key={bucket.index}>
              预测 {Math.round(bucket.lo * 100)}–{Math.round(bucket.hi * 100)}%：实际掌握 {bucket.good}/{bucket.n}
            </span>
          ))}
        </div>
      )}
      {onOpen && (
        <button type="button" className="text-action" onClick={onOpen}>
          查看完整校准报告与分桶 <Icon name="arrowRight" size={13} />
        </button>
      )}
    </div>
  );
}
