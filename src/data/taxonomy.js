export const SUBJECTS = [
  { id: 'chinese', name: '语文', short: '语', color: '#9A4C3B', soft: '#F4E8E2' },
  { id: 'math', name: '数学', short: '数', color: '#2E5E7E', soft: '#E5EEF4' },
  { id: 'english', name: '英语', short: '英', color: '#655687', soft: '#ECE8F4' },
  { id: 'physics', name: '物理', short: '物', color: '#286C63', soft: '#E4F0EC' },
  { id: 'chemistry', name: '化学', short: '化', color: '#9A682D', soft: '#F3EBDF' },
  { id: 'biology', name: '生物', short: '生', color: '#567544', soft: '#EAF0E3' },
];

export const SUBJECT_MAP = Object.fromEntries(SUBJECTS.map((s) => [s.id, s]));

export const KNOWLEDGE = {
  chinese: [
    { id: 'chinese-wenyan', name: '文言文阅读', keywords: ['文言文', '实词', '虚词', '翻译', '断句', '师说', '赤壁赋', '劝学', '鸿门宴', '庄子', '论语'] },
    { id: 'chinese-poetry', name: '古诗词鉴赏', keywords: ['古诗', '诗歌', '鉴赏', '意象', '抒情', '炼字', '唐诗', '宋词', '登高', '锦瑟'] },
    { id: 'chinese-modern', name: '现代文阅读', keywords: ['现代文', '小说', '散文', '作用题', '人物形象', '环境描写', '祝福', '情节', '文本'] },
    { id: 'chinese-language', name: '语言文字运用', keywords: ['成语', '病句', '衔接', '修辞', '语言运用', '标点', '补写句子', '仿写'] },
    { id: 'chinese-writing', name: '作文', keywords: ['作文', '议论文', '材料作文', '立意', '标题', '论证', '开头', '结尾', '任务驱动'] },
    { id: 'chinese-recitation', name: '名篇名句默写', keywords: ['默写', '名句', '背诵', '补写', '离骚', '琵琶行', '蜀道难'] },
  ],
  math: [
    { id: 'math-set', name: '集合与常用逻辑', keywords: ['集合', '充分条件', '必要条件', '命题', '充要条件', '量词'] },
    { id: 'math-function', name: '函数与导数', keywords: ['函数', '导数', '单调性', '极值', '最值', '零点', '切线', '指数', '对数', 'f(x)'] },
    { id: 'math-trig', name: '三角函数与解三角形', keywords: ['三角函数', '正弦', '余弦', '解三角形', 'sin', 'cos', 'tan', '周期', '正余弦定理'] },
    { id: 'math-sequence', name: '数列', keywords: ['数列', '等差', '等比', '通项', '前n项和', 'a_n', 'S_n'] },
    { id: 'math-solid', name: '立体几何', keywords: ['立体几何', '棱锥', '棱柱', '外接球', '线面', '二面角', '空间向量', '三视图', '正四面体'] },
    { id: 'math-analytic', name: '解析几何', keywords: ['解析几何', '椭圆', '双曲线', '抛物线', '直线', '圆', '焦点', '离心率', '斜率'] },
    { id: 'math-probability', name: '概率与统计', keywords: ['概率', '统计', '分布列', '期望', '方差', '独立', '抽样', '回归', '二项分布'] },
    { id: 'math-vector', name: '平面向量与复数', keywords: ['向量', '复数', '共轭', '模长', '数量积', '坐标运算'] },
    { id: 'math-inequality', name: '不等式', keywords: ['不等式', '基本不等式', '线性规划', '恒成立', '取值范围'] },
  ],
  english: [
    { id: 'english-listening', name: '听力', keywords: ['听力', 'listening', '对话', '独白'] },
    { id: 'english-reading', name: '阅读理解', keywords: ['阅读理解', 'reading', 'infer', 'passage', '主旨', '细节题', '推断'] },
    { id: 'english-cloze', name: '完形填空', keywords: ['完形', 'cloze', '上下文', '逻辑'] },
    { id: 'english-seven', name: '七选五', keywords: ['七选五', '七选五阅读', '空白处', '选项'] },
    { id: 'english-grammar', name: '语法填空', keywords: ['语法填空', 'grammar', '时态', '非谓语', '定语从句', 'fell', '从句', '介词', '语态'] },
    { id: 'english-writing', name: '应用文写作', keywords: ['应用文', '书面表达', '作文', '邀请信', '建议信', '道歉信', '通知'] },
    { id: 'english-continuation', name: '读后续写', keywords: ['读后续写', '续写', 'continuation', '情节', '人物'] },
  ],
  physics: [
    { id: 'physics-kinematics', name: '运动学', keywords: ['运动学', '加速度', '速度', '匀变速', '位移', '自由落体', '追及'] },
    { id: 'physics-newton', name: '牛顿运动定律', keywords: ['牛顿', '受力分析', '摩擦力', '合力', '斜面', '连接体'] },
    { id: 'physics-energy', name: '机械能与动量', keywords: ['机械能', '动能定理', '重力势能', '动量', '碰撞', '守恒', '功率'] },
    { id: 'physics-electric', name: '电场与电路', keywords: ['电场', '电势', '电容器', '带电粒子', '欧姆定律', '电阻', '电路', '电流'] },
    { id: 'physics-magnetic', name: '磁场', keywords: ['磁场', '洛伦兹力', '安培力', '磁感应强度', '带电粒子在磁场'] },
    { id: 'physics-induction', name: '电磁感应', keywords: ['电磁感应', '感应电动势', '磁通量', '楞次定律', '导体棒', '切割磁感线'] },
    { id: 'physics-ac', name: '交变电流', keywords: ['交变电流', '交流电', '变压器', '有效值', '正弦交流'] },
    { id: 'physics-optics', name: '光学与近代物理', keywords: ['光学', '折射', '全反射', '干涉', '光电效应', '原子', '核反应', '波粒二象性'] },
    { id: 'physics-experiment', name: '物理实验', keywords: ['实验', '打点计时器', '游标卡尺', '误差', '验证', '测量'] },
  ],
  chemistry: [
    { id: 'chemistry-basic', name: '化学基础与计量', keywords: ['物质的量', '阿伏加德罗', '摩尔', '化学计量', '氧化还原', '离子反应'] },
    { id: 'chemistry-structure', name: '物质结构与元素周期律', keywords: ['元素周期律', '周期表', '电离能', '电负性', '原子半径', '杂化', '晶体', '键角'] },
    { id: 'chemistry-principle', name: '化学反应原理', keywords: ['反应速率', '平衡', '焓变', '热化学', '电离平衡', '水解', '沉淀溶解', 'Ksp', '勒夏特列'] },
    { id: 'chemistry-organic', name: '有机化学基础', keywords: ['有机', '乙醇', '酯化', '加成', '取代', '同分异构', '官能团', '醛', '羧酸'] },
    { id: 'chemistry-electro', name: '电化学', keywords: ['原电池', '电解池', '电化学', '电极', '阳极', '阴极', '电池'] },
    { id: 'chemistry-experiment', name: '化学实验', keywords: ['实验', '配制溶液', '容量瓶', '滴定', '除杂', '检验', '装置'] },
    { id: 'chemistry-process', name: '工艺流程题', keywords: ['工艺流程', '浸出', '沉淀', '焙烧', '滤渣', '产率'] },
  ],
  biology: [
    { id: 'biology-cell', name: '细胞生物学', keywords: ['细胞', '光合作用', '呼吸作用', '酶', 'ATP', '细胞膜', '有丝分裂', '叶绿体', '线粒体'] },
    { id: 'biology-genetics', name: '遗传与进化', keywords: ['遗传', '基因', '孟德尔', '杂交', '自由组合', '伴性遗传', 'DNA', '突变', '进化', 'AaBb'] },
    { id: 'biology-homeostasis', name: '稳态与调节', keywords: ['稳态', '神经调节', '体液调节', '血糖', '胰岛素', '激素', '免疫', '反射弧', '内环境'] },
    { id: 'biology-ecology', name: '生物与环境', keywords: ['生态', '种群', '群落', '能量流动', '物质循环', '食物链', '环境容纳量'] },
    { id: 'biology-biotech', name: '生物技术与工程', keywords: ['基因工程', '发酵', '细胞工程', '克隆', 'PCR', '限制酶', '胚胎工程'] },
    { id: 'biology-experiment', name: '实验探究', keywords: ['实验', '自变量', '因变量', '对照', '探究', '观察', '显微'] },
  ],
};

