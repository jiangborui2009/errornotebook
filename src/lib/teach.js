// 拾遗 · 教师讲题台（1.14 beta）
// 纯逻辑模块：不依赖浏览器与 React，scripts/smoke.mjs 直接引用做验收测试。
// 定位：系统只提供排序建议，教师保留最终决定权。
// 明确不做：知识点推断、跨试卷题号归并、学生个人能力诊断、错误率在缺少总人数时的估算。

export const WEIGHT_WRONG = 0.7;
export const WEIGHT_RECENT = 0.3;
export const RECENT_WEIGHTS = [3, 2, 1];
export const RECENT_MAX = RECENT_WEIGHTS[0];

export function teachId(prefix = 't') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function toInt(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.round(n);
}

function nowIso() {
  return new Date().toISOString();
}

/** 题号统一成可比较的字符串：全角转半角、去空白。 */
export function normalizeNumber(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .replace(/\s+/g, '')
    .trim();
}

export function numberSortValue(number) {
  const m = /^(\d+)/.exec(normalizeNumber(number));
  return m ? Number(m[1]) : Number.POSITIVE_INFINITY;
}

/** 学生标识归一化：用于名单去重，避免同一学生重复录入虚增答错人数。 */
export function normalizeStudentKey(name) {
  return String(name ?? '')
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** 解析答错学生名单：支持换行、逗号、分号、顿号分隔；同一学生只算一次。 */
export function parseRoster(input) {
  const parts = String(input ?? '')
    .split(/[\n,，;；、\t]+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const seen = new Map();
  const duplicates = [];
  for (const part of parts) {
    const key = normalizeStudentKey(part);
    if (!key) continue;
    if (seen.has(key)) {
      duplicates.push(part);
      continue;
    }
    seen.set(key, part);
  }
  return {
    names: Array.from(seen.values()),
    rawCount: parts.length,
    duplicateCount: duplicates.length,
    duplicates,
  };
}

export function createEmptyDraft() {
  return {
    steps: '',
    mistakes: '',
    followups: '',
    answerSuggestion: '',
    aiGenerated: false,
    aiAt: '',
    aiModel: '',
    teacherChecked: false,
    updatedAt: '',
  };
}

export function createEmptyTeach() {
  return {
    papers: [],
    items: [],
    order: [],
    scriptTitle: '下节课讲题草稿',
    scriptNote: '',
    scopePaperIds: null, // null = 全部试卷；数组 = 显式勾选（空数组表示一份都没选）
    dateFrom: '',
    dateTo: '',
    updatedAt: '',
  };
}

function normalizeDraft(raw) {
  const d = raw && typeof raw === 'object' ? raw : {};
  return {
    steps: String(d.steps || ''),
    mistakes: String(d.mistakes || ''),
    followups: String(d.followups || ''),
    answerSuggestion: String(d.answerSuggestion || ''),
    aiGenerated: Boolean(d.aiGenerated),
    aiAt: String(d.aiAt || ''),
    aiModel: String(d.aiModel || ''),
    teacherChecked: Boolean(d.teacherChecked),
    updatedAt: String(d.updatedAt || ''),
  };
}

function normalizePaper(raw, index = 0) {
  const p = raw && typeof raw === 'object' ? raw : {};
  const total = toInt(p.totalStudents);
  return {
    id: String(p.id || `tp_import_${index}`),
    name: String(p.name || '').trim(),
    date: String(p.date || '').trim(),
    totalStudents: total && total > 0 ? total : null,
    isDemo: Boolean(p.isDemo),
    className: String(p.className || '').trim(),
    createdAt: String(p.createdAt || nowIso()),
  };
}

export function normalizeItem(raw, index = 0) {
  const it = raw && typeof raw === 'object' ? raw : {};
  const wrong = toInt(it.wrongCount);
  const total = toInt(it.totalStudents);
  return {
    id: String(it.id || `ti_import_${index}`),
    paperId: String(it.paperId || ''),
    number: normalizeNumber(it.number),
    stem: String(it.stem || ''),
    image: String(it.image || ''),
    wrongCount: wrong !== null && wrong >= 0 ? wrong : 0,
    totalStudents: total && total > 0 ? total : null,
    answer: String(it.answer || ''),
    tag: String(it.tag || '').trim(),
    roster: Array.isArray(it.roster) ? it.roster.map((n) => String(n || '').trim()).filter(Boolean) : [],
    mustTeach: Boolean(it.mustTeach),
    removed: Boolean(it.removed),
    inScript: Boolean(it.inScript),
    draft: normalizeDraft(it.draft),
    createdAt: String(it.createdAt || nowIso()),
    updatedAt: String(it.updatedAt || nowIso()),
  };
}

export function normalizeTeach(raw) {
  const t = raw && typeof raw === 'object' ? raw : {};
  const papers = (Array.isArray(t.papers) ? t.papers : [])
    .map((p, i) => normalizePaper(p, i))
    .filter((p) => p.name);
  const paperIds = new Set(papers.map((p) => p.id));
  const items = (Array.isArray(t.items) ? t.items : [])
    .map((it, i) => normalizeItem(it, i))
    .filter((it) => it.paperId && paperIds.has(it.paperId) && it.number);
  const itemIds = new Set(items.map((it) => it.id));
  const scope = Array.isArray(t.scopePaperIds)
    ? t.scopePaperIds.filter((id) => paperIds.has(id))
    : null;
  return {
    papers,
    items,
    order: (Array.isArray(t.order) ? t.order : []).filter((id) => itemIds.has(id)),
    scriptTitle: String(t.scriptTitle || '下节课讲题草稿'),
    scriptNote: String(t.scriptNote || ''),
    scopePaperIds: scope,
    dateFrom: String(t.dateFrom || ''),
    dateTo: String(t.dateTo || ''),
    updatedAt: String(t.updatedAt || ''),
  };
}

export function itemKey(paperId, number) {
  return `${paperId}::${normalizeNumber(number)}`;
}

/**
 * 校验一条题目录入。
 * - 提供了答错学生名单时，答错人数以「去重后的名单人数」为准，名单优先于手填数字；
 * - 名单里同一学生出现多次只算一次；
 * - 答错人数不能超过参与总人数。
 */
export function validateItemInput(input = {}) {
  const errors = [];
  const number = normalizeNumber(input.number);
  if (!number) errors.push('请填写题号');
  const roster = parseRoster(input.rosterText || '');
  let wrongCount = roster.names.length ? roster.names.length : toInt(input.wrongCount);
  if (wrongCount === null || wrongCount < 0) {
    errors.push('请填写答错人数（非负整数）');
    wrongCount = 0;
  }
  const totalStudents = toInt(input.totalStudents);
  if (input.totalStudents !== '' && input.totalStudents != null && (totalStudents === null || totalStudents <= 0)) {
    errors.push('参与总人数需为正整数');
  }
  if (totalStudents !== null && totalStudents > 0 && wrongCount > totalStudents) {
    errors.push('答错人数不能超过参与总人数');
  }
  return { ok: errors.length === 0, errors, number, wrongCount, totalStudents, roster };
}

/** 新增试卷。 */
export function addPaper(teach, paper) {
  const created = normalizePaper({ ...paper, id: paper.id || teachId('tp') }, 0);
  return { ...teach, papers: [...teach.papers, created], updatedAt: nowIso() };
}

/** 删除试卷及其题目、顺序与勾选记录。 */
export function removePaper(teach, paperId) {
  const items = teach.items.filter((it) => it.paperId !== paperId);
  const itemIds = new Set(items.map((it) => it.id));
  const scope = Array.isArray(teach.scopePaperIds)
    ? teach.scopePaperIds.filter((id) => id !== paperId)
    : teach.scopePaperIds;
  return {
    ...teach,
    papers: teach.papers.filter((p) => p.id !== paperId),
    items,
    order: teach.order.filter((id) => itemIds.has(id)),
    scopePaperIds: scope,
    updatedAt: nowIso(),
  };
}

/**
 * 录入题目：同一份试卷的同一题号只保留一条记录，重复录入是「覆盖更新」而不是累加，
 * 因此不会因为重复提交而虚增答错人数。
 */
export function upsertItem(teach, item) {
  const normalized = normalizeItem({ ...item, id: item.id || teachId('ti') }, 0);
  const key = itemKey(normalized.paperId, normalized.number);
  const existing = teach.items.find((it) => itemKey(it.paperId, it.number) === key);
  if (existing) {
    // 覆盖更新时，留空的文本字段保留原值：只改人数不会把已录入的题干/答案/图片清掉。
    // 需要清空某个字段时，在右侧题目信息里直接编辑。
    const keepIfEmpty = (next, prev) => (String(next ?? '').trim() ? next : prev);
    const merged = {
      ...existing,
      ...normalized,
      stem: keepIfEmpty(normalized.stem, existing.stem),
      answer: keepIfEmpty(normalized.answer, existing.answer),
      tag: keepIfEmpty(normalized.tag, existing.tag),
      image: keepIfEmpty(normalized.image, existing.image),
      // 名单跟着这次录入走：只改人数、不再提供名单时，旧名单已经对不上新人数，直接清掉
      roster: normalized.roster,
      id: existing.id,
      // 教师在草稿与取舍上的决定不被覆盖
      draft: existing.draft,
      mustTeach: existing.mustTeach,
      removed: existing.removed,
      inScript: existing.inScript,
      createdAt: existing.createdAt,
      updatedAt: nowIso(),
    };
    return {
      teach: { ...teach, items: teach.items.map((it) => (it.id === existing.id ? merged : it)), updatedAt: nowIso() },
      action: 'updated',
      item: merged,
    };
  }
  return {
    teach: { ...teach, items: [...teach.items, normalized], updatedAt: nowIso() },
    action: 'created',
    item: normalized,
  };
}

export function updateItem(teach, itemId, patch) {
  return {
    ...teach,
    items: teach.items.map((it) => (it.id === itemId ? { ...it, ...patch, updatedAt: nowIso() } : it)),
    updatedAt: nowIso(),
  };
}

function inDateRange(date, from, to) {
  if (!date) return !from && !to;
  if (from && date < from) return false;
  if (to && date > to) return false;
  return true;
}

/** 当前统计范围：勾选的试卷 ∩ 日期范围，按日期从新到旧排序。 */
export function scopePapers(teach) {
  const selected = Array.isArray(teach.scopePaperIds) ? new Set(teach.scopePaperIds) : null;
  return teach.papers
    .filter((p) => (!selected || selected.has(p.id)) && inDateRange(p.date, teach.dateFrom, teach.dateTo))
    .slice()
    .sort((a, b) => (a.date === b.date ? (a.id < b.id ? -1 : 1) : a.date < b.date ? 1 : -1));
}

function percent(n) {
  return `${Math.round(n * 100)}%`;
}

/**
 * 计算范围内每道题的优先级与排序理由。
 * 优先级 = 70% × 答错人数标准化得分 + 30% × 近期错题权重
 *   - 答错人数标准化得分 = 本题答错人数 ÷ 范围内最高答错人数
 *   - 近期权重：最近一份试卷 3，前一份 2，再前一份 1，更早 0
 * 理由文本与参与计算的数值同源生成，保证「排序理由与计算结果一致」。
 */
export function computeRows(teach) {
  const papers = scopePapers(teach);
  const paperById = new Map(papers.map((p) => [p.id, p]));
  const rankById = new Map(papers.map((p, index) => [p.id, index]));
  const items = teach.items.filter((it) => paperById.has(it.paperId));
  const maxWrong = items.reduce((max, it) => Math.max(max, it.wrongCount || 0), 0);

  const tagStats = new Map();
  for (const it of items) {
    const tag = (it.tag || '').trim();
    if (!tag) continue;
    const stat = tagStats.get(tag) || { tag, papers: new Set(), personTimes: 0, records: 0 };
    stat.papers.add(it.paperId);
    stat.personTimes += it.wrongCount || 0;
    stat.records += 1;
    tagStats.set(tag, stat);
  }

  const rows = items.map((it) => {
    const paper = paperById.get(it.paperId);
    const rank = rankById.get(it.paperId);
    const recentWeight = RECENT_WEIGHTS[rank] || 0;
    const wrongCount = it.wrongCount || 0;
    const normWrong = maxWrong > 0 ? wrongCount / maxWrong : 0;
    const recentNorm = recentWeight / RECENT_MAX;
    const wrongPart = WEIGHT_WRONG * normWrong;
    const recentPart = WEIGHT_RECENT * recentNorm;
    const score = wrongPart + recentPart;

    const itemTotal = it.totalStudents;
    const paperTotal = paper.totalStudents;
    const totalStudents = itemTotal ?? paperTotal ?? null;
    const totalSource = itemTotal ? '题目' : paperTotal ? '试卷' : '';
    const overCount = totalStudents != null && wrongCount > totalStudents;
    // 没有参与总人数时不计算错误率；数据自相矛盾时也不给出错误率
    const rate = totalStudents != null && !overCount ? wrongCount / totalStudents : null;

    const reason = [];
    reason.push(
      totalStudents != null
        ? `答错 ${wrongCount} 人，参与统计 ${totalStudents} 人（总人数来自${totalSource}），错误率 ${percent(rate ?? 0)}`
        : `答错 ${wrongCount} 人；未录入参与总人数，只显示答错人数，不计算错误率`,
    );
    if (overCount) reason.push('答错人数大于参与总人数，数据需核对，暂不计算错误率');
    reason.push(
      recentWeight > 0
        ? `所在试卷《${paper.name}》是所选范围内第 ${rank + 1} 近的一份，近期权重 ${recentWeight}`
        : `所在试卷《${paper.name}》不在最近三份试卷之内，近期权重 0`,
    );
    reason.push(
      `综合优先级 = 70% × ${normWrong.toFixed(2)}（答错 ${wrongCount} ÷ 范围内最高 ${maxWrong}）+ 30% × ${recentNorm.toFixed(2)}（权重 ${recentWeight} ÷ 3）= ${score.toFixed(3)}`,
    );

    const tagStat = (it.tag || '').trim() ? tagStats.get((it.tag || '').trim()) : null;
    let tagNote = '';
    if (tagStat && tagStat.papers.size > 1) {
      tagNote = `教师标注的考点「${tagStat.tag}」在范围内 ${tagStat.papers.size} 份试卷共 ${tagStat.personTimes} 人次答错（按教师标注归并；同一学生多次答错会重复计数，不代表独立人数）`;
    }

    return {
      ...it,
      paperName: paper.name,
      paperDate: paper.date,
      paperIsDemo: Boolean(paper.isDemo),
      className: paper.className || '',
      rank,
      recentWeight,
      normWrong,
      recentNorm,
      wrongPart,
      recentPart,
      score,
      maxWrong,
      totalStudents,
      totalSource,
      rate,
      overCount,
      reason,
      tagNote,
    };
  });

  return { papers, rows, maxWrong };
}

/** 系统推荐顺序：优先级降序 → 答错人数降序 → 试卷日期降序 → 题号升序。 */
export function systemCompare(a, b) {
  if (b.score !== a.score) return b.score - a.score;
  if ((b.wrongCount || 0) !== (a.wrongCount || 0)) return (b.wrongCount || 0) - (a.wrongCount || 0);
  if (a.paperDate !== b.paperDate) return a.paperDate < b.paperDate ? 1 : -1;
  const na = numberSortValue(a.number);
  const nb = numberSortValue(b.number);
  if (na !== nb) return na - nb;
  return a.id < b.id ? -1 : 1;
}

function sameOrder(a, b) {
  if (a.length !== b.length) return false;
  return a.every((id, index) => id === b[index]);
}

/**
 * 教师看到的顺序：先按教师手动顺序，再接系统推荐顺序。
 * 返回系统顺序、当前顺序、已移除题，以及顺序是否被教师改过。
 */
export function displayRows(rows, teach) {
  const system = rows.slice().sort(systemCompare);
  const byId = new Map(system.map((row) => [row.id, row]));
  const ordered = [];
  for (const id of teach.order || []) {
    const row = byId.get(id);
    if (row) {
      ordered.push(row);
      byId.delete(id);
    }
  }
  const all = [...ordered, ...byId.values()];
  const active = all.filter((row) => !row.removed);
  const removed = all.filter((row) => row.removed);
  const isCustomOrder = !sameOrder(active.map((r) => r.id), system.filter((r) => !r.removed).map((r) => r.id));
  const systemRank = new Map(system.map((row, index) => [row.id, index + 1]));
  return { system, active, removed, isCustomOrder, systemRank };
}

/** 在当前顺序里上移/下移一道题，返回新的手动顺序数组。 */
export function moveInOrder(activeIds, itemId, delta) {
  const index = activeIds.indexOf(itemId);
  if (index === -1) return activeIds;
  const target = index + delta;
  if (target < 0 || target >= activeIds.length) return activeIds;
  const next = activeIds.slice();
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved);
  return next;
}

/** 讲稿选题：必讲题 + 教师手动勾选的题，顺序跟随当前顺序。 */
export function selectedRows(active) {
  return active.filter((row) => row.mustTeach || row.inScript);
}

/**
 * 系统推荐 vs 教师最终选择。
 * 以最终选题数 N 为基准：系统推荐前 N 题与最终名单的差异、顺序差异。
 */
export function buildSelectionDiff({ system, active, selected }) {
  const n = selected.length;
  const systemRank = new Map(system.map((row, index) => [row.id, index + 1]));
  const systemTop = system.filter((row) => !row.removed).slice(0, n);
  const topIds = new Set(systemTop.map((row) => row.id));
  const finalIds = new Set(selected.map((row) => row.id));
  const systemAmongSelected = system.filter((row) => finalIds.has(row.id));
  const systemPos = new Map(systemAmongSelected.map((row, index) => [row.id, index + 1]));

  const added = selected
    .filter((row) => !topIds.has(row.id))
    .map((row) => ({ id: row.id, number: row.number, paperName: row.paperName, systemRank: systemRank.get(row.id), mustTeach: row.mustTeach }));
  const dropped = systemTop
    .filter((row) => !finalIds.has(row.id))
    .map((row) => ({ id: row.id, number: row.number, paperName: row.paperName, systemRank: systemRank.get(row.id), removed: row.removed }));
  const reordered = selected
    .filter((row, index) => systemPos.get(row.id) !== index + 1)
    .map((row, index) => ({
      id: row.id,
      number: row.number,
      paperName: row.paperName,
      systemPosition: systemPos.get(row.id),
      finalPosition: index + 1,
    }));
  const removedRows = active.length ? system.filter((row) => row.removed) : [];

  return {
    selectedCount: n,
    systemTop,
    added,
    dropped,
    reordered,
    removed: removedRows.map((row) => ({ id: row.id, number: row.number, paperName: row.paperName, systemRank: systemRank.get(row.id) })),
    summary: {
      selectedCount: n,
      systemTopCount: systemTop.length,
      addedCount: added.length,
      droppedCount: dropped.length,
      reorderedCount: reordered.length,
      removedCount: removedRows.length,
      mustTeachCount: selected.filter((row) => row.mustTeach).length,
    },
  };
}

/** 题号分布（辅助图表）：只按单份试卷展示，不做跨试卷推断。 */
export function numberDistribution(rows, paperId) {
  return rows
    .filter((row) => row.paperId === paperId)
    .slice()
    .sort((a, b) => numberSortValue(a.number) - numberSortValue(b.number))
    .map((row) => ({ number: row.number, wrongCount: row.wrongCount || 0, rate: row.rate }));
}

/** 讲稿里一道题要展示/打印的字段；缺内容时明确标记「待教师补充」。 */
export function scriptSections(row) {
  const draft = row.draft || createEmptyDraft();
  const hasAnswer = Boolean((row.answer || '').trim());
  const fields = [
    { key: 'answer', label: '正确答案', text: hasAnswer ? row.answer : '', pending: !hasAnswer },
    { key: 'steps', label: '分步讲解', text: draft.steps || '', pending: !draft.steps },
    { key: 'mistakes', label: '常见错误', text: draft.mistakes || '', pending: !draft.mistakes },
    { key: 'followups', label: '课堂追问 / 变式题', text: draft.followups || '', pending: !draft.followups },
  ];
  return {
    heading: `第 ${row.number} 题`,
    source: `${row.paperName}${row.paperDate ? `（${row.paperDate}）` : ''}`,
    isDemo: Boolean(row.paperIsDemo),
    stem: row.stem || '',
    stemPending: !(row.stem || '').trim() && !row.image,
    image: row.image || '',
    answerSuggestion: draft.answerSuggestion || '',
    aiUnchecked: Boolean(draft.aiGenerated && !draft.teacherChecked),
    aiGenerated: Boolean(draft.aiGenerated),
    fields,
    pendingLabels: fields.filter((f) => f.pending).map((f) => f.label),
  };
}

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function nl2br(text) {
  return escapeHtml(text).replace(/\n/g, '<br />');
}

/** 导出独立可打印的 HTML 页面（不依赖应用与网络）。 */
export function buildScriptHtml({ title, note, rows, generatedAt }) {
  const hasDemo = rows.some((row) => row.paperIsDemo);
  const blocks = rows
    .map((row, index) => {
      const section = scriptSections(row);
      const fields = section.fields
        .map((field) => {
          const body = field.pending
            ? '<p class="pending">待教师补充</p>'
            : `<p>${nl2br(field.text)}</p>`;
          return `<div class="field"><h4>${escapeHtml(field.label)}</h4>${body}</div>`;
        })
        .join('');
      const stem = section.stemPending
        ? '<p class="pending">待教师补充（原题未录入）</p>'
        : `<p>${nl2br(section.stem)}</p>`;
      const image = section.image ? `<img src="${escapeHtml(section.image)}" alt="第 ${escapeHtml(row.number)} 题原图" />` : '';
      const ai = section.aiUnchecked ? '<span class="tag tag--ai">AI 草稿，需教师核对</span>' : '';
      const demo = section.isDemo ? '<span class="tag tag--demo">虚构演示数据</span>' : '';
      return `
    <section class="item">
      <header>
        <h3>${index + 1}. ${escapeHtml(section.heading)}</h3>
        <span class="src">${escapeHtml(section.source)}</span>
        ${demo}${ai}
      </header>
      <div class="field"><h4>原题</h4>${stem}${image}</div>
      ${fields}
    </section>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title || '讲题草稿')}</title>
<style>
  @page { size: A4; margin: 16mm 15mm; }
  body { font-family: "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif; color: #1f2937; line-height: 1.7; margin: 0; padding: 24px; background: #fff; }
  .wrap { max-width: 820px; margin: 0 auto; }
  h1 { font-size: 22px; margin: 0 0 6px; }
  .meta { color: #6b7280; font-size: 12px; margin-bottom: 4px; }
  .note { font-size: 13px; color: #374151; white-space: pre-wrap; margin: 8px 0 16px; }
  .banner { border: 1px solid #d9b36c; background: #fdf6e7; color: #8a5b12; padding: 8px 12px; border-radius: 8px; font-size: 12.5px; margin-bottom: 16px; }
  .item { border-top: 1px solid #e5e7eb; padding: 14px 0; break-inside: avoid; }
  .item header { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px; }
  .item h3 { font-size: 16px; margin: 0; }
  .src { color: #6b7280; font-size: 12px; }
  .tag { font-size: 11px; padding: 1px 8px; border-radius: 999px; }
  .tag--ai { background: #fdecec; color: #b23b3b; }
  .tag--demo { background: #eef0ff; color: #4457d6; }
  .field { margin: 8px 0; }
  .field h4 { font-size: 12.5px; color: #4b5563; margin: 0 0 2px; font-weight: 600; }
  .field p { margin: 0; font-size: 13.5px; white-space: pre-wrap; }
  .pending { color: #b45309; font-style: italic; }
  img { max-width: 100%; max-height: 360px; border: 1px solid #e5e7eb; border-radius: 6px; margin-top: 6px; }
  footer { margin-top: 24px; border-top: 1px solid #e5e7eb; padding-top: 10px; color: #9ca3af; font-size: 11.5px; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>
  <div class="wrap">
    <h1>${escapeHtml(title || '讲题草稿')}</h1>
    <div class="meta">共 ${rows.length} 题 · 生成时间 ${escapeHtml(generatedAt || '')}</div>
    ${hasDemo ? '<div class="banner">本稿包含虚构演示数据，仅用于试用，不代表任何真实班级。</div>' : ''}
    ${note ? `<div class="note">${escapeHtml(note)}</div>` : ''}
    ${blocks}
    <footer>由拾遗 · 讲题台生成。系统排序只是建议，最终取舍由教师决定；AI 生成内容需教师核对后方可使用。</footer>
  </div>
</body>
</html>`;
}

/** 合并演示数据：已存在的演示试卷先移除，避免重复导入。 */
export function mergeDemoTeach(teach, demo) {
  const withoutDemo = {
    ...teach,
    papers: teach.papers.filter((p) => !p.isDemo),
  };
  const demoPaperIds = new Set(withoutDemo.papers.map((p) => p.id));
  const items = withoutDemo.items.filter((it) => demoPaperIds.has(it.paperId));
  const itemIds = new Set(items.map((it) => it.id));
  return {
    ...withoutDemo,
    items: [...items, ...demo.items.map((it) => normalizeItem(it))],
    order: (teach.order || []).filter((id) => itemIds.has(id)),
    // 载入演示后范围回到「全部试卷」，否则新试卷不在勾选范围内会看不见
    scopePaperIds: null,
    papers: [...withoutDemo.papers, ...demo.papers.map((p) => normalizePaper(p))],
    updatedAt: nowIso(),
  };
}

/** 移除全部演示数据。 */
export function stripDemoTeach(teach) {
  const papers = teach.papers.filter((p) => !p.isDemo);
  const paperIds = new Set(papers.map((p) => p.id));
  const items = teach.items.filter((it) => paperIds.has(it.paperId));
  const itemIds = new Set(items.map((it) => it.id));
  return {
    ...teach,
    papers,
    items,
    order: teach.order.filter((id) => itemIds.has(id)),
    scopePaperIds: Array.isArray(teach.scopePaperIds) ? teach.scopePaperIds.filter((id) => paperIds.has(id)) : null,
    updatedAt: nowIso(),
  };
}
