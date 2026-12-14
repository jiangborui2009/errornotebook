function normalizeBase(endpoint) {
  let base = String(endpoint || '').trim().replace(/\/+$/, '');
  if (!base) throw new Error('还没有填写同步服务地址');
  if (!/^https?:\/\//i.test(base)) throw new Error('同步地址需要以 http:// 或 https:// 开头');
  base = base.replace(/\/(api\/snapshot|health)$/i, '');
  return base;
}

function tokenOf(token) {
  const value = String(token || '').trim();
  if (!value) throw new Error('还没有填写同步密钥');
  return value;
}

async function request(url, options, timeout = 60000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const text = await response.text();
    let body = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = null;
    }
    if (!response.ok) {
      const error = new Error((body && body.error) || `同步服务返回 ${response.status}`);
      error.status = response.status;
      if (body && body.error === 'conflict' && body.data) {
        error.code = 'conflict';
        error.snapshot = { rev: body.rev, data: body.data, updatedAt: body.updatedAt };
      }
      throw error;
    }
    return body;
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('同步请求超时，请检查网络或服务是否在线');
    if (error instanceof TypeError) throw new Error('无法连接同步服务，请确认地址正确、服务已启动、手机和电脑在同一网络');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function syncHealth({ endpoint, token }) {
  const base = normalizeBase(endpoint);
  return request(`${base}/health`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${tokenOf(token)}` },
  }, 15000);
}

async function pull(base, token) {
  return request(`${base}/api/snapshot`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });
}

async function push(base, token, { questions, paperIds, exams, examPlan, essays, baseRev, force }) {
  return request(`${base}/api/snapshot`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      baseRev: baseRev == null ? 0 : baseRev,
      force: Boolean(force),
      data: {
        schemaVersion: 1,
        questions,
        paperIds,
        exams: Array.isArray(exams) ? exams : [],
        examPlan: Array.isArray(examPlan) ? examPlan : [],
        essays: Array.isArray(essays) ? essays : [],
      },
    }),
  }, 120000);
}

function questionTime(question) {
  const time = Date.parse(question?.updatedAt || question?.createdAt || '');
  return Number.isFinite(time) ? time : 0;
}

function newer(a, b) {
  const ta = questionTime(a);
  const tb = questionTime(b);
  if (ta !== tb) return ta > tb;
  return JSON.stringify(a) >= JSON.stringify(b);
}

function mergeEntities(localList, remoteList) {
  const remoteItems = Array.isArray(remoteList) ? remoteList : [];
  const localItems = Array.isArray(localList) ? localList : [];
  const map = new Map();
  remoteItems.forEach((item) => {
    if (item && item.id) map.set(item.id, item);
  });
  localItems.forEach((item) => {
    if (!item || !item.id) return;
    const current = map.get(item.id);
    if (!current || newer(item, current)) map.set(item.id, item);
  });
  return Array.from(map.values());
}

export function mergeSnapshots(local, remote) {
  const localList = Array.isArray(local?.questions) ? local.questions : [];
  const remoteList = Array.isArray(remote?.questions) ? remote.questions : [];
  const map = new Map();
  remoteList.forEach((question) => {
    if (question && question.id) map.set(question.id, question);
  });
  localList.forEach((question) => {
    if (!question || !question.id) return;
    const current = map.get(question.id);
    if (!current || newer(question, current)) map.set(question.id, question);
  });
  const questions = Array.from(map.values()).sort((a, b) =>
    String(b.createdAt || '').localeCompare(String(a.createdAt || '')),
  );
  const ids = new Set(questions.map((question) => question.id));
  const paperIds = [];
  [...(local?.paperIds || []), ...(remote?.paperIds || [])].forEach((id) => {
    if (ids.has(id) && !paperIds.includes(id)) paperIds.push(id);
  });
  return {
    questions,
    paperIds,
    exams: mergeEntities(local?.exams, remote?.exams),
    examPlan: mergeEntities(local?.examPlan, remote?.examPlan),
    essays: mergeEntities(local?.essays, remote?.essays),
  };
}

export async function syncNow({ endpoint, token, mode = 'merge', questions = [], paperIds = [], exams = [], examPlan = [], essays = [] }) {
  const base = normalizeBase(endpoint);
  const key = tokenOf(token);

  if (mode === 'pull') {
    const remote = await pull(base, key);
    if (!remote?.data) throw new Error('远端还没有数据，先在另一台设备点一次同步');
    return {
      mode,
      questions: remote.data.questions || [],
      paperIds: remote.data.paperIds || [],
      exams: remote.data.exams || [],
      examPlan: remote.data.examPlan || [],
      essays: remote.data.essays || [],
      rev: remote.rev,
    };
  }

  if (mode === 'push') {
    const result = await push(base, key, { questions, paperIds, exams, examPlan, essays, force: true });
    return { mode, questions, paperIds, exams, examPlan, essays, rev: result.rev };
  }

  const remote = await pull(base, key);
  const merged = mergeSnapshots(
    { questions, paperIds, exams, examPlan, essays },
    remote?.data || { questions: [], paperIds: [], exams: [], examPlan: [], essays: [] },
  );
  try {
    const result = await push(base, key, {
      questions: merged.questions,
      paperIds: merged.paperIds,
      exams: merged.exams,
      examPlan: merged.examPlan,
      essays: merged.essays,
      baseRev: remote.rev,
    });
    return { mode, ...merged, rev: result.rev };
  } catch (error) {
    if (error.code === 'conflict' && error.snapshot) {
      const retried = mergeSnapshots(merged, error.snapshot.data);
      const result = await push(base, key, {
        questions: retried.questions,
        paperIds: retried.paperIds,
        exams: retried.exams,
        examPlan: retried.examPlan,
        essays: retried.essays,
        baseRev: error.snapshot.rev,
      });
      return { mode, ...retried, rev: result.rev };
    }
    throw error;
  }
}
