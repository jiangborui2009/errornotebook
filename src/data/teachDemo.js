// 拾遗 · 讲题台演示数据（1.14 beta）
// 全部为虚构演示数据：班级、试卷、答错人数都不来自任何真实班级，仅用于让教师试用流程。
// 导入后试卷会被标记 isDemo，界面与导出稿都会显示「虚构演示数据」。

export const DEMO_CLASS_NAME = '演示班级（虚构数据）';

const demoPaper = (id, name, date, totalStudents) => ({
  id,
  name,
  date,
  totalStudents, // null 表示未录入参与总人数：只显示答错人数，不计算错误率
  isDemo: true,
  className: DEMO_CLASS_NAME,
});

const demoItem = (paperId, number, wrongCount, stem, answer = '', tag = '') => ({
  id: `${paperId}_q${number}`,
  paperId,
  number: String(number),
  stem,
  answer,
  tag,
  wrongCount,
  image: '',
  roster: [],
  mustTeach: false,
  removed: false,
  inScript: false,
});

export const DEMO_TEACH = {
  papers: [
    demoPaper('demo_p3', '演示·月考二（虚构）', '2026-12-19', null),
    demoPaper('demo_p2', '演示·周测四（虚构）', '2026-12-12', 42),
    demoPaper('demo_p1', '演示·周测三（虚构）', '2026-12-05', 42),
  ],
  items: [
    demoItem('demo_p1', 3, 9, '已知函数 f(x) = x³ − 3x，求 f(x) 在区间 [−1, 3] 上的最大值与最小值。', '最大值 2，最小值 −2。', '导数与最值'),
    demoItem('demo_p1', 7, 6, '等差数列 {aₙ} 中 a₃ = 5，a₇ = 13，求 a₁₀。', 'a₁₀ = 19。', '数列'),
    demoItem('demo_p1', 12, 14, '在 △ABC 中，a = 3，b = 4，C = 60°，求边 c 的长度。', '', '解三角形'),
    demoItem('demo_p1', 15, 11, '抛物线 y² = 4x 的焦点为 F，过点 F 的直线与抛物线交于 A、B 两点，若 |AB| = 8，求该直线的方程。', 'y = x − 1 或 y = −x + 1。', '解析几何'),
    demoItem('demo_p1', 18, 4, '从 5 名学生中选 3 人参加数学竞赛，共有多少种选法？', 'C(5,3) = 10 种。', ''),

    demoItem('demo_p2', 2, 7, '已知集合 A = {x | x² − 3x + 2 ≤ 0}，B = {x | x > a}。若 A ⊆ B，求实数 a 的取值范围。', 'a < 1。', ''),
    demoItem('demo_p2', 6, 12, '求函数 f(x) = x³ − 3x 的单调递增区间。', '(−∞, −1) 与 (1, +∞)。', '导数与最值'),
    demoItem('demo_p2', 9, 8, '等比数列 {aₙ} 的前 n 项和为 Sₙ，若 S₃ = 7，S₆ = 63，求 aₙ。', 'aₙ = 2ⁿ⁻¹。', '数列'),
    demoItem('demo_p2', 14, 10, '棱长为 2 的正四面体的外接球表面积为多少？', '6π。', ''),
    demoItem('demo_p2', 17, 5, '求圆 x² + y² − 4x + 2y = 0 的圆心坐标与半径。', '圆心 (2, −1)，半径 √5。', '解析几何'),

    demoItem('demo_p3', 4, 5, '求极限 lim(x→0) (sin x) / x 的值。', '1。', ''),
    demoItem('demo_p3', 8, 13, '求函数 f(x) = ln x − x² 的极值点。', 'x = √2 / 2。', '导数与最值'),
    demoItem('demo_p3', 11, 9, '数列 {aₙ} 满足 a₁ = 1，aₙ₊₁ = 2aₙ + 1，求 a₅。', 'a₅ = 31。', '数列'),
    demoItem('demo_p3', 16, 12, '求椭圆 x²/25 + y²/9 = 1 的焦点坐标与离心率。', '焦点 (±4, 0)，离心率 e = 4/5。', '解析几何'),
    demoItem('demo_p3', 19, 6, '甲、乙两人独立解同一道题，甲解出的概率为 0.6，乙解出的概率为 0.5，求至少一人解出的概率。', '0.8。', ''),
  ],
};

export function demoTeachSnapshot() {
  return JSON.parse(JSON.stringify(DEMO_TEACH));
}