export const ERROR_TYPES = [
  { id: '计算失误', name: '计算失误', short: '算' },
  { id: '概念不清', name: '概念不清', short: '概' },
  { id: '审题错误', name: '审题错误', short: '审' },
  { id: '方法不会', name: '方法不会', short: '法' },
  { id: '粗心', name: '粗心', short: '粗' },
  { id: '知识盲区', name: '知识盲区', short: '盲' },
];

export const DIFFICULTY = {
  1: { name: '简单', hint: '基础巩固' },
  2: { name: '较易', hint: '常规题' },
  3: { name: '中等', hint: '高考主力' },
  4: { name: '偏难', hint: '拉开差距' },
  5: { name: '压轴', hint: '冲刺拔高' },
};

export const STAR_LABELS = {
  1: '随手记',
  2: '需留意',
  3: '高频错',
  4: '必复盘',
  5: '高考重点',
};

export const MASTERY = {
  new: { name: '待复盘', color: '#B24A33' },
  shaky: { name: '仍模糊', color: '#A97831' },
  mastered: { name: '已掌握', color: '#4F7353' },
};

export const TAXONOMY = KNOWLEDGE;
export const subjectById = (id) => SUBJECT_MAP[id] || SUBJECTS[0];
export const knowledgeFor = (subject) => KNOWLEDGE[subject] || [];
export const knowledgeName = (subject, id) =>
  knowledgeFor(subject).find((k) => k.id === id)?.name || id || '未归类';

