import React, { useMemo, useState } from 'react';
import Icon from '../Icon.jsx';
import { Badge, Button, EmptyState, Field } from '../ui.jsx';
import { N1_SEED } from '../../lib/modeling/config.js';
import { formatNumber, formatPercent } from '../../lib/modeling/metrics.js';
import {
  analyzePairedExperiment,
  mdeTable,
  minimumDetectableEffect,
  pairAllocation,
  validatePairInput,
} from '../../lib/modeling/n1.js';
import { formatDate, uid } from '../../lib/format.js';
import { downloadText } from '../../lib/storage.js';

const QUESTION_TYPES = ['单选', '多选', '填空', '解答'];
const EMPTY_FORM = {
  week: 1,
  q1Code: '',
  knowledge1: '',
  difficulty1: 3,
  type1: '单选',
  q2Code: '',
  knowledge2: '',
  difficulty2: 3,
  type2: '单选',
  note: '',
};

export default function N1Panel({ n1, onUpdateN1, onToast }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');

  const seed = Number.isFinite(Number(n1?.seed)) ? Number(n1.seed) : N1_SEED;
  const pairs = Array.isArray(n1?.pairs) ? n1.pairs : [];
  const analysis = useMemo(() => analyzePairedExperiment(pairs), [pairs]);
  const mdeNow = minimumDetectableEffect({ pairs: Math.max(1, analysis.P) });
  const mdeRows = mdeTable();

  function patchForm(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError('');
  }

  function addPair() {
    const knowledge1 = form.knowledge1.trim();
    const knowledge2 = form.knowledge2.trim();
    if (!knowledge1 || !knowledge2) {
      setError('请先填写两道题的子知识点（同一对必须来自不同子知识点）。');
      return;
    }
    const check = validatePairInput({
      knowledge1,
      knowledge2,
      difficulty1: Number(form.difficulty1),
      difficulty2: Number(form.difficulty2),
    });
    if (!check.ok) {
      setError(check.issues.join('；'));
      return;
    }
    const nextIndex = pairs.reduce((max, pair) => Math.max(max, (Number(pair.index) || 0) + 1), 0);
    const allocation = pairAllocation(seed, nextIndex);
    const now = new Date().toISOString();
    const pair = {
      id: uid('n1'),
      index: nextIndex,
      week: Math.max(1, Math.round(Number(form.week) || 1)),
      q1: {
        code: form.q1Code.trim() || `P${nextIndex + 1}-1`,
        knowledge: knowledge1,
        difficulty: Number(form.difficulty1) || 3,
        type: form.type1,
      },
      q2: {
        code: form.q2Code.trim() || `P${nextIndex + 1}-2`,
        knowledge: knowledge2,
        difficulty: Number(form.difficulty2) || 3,
        type: form.type2,
      },
      z1: allocation.z1,
      randomU: allocation.randomU,
      y1: null,
      y2: null,
      note: form.note.trim(),
      createdAt: now,
      updatedAt: now,
    };
    onUpdateN1?.({ pairs: [...pairs, pair] });
    setError('');
    setForm((prev) => ({ ...EMPTY_FORM, week: prev.week, difficulty1: prev.difficulty1, difficulty2: prev.difficulty2, type1: prev.type1, type2: prev.type2 }));
    onToast?.(
      `第 ${nextIndex + 1} 对已随机分配：${allocation.z1 ? '题 1 → A 主动改错' : '题 2 → A 主动改错'}（U = ${allocation.randomU.toFixed(4)}）`,
    );
  }

  function updateOutcome(pairId, key, raw) {
    const value = raw === '' ? null : Number(raw);
    const now = new Date().toISOString();
    onUpdateN1?.({
      pairs: pairs.map((pair) => (pair.id === pairId ? { ...pair, [key]: value, updatedAt: now } : pair)),
    });
  }

  function removePair(pair) {
    if (!window.confirm(`删除第 ${(Number(pair.index) || 0) + 1} 对？删除后该配对不进入分析。`)) return;
    onUpdateN1?.({ pairs: pairs.filter((item) => item.id !== pair.id) });
  }

  function exportData() {
    const payload = {
      experiment: 'N1 单被试随机交叉实验（主动改错 vs 常规复习 · 7 天延迟平行变式）',
      protocolVersion: 'v1.0',
      seed,
      exportedAt: new Date().toISOString(),
      pairs,
      analysis: analysis.P
        ? {
            P: analysis.P,
            missing: analysis.missing,
            b: analysis.b,
            c: analysis.c,
            both1: analysis.both1,
            both0: analysis.both0,
            rd: analysis.rd,
            ci: analysis.ci,
            pExact: analysis.pExact,
            oddsRatio: analysis.oddsRatio,
          }
        : null,
    };
    downloadText(`N1实验数据-${formatDate(new Date(), 'YYYYMMDD')}.json`, JSON.stringify(payload, null, 2));
    onToast?.('已导出 N1 实验数据（含种子、分配表与主分析摘要）');
  }

  let conclusion = '还没有完整的配对结局。录入配对并填入 7 天延迟变式的二值结局（完全正确 = 1）后，自动给出配对随机化检验结果。';
  if (analysis.P > 0 && analysis.ci) {
    const { low, high } = analysis.ci;
    if (low > 0 || high < 0) {
      if (analysis.rdPct >= 10) conclusion = '95% CI 不含 0 且 RD ≥ 10 个百分点：在本实验条件下有中等以上证据支持 A（主动改错）。';
      else if (analysis.rdPct < 0) conclusion = '95% CI 不含 0 且为负：在本实验条件下支持 B（常规复习）更好。';
      else conclusion = '95% CI 不含 0，但 RD 未达到预设的 10 个百分点门槛：按预注册规则不判定为中等以上证据。';
    } else {
      conclusion = '95% CI 包含 0：未检出差异（inconclusive），不能写成「证明有效」或「证明无效」。';
    }
    if (analysis.P < 10) conclusion += ` 当前仅 ${analysis.P} 对，区间很宽，仅作过程演示。`;
  }

  return (
    <div className="modeling-stack">
      <section className="modeling-intro panel">
        <div className="modeling-intro__icon"><Icon name="cpu" size={20} /></div>
        <div>
          <h3>N1 单被试随机交叉实验（预注册 v1.0）</h3>
          <p>
            每对两道题来自<strong>不同子知识点</strong>、难度差 ≤ 1；每对用固定种子 <code>{seed}</code> 随机把其中一道分到{' '}
            <strong>A 主动改错</strong>、另一道分到 <strong>B 常规复习</strong>。第 7 天做同考点平行变式，完全正确记 1。
            主分析：配对风险差 RD、精确 McNemar 检验、配对 bootstrap 95% CI。
          </p>
        </div>
        <div className="modeling-intro__steps">
          <span><em>1</em>配对 + 固定种子随机化</span>
          <span><em>2</em>7 天延迟平行变式</span>
          <span><em>3</em>精确检验 + bootstrap CI</span>
        </div>
      </section>

      <div className="n1-grid">
        <section className="panel n1-form-panel">
          <header className="panel__head">
            <div>
              <h2>添加一对实验题</h2>
              <p>随机分配在加入时生成并保存，之后不可更改或重新随机</p>
            </div>
            <Badge tone="plain">seed {seed}</Badge>
          </header>
          <div className="n1-form-grid">
            <Field label="周次">
              <input type="number" min="1" max="20" value={form.week} onChange={(e) => patchForm('week', e.target.value)} />
            </Field>
            <Field label="题 1 编号">
              <input type="text" value={form.q1Code} placeholder="如 W1-01" onChange={(e) => patchForm('q1Code', e.target.value)} />
            </Field>
            <Field label="题 1 子知识点">
              <input type="text" value={form.knowledge1} placeholder="如 导数·极值" onChange={(e) => patchForm('knowledge1', e.target.value)} />
            </Field>
            <Field label="题 1 难度">
              <select value={form.difficulty1} onChange={(e) => patchForm('difficulty1', Number(e.target.value))}>
                {[2, 3, 4, 5].map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </Field>
            <Field label="题 1 题型">
              <select value={form.type1} onChange={(e) => patchForm('type1', e.target.value)}>
                {QUESTION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="题 2 编号">
              <input type="text" value={form.q2Code} placeholder="如 W1-02" onChange={(e) => patchForm('q2Code', e.target.value)} />
            </Field>
            <Field label="题 2 子知识点">
              <input type="text" value={form.knowledge2} placeholder="须与题 1 不同" onChange={(e) => patchForm('knowledge2', e.target.value)} />
            </Field>
            <Field label="题 2 难度">
              <select value={form.difficulty2} onChange={(e) => patchForm('difficulty2', Number(e.target.value))}>
                {[2, 3, 4, 5].map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </Field>
            <Field label="题 2 题型">
              <select value={form.type2} onChange={(e) => patchForm('type2', e.target.value)}>
                {QUESTION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="备注（选填）">
              <input type="text" value={form.note} placeholder="排除原因 / 方案偏离等" onChange={(e) => patchForm('note', e.target.value)} />
            </Field>
          </div>
          {error && <p className="modeling-warning"><Icon name="alert" size={14} /> {error}</p>}
          <div className="n1-form-actions">
            <Button icon="plus" onClick={addPair}>加入并随机分配</Button>
            <span className="modeling-footnote">同一对两道题来自不同子知识点（避免 SUTVA 违背）；同一子知识点两周内不复用（洗脱期）。</span>
          </div>
        </section>

        <section className="panel n1-analysis-panel">
          <header className="panel__head">
            <div>
              <h2>主分析 · 配对二分类</h2>
              <p>完整病例分析（{analysis.P} 对入组，{analysis.missing} 对缺失/未录完）</p>
            </div>
            <Button size="sm" variant="secondary" icon="download" onClick={exportData}>导出实验数据</Button>
          </header>
          <div className="n1-kpis">
            <div><span>配对 P</span><strong>{analysis.P}</strong></div>
            <div><span>b（A 对 B 错）</span><strong>{analysis.b}</strong></div>
            <div><span>c（A 错 B 对）</span><strong>{analysis.c}</strong></div>
            <div><span>风险差 RD</span><strong>{analysis.rd == null ? '—' : `${analysis.rdPct >= 0 ? '+' : ''}${analysis.rdPct.toFixed(1)}`}<em> pp</em></strong></div>
            <div>
              <span>95% bootstrap CI</span>
              <strong>{analysis.ci ? `${formatPercent(analysis.ci.low, 0)} ~ ${formatPercent(analysis.ci.high, 0)}` : '—'}</strong>
            </div>
            <div><span>精确 McNemar p</span><strong>{analysis.pExact == null ? '—' : formatNumber(analysis.pExact, 4)}</strong></div>
          </div>
          <div className="n1-conclusion">
            <Icon name={analysis.P ? 'info' : 'alert'} size={15} />
            <p>{conclusion}</p>
          </div>
          <div className="n1-extra">
            <span>条件优势比 OR ≈ <strong>{formatNumber(analysis.oddsRatio, 2)}</strong>{analysis.smoothedOr ? '（c = 0，已平滑）' : ''}</span>
            <span>同结果对：均正确 {analysis.both1} · 均错误 {analysis.both0}</span>
            <span>配对 bootstrap B = {analysis.B} · seed = {analysis.seed}</span>
          </div>
          <div className="model-table-wrap">
            <table className="model-table mde-table">
              <thead>
                <tr>
                  <th>配对总数 P</th>
                  {mdeRows.map((row) => <th key={row.pairs}>{row.pairs}</th>)}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th>MDE（百分点，80% 效能）</th>
                  {mdeRows.map((row) => <td key={row.pairs}>{row.mdePct.toFixed(1)}</td>)}
                </tr>
              </tbody>
            </table>
          </div>
          <p className="modeling-footnote">
            假设 p_A = 0.70、p_B = 0.50；以当前 P = {analysis.P}，近似 MDE ≈ {mdeNow.mdePct.toFixed(1)} 个百分点。
            本实验只能可靠检出约 20–30 个百分点以上的效应；p &gt; 0.05 只写「未检出差异」，不写「证明无效」。
          </p>
        </section>
      </div>

      <section className="panel">
        <header className="panel__head">
          <div>
            <h2>配对记录与 7 天延迟结局</h2>
            <p>结果按题填写，分析时按随机分配自动映射到 A / B 组 · 完全正确（2 分）记 1，其余记 0</p>
          </div>
          <Badge tone="plain">{pairs.length} 对</Badge>
        </header>
        {pairs.length ? (
          <div className="model-table-wrap">
            <table className="model-table n1-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>周次</th>
                  <th>题 1（编号 · 子知识点 · 难度）</th>
                  <th>题 2（编号 · 子知识点 · 难度）</th>
                  <th>随机分配</th>
                  <th>题 1 延迟结果</th>
                  <th>题 2 延迟结果</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {pairs.map((pair) => (
                  <tr key={pair.id}>
                    <td><strong>{String((Number(pair.index) || 0) + 1).padStart(2, '0')}</strong></td>
                    <td>第 {pair.week || 1} 周</td>
                    <td>
                      <strong>{pair.q1?.code}</strong>
                      <em className="n1-cell-note">{pair.q1?.knowledge} · 难度 {pair.q1?.difficulty} · {pair.q1?.type}</em>
                    </td>
                    <td>
                      <strong>{pair.q2?.code}</strong>
                      <em className="n1-cell-note">{pair.q2?.knowledge} · 难度 {pair.q2?.difficulty} · {pair.q2?.type}</em>
                    </td>
                    <td>
                      <span className="n1-alloc">
                        <Badge tone="accent">A · {pair.z1 ? '题 1' : '题 2'}</Badge>
                        <Badge tone="plain">B · {pair.z1 ? '题 2' : '题 1'}</Badge>
                      </span>
                      <em className="n1-cell-note">U = {pair.randomU == null ? '—' : Number(pair.randomU).toFixed(4)}</em>
                    </td>
                    <td>
                      <select value={pair.y1 == null ? '' : String(pair.y1)} onChange={(e) => updateOutcome(pair.id, 'y1', e.target.value)} aria-label="题 1 延迟结果">
                        <option value="">未录入</option>
                        <option value="1">1 · 完全正确</option>
                        <option value="0">0 · 未完全正确</option>
                      </select>
                    </td>
                    <td>
                      <select value={pair.y2 == null ? '' : String(pair.y2)} onChange={(e) => updateOutcome(pair.id, 'y2', e.target.value)} aria-label="题 2 延迟结果">
                        <option value="">未录入</option>
                        <option value="1">1 · 完全正确</option>
                        <option value="0">0 · 未完全正确</option>
                      </select>
                    </td>
                    <td>
                      <button type="button" className="icon-btn icon-btn--ghost" onClick={() => removePair(pair)} aria-label="删除配对">
                        <Icon name="trash" size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            compact
            icon="cpu"
            title="还没有 N1 实验配对"
            description="按「单被试随机交叉实验方案」在左侧加入每周的配对；随机化在加入时按固定种子生成并保存。"
          />
        )}
        <p className="modeling-footnote modeling-footnote--pad">
          当前记录只保存题号、子知识点、难度、题型与二值结局，不保存原始截图或同学个人信息；导出 JSON 含种子与分配表，可复现。
          {analysis.P > 0 ? ` 当前：${analysis.P} 对完整（b=${analysis.b}，c=${analysis.c}，RD=${analysis.rdPct.toFixed(1)} pp）。` : ''}
        </p>
      </section>
    </div>
  );
}
