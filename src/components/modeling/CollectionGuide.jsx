import React, { useMemo } from 'react';
import Icon from '../Icon.jsx';
import { Badge, Button } from '../ui.jsx';
import { collectReviewLog, evaluateSimulatorBacktest } from '../../lib/modeling/backtest.js';
import { buildCalibrationCsv, buildModelingExport, exportStamp } from '../../lib/modeling/exportData.js';
import { APP_VERSION } from '../../lib/updates.js';
import { downloadText } from '../../lib/storage.js';

const PREDICT_TARGET = 30;
const HUMAN_TARGET = 30;
const N1_TARGET = 40;

function percent(value, target) {
  if (!target) return 0;
  return Math.min(100, Math.max(0, Math.round((value / target) * 100)));
}

/**
 * 校准数据收集引导（1.11）：
 * 告诉用户「不需要额外操作、数据怎么来、现在攒了多少、还差什么、怎么导出」。
 */
export default function CollectionGuide({
  questions,
  settings,
  n1,
  simulatorLogs,
  onNavigate,
  onOpenTab,
  onToast,
}) {
  const reviewLog = useMemo(() => collectReviewLog(questions), [questions]);
  const predictedN = reviewLog.filter((row) => row.predictedP != null).length;
  const confidenceN = reviewLog.filter((row) => row.confidenceP != null).length;
  const gate = useMemo(() => evaluateSimulatorBacktest(simulatorLogs), [simulatorLogs]);
  const pairs = Array.isArray(n1?.pairs) ? n1.pairs : [];
  const n1Complete = pairs.filter(
    (pair) => (pair.y1 === 0 || pair.y1 === 1) && (pair.y2 === 0 || pair.y2 === 1),
  ).length;
  const hasAnyData = reviewLog.length > 0 || pairs.length > 0 || (simulatorLogs || []).length > 0;

  const items = [
    {
      id: 'predicted',
      label: '复盘预测样本',
      value: predictedN,
      target: PREDICT_TARGET,
      hint: '每次复盘点结果前，模型先写下「这次能达到已掌握」的概率。累计 ≥ 30 条后，预测从分层 Beta 平滑切换为岭正则逻辑回归，校准结论也更稳。',
      action: '去今日复盘',
      onClick: () => onNavigate?.('review'),
    },
    {
      id: 'human',
      label: '自评对照样本',
      value: confidenceN,
      target: HUMAN_TARGET,
      hint: '复盘前拖动「自评概率」滑块才会记录（不拖动不记录）；用来对比「你猜的」和「模型猜的」谁更准，帮你看清是假会还是真会。',
      action: '去今日复盘',
      onClick: () => onNavigate?.('review'),
    },
    {
      id: 'simulator',
      label: '模拟器回测',
      value: gate.n,
      target: gate.required,
      hint: '模拟器先记情景预测，考后补实际得分。带实际成绩的考试 ≥ 3 次、且 MAE 与目标线 Brier 都不劣于「上次成绩 / 历史平均」，才通过门槛。',
      action: gate.status === 'calibrated' ? '查看模拟器' : '去记录回测',
      onClick: () => onOpenTab?.('simulator'),
    },
    {
      id: 'n1',
      label: 'N1 配对实验',
      value: n1Complete,
      target: N1_TARGET,
      hint: 'P = 40 对完整配对时，最小可检测效应约 30 个百分点；N1 结果只代表你自己，作为个案证据而不是普遍结论。',
      action: '打开 N1 实验',
      onClick: () => onOpenTab?.('n1'),
    },
  ];

  function handleExportCsv() {
    const csv = buildCalibrationCsv(questions);
    downloadText(`shiyi-calibration-${APP_VERSION}-${exportStamp()}.csv`, csv, 'text/csv');
    onToast?.({ type: 'success', message: `已导出 ${reviewLog.length} 条复盘记录（CSV）` });
  }

  function handleExportJson() {
    const data = buildModelingExport({
      questions,
      settings,
      n1,
      simulatorLogs,
      appVersion: APP_VERSION,
      now: new Date(),
    });
    downloadText(
      `shiyi-modeling-${APP_VERSION}-${exportStamp()}.json`,
      JSON.stringify(data, null, 2),
      'application/json',
    );
    onToast?.({ type: 'success', message: '已导出完整建模数据（JSON）' });
  }

  return (
    <section className="panel collection-guide">
      <header className="panel__head">
        <div>
          <h2>校准数据收集 · 已在后台自动积累</h2>
          <p>
            不需要额外操作：复盘前模型先写下预测（结果出现前不显示，避免影响你的判断），拖动的自评概率也会一起记录。
            只保存在本机，不上传；攒够样本，下面的校准报告才有说服力。
          </p>
        </div>
        <Badge tone="plain" icon="shield">只存本机 · 不上传</Badge>
      </header>

      <div className="collection-progress">
        {items.map((item) => {
          const done = item.value >= item.target;
          return (
            <div key={item.id} className={`collection-item ${done ? 'is-done' : ''}`}>
              <div className="collection-item__head">
                <span className="collection-item__label">{item.label}</span>
                <span className="collection-item__value">
                  <strong>{item.value}</strong> / {item.target}
                  {done && <Icon name="checkCircle" size={13} />}
                </span>
              </div>
              <div className="collection-progress__bar">
                <span style={{ width: `${percent(item.value, item.target)}%` }} />
              </div>
              <p>{item.hint}</p>
              <button type="button" className="text-action" onClick={item.onClick}>
                {item.action} <Icon name="arrowRight" size={12} />
              </button>
            </div>
          );
        })}
      </div>

      <div className="collection-export">
        <div>
          <strong><Icon name="download" size={14} /> 导出数据（给自己的 N1 实验 / 论文分析）</strong>
          <p>
            校准 CSV：每次复盘的预测、自评、结果与两个基线概率；完整 JSON：额外包含 N1 配对与分析、模拟器回测日志、当前权重配置。
          </p>
        </div>
        <div className="collection-export__actions">
          <Button size="sm" variant="secondary" icon="download" onClick={handleExportCsv} disabled={!reviewLog.length}>
            校准数据 CSV
          </Button>
          <Button size="sm" variant="secondary" icon="download" onClick={handleExportJson} disabled={!hasAnyData}>
            完整建模 JSON
          </Button>
        </div>
      </div>

      <p className="modeling-footnote modeling-footnote--pad">
        数据收集完全在本机进行，不依赖云端；换设备或清除浏览器数据前请先导出备份。导出的 JSON 可能包含题目内容，请妥善保管。
      </p>
    </section>
  );
}