export function buildClassifyCorpus() {
  return Object.entries(KNOWLEDGE).flatMap(([subject, items]) =>
    items.map((item) => ({ subject, ...item })),
  );
}

const SUBJECT_HINTS = {
  chinese: ['文言文', '默写', '作文', '诗歌', '小说', '阅读', '成语', '病句', '字音', '实词', '主旨'],
  math: ['函数', '方程', '数列', '椭圆', '导数', '向量', '概率', '几何', 'sin', 'cos', 'tan', 'x²', 'f(x)', '不等式', '集合'],
  english: ['the', 'passage', 'grammar', 'English', 'words', 'infer', 'blank', 'writing', 'which', 'what', 'why', 'from', 'with'],
  physics: ['速度', '加速度', '力', '电场', '磁场', '动能', '动量', '电路', '电阻', '磁场', '小球', '斜面', 'mg', 'v0'],
  chemistry: ['化学', '溶液', '反应', '氧化', '还原', 'mol', '离子', '有机', '元素', 'pH', '沉淀', '电极'],
  biology: ['细胞', '基因', '遗传', '生态', '种群', '激素', '光合作用', '蛋白质', '酶', '免疫', '染色体'],
};

const ERROR_HINTS = [
  { id: '计算失误', words: ['算错', '计算', '代入', '结果算', '符号算', '解错'] },
  { id: '审题错误', words: ['看错', '审题', '漏看', '没注意', '误读', '理解错', '忽略'] },
  { id: '概念不清', words: ['概念', '定义', '性质', '不理解', '区别', '混淆', '判断错'] },
  { id: '方法不会', words: ['不会', '没思路', '方法', '无从下手', '不知道怎么做', '想不到'] },
  { id: '粗心', words: ['粗心', '抄错', '写错', '手误', '漏写', '忘写'] },
  { id: '知识盲区', words: ['没学过', '盲区', '不会背', '记不住', '完全不知道', '没复习'] },
];

/**
 * 完全离线的轻量归类：按学科/知识点关键词权重打分。
 * 不是大模型，但足够在录入时快速给出可编辑建议。
 */
export function classifyQuestion(text = '') {
  const normalized = String(text).toLowerCase();
  if (normalized.trim().length < 4) return null;
  const subjectScores = Object.entries(SUBJECT_HINTS).map(([subject, words]) => {
    let score = 0;
    words.forEach((word) => {
      const w = word.toLowerCase();
      if (!w) return;
      let i = normalized.indexOf(w);
      while (i >= 0) {
        score += w.length >= 2 ? 2 : 0.5;
        i = normalized.indexOf(w, i + w.length);
      }
    });
    return { subject, score };
  });
  subjectScores.sort((a, b) => b.score - a.score);
  let bestSubject = subjectScores[0]?.subject || 'math';
  let knowledge = null;
  let knowledgeScore = 0;
  Object.entries(KNOWLEDGE).forEach(([subject, items]) => {
    items.forEach((item) => {
      let score = 0;
      item.keywords.forEach((word) => {
        if (normalized.includes(word.toLowerCase())) {
          score += Math.max(2, word.length);
          if (subject === bestSubject) score += 2;
        }
      });
      if (score > knowledgeScore) {
        knowledgeScore = score;
        knowledge = { subject, id: item.id, name: item.name };
      }
    });
  });
  const matchedSubject = knowledge?.subject || bestSubject;
  const errorHints = ERROR_HINTS.map((e) => ({
    id: e.id,
    score: e.words.reduce((n, w) => n + (normalized.includes(w) ? 1 : 0), 0),
  })).sort((a, b) => b.score - a.score);
  return {
    subject: matchedSubject,
    knowledge: knowledge && knowledge.subject === matchedSubject ? knowledge.id : null,
    knowledgeName: knowledge && knowledge.subject === matchedSubject ? knowledge.name : null,
    mistakeType: errorHints[0].score > 0 ? errorHints[0].id : '概念不清',
    confidence: subjectScores[0]?.score || knowledgeScore,
  };
}
