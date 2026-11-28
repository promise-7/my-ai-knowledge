import React, { useMemo, useState } from 'react';
import {
  Braces,
  Brain,
  Bug,
  CheckCircle2,
  Circle,
  Cpu,
  Gauge,
  Lightbulb,
  ListChecks,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Terminal,
} from 'lucide-react';

type ModuleId = 'role' | 'fewshot' | 'cot';

interface PromptBlock {
  label: string;
  text: string;
}

interface Scenario {
  id: string;
  label: string;
  icon: 'algo' | 'bug';
  base: PromptBlock;
  role: PromptBlock;
  fewshot: PromptBlock;
  cot: PromptBlock;
  reasoning: string[];
  weakIssue: string;
  answers: {
    weak: string;
    structured: string;
    reasoning: string;
    full: string;
  };
}

const SCENARIOS: Scenario[] = [
  {
    id: 'algorithm',
    label: '算法题解分析',
    icon: 'algo',
    base: {
      label: '任务描述',
      text: '帮我分析一下这道算法题：给定一个整数数组 nums 和目标值 target，找出数组中和为 target 的两个数，并说明时间复杂度。',
    },
    role: {
      label: '+ 角色与格式约束',
      text: '你是一位资深算法竞赛教练。请严格用 Markdown 输出：\n## 思路\n## 复杂度\n## 代码\n禁止编造不存在的优化，代码必须可运行。',
    },
    fewshot: {
      label: '+ Few-Shot 示例',
      text: '示例：\n输入：nums = [2, 7, 11, 15], target = 9\n输出：[0, 1]\n解析：2 + 7 = 9，返回下标 [0, 1]。',
    },
    cot: {
      label: '+ CoT 思维链引导',
      text: '请一步步思考：1) 先写出暴力解法；2) 分析其 O(n²) 瓶颈；3) 用哈希表把查找降到 O(1)；4) 给出最优代码。把推理过程写在 <thinking> 中。',
    },
    reasoning: [
      '暴力解法：枚举所有数对 (i, j)，检查 nums[i] + nums[j] 是否为 target，复杂度 O(n²)。',
      '瓶颈：内层查找补数 target - nums[i] 需要 O(n) 扫描。',
      '优化：用哈希表把「查找补数」降为 O(1)，一次遍历即可完成。',
      '边界：同一元素不能重复使用，先查表再写入，天然避免重复。',
      '结论：时间 O(n)、空间 O(n)，代码可直接运行并通过样例验证。',
    ],
    weakIssue: '未启用 CoT：模型在内部一次性心算，容易跳步，只给出“可以用哈希表”的笼统结论。',
    answers: {
      weak: '这道题可以用双重循环解决，时间复杂度是 O(n²)。也可以用哈希表优化一下，应该会更快，具体要看情况。',
      structured: `## 思路
用哈希表记录已遍历元素，遍历时查找 target - nums[i]。

## 复杂度
- 时间：O(n)
- 空间：O(n)

## 代码
\`\`\`python
def two_sum(nums, target):
    seen = {}
    for i, n in enumerate(nums):
        if target - n in seen:
            return [seen[target - n], i]
        seen[n] = i
    return []
\`\`\``,
      reasoning: `## 思路
暴力枚举为 O(n²)；用哈希表把补数查找降为 O(1)，一次遍历完成。

## 复杂度
- 时间：O(n)
- 空间：O(n)

## 代码
\`\`\`python
def two_sum(nums, target):
    seen = {}
    for i, n in enumerate(nums):
        if target - n in seen:
            return [seen[target - n], i]
        seen[n] = i
    return []
\`\`\`

## 验证
nums = [2, 7, 11, 15], target = 9 → 返回 [0, 1]，正确。`,
      full: `## 思路
1. 暴力枚举所有数对，复杂度 O(n²)。
2. 用哈希表把「查找补数」降为 O(1)，一次遍历完成。
3. 先查表再写入，保证同一元素不被重复使用。

## 复杂度
- 时间：O(n)
- 空间：O(n)

## 代码
\`\`\`python
def two_sum(nums, target):
    seen = {}
    for i, n in enumerate(nums):
        if target - n in seen:
            return [seen[target - n], i]
        seen[n] = i
    return []
\`\`\`

## 验证
- nums = [2, 7, 11, 15], target = 9 → [0, 1]
- nums = [3, 3], target = 6 → [0, 1]（正确处理重复元素）`,
    },
  },
  {
    id: 'debug',
    label: '代码报错排查',
    icon: 'bug',
    base: {
      label: '任务描述',
      text: "我的 React 代码报错了，帮我看看：TypeError: Cannot read properties of undefined (reading 'map')，出现在列表渲染里。",
    },
    role: {
      label: '+ 角色与格式约束',
      text: '你是一位资深前端工程师。请严格按以下结构输出：\n## 错误原因\n## 定位方法\n## 修复代码\n只给出可验证的结论，禁止编造不存在的 API。',
    },
    fewshot: {
      label: '+ Few-Shot 示例',
      text: "示例：\n报错：Cannot read properties of undefined (reading 'length')\n原因：异步数据尚未返回\n修复：data?.length ?? 0，并在加载完成前渲染骨架屏。",
    },
    cot: {
      label: '+ CoT 思维链引导',
      text: '请一步步思考：1) 报错中的 undefined 是谁；2) 它为什么在首次渲染时为空；3) 用可选链或默认值兜底；4) 给出最小修复并说明副作用。把过程写入 <thinking>。',
    },
    reasoning: [
      "reading 'map' 说明被调用者是 undefined，即 items 并不是数组。",
      '首次渲染时异步请求尚未返回，若 useState 初值为 undefined，就会触发该错误。',
      '最小修复：items?.map(...) ?? null；更稳妥：把初始值设为空数组 []。',
      '检查来源：若 items 来自 props，需要父组件提供默认值，避免向下传递 undefined。',
      '验证：空数据与正常数据两条渲染路径都不再抛错。',
    ],
    weakIssue: '未启用 CoT：模型只给出笼统建议，没有定位 undefined 的来源，容易答非所问。',
    answers: {
      weak: '可能是数据还没加载出来，你在 map 前面加个 if 判断就好了，应该就能解决。',
      structured: `## 错误原因
items 在首次渲染时为 undefined，直接调用 .map 抛错。

## 定位方法
在渲染前打印 items，确认其为 undefined 而非空数组。

## 修复代码
\`\`\`tsx
{items?.map((item) => <li key={item.id}>{item.name}</li>) ?? null}
\`\`\``,
      reasoning: `## 错误原因
异步数据未返回时 items 为 undefined，直接调用 .map 触发 TypeError。

## 定位方法
打印 items 的初始值，确认首次渲染阶段为 undefined。

## 修复代码
\`\`\`tsx
{items?.map((item) => <li key={item.id}>{item.name}</li>) ?? null}
\`\`\`

## 验证
- items 为 undefined → 渲染 null，不报错
- items 为数组 → 正常渲染列表`,
      full: `## 错误原因
异步数据未返回时 items 为 undefined，直接调用 .map 触发 TypeError。

## 定位方法
打印 items 的初始值，确认首次渲染阶段为 undefined。

## 修复代码
\`\`\`tsx
// 1. 从根源兜底：初始值设为空数组
const [items, setItems] = useState<Item[]>([]);

// 2. 渲染层再加一道保险
{items?.map((item) => <li key={item.id}>{item.name}</li>) ?? null}
\`\`\`

## 副作用说明
初始值改为 [] 不会影响加载逻辑，但能保证任何时刻 map 都有合法调用对象。`,
    },
  },
];

const MODULE_META: Record<
  ModuleId,
  { label: string; short: string; color: string; dot: string }
> = {
  role: {
    label: '+ 角色与格式约束',
    short: 'Role / Format',
    color: 'border-amber-300 bg-amber-50 text-amber-900',
    dot: 'bg-amber-500',
  },
  fewshot: {
    label: '+ Few-Shot 示例',
    short: 'Few-Shot',
    color: 'border-blue-300 bg-blue-50 text-blue-900',
    dot: 'bg-blue-500',
  },
  cot: {
    label: '+ CoT 思维链引导',
    short: 'Chain-of-Thought',
    color: 'border-emerald-300 bg-emerald-50 text-emerald-900',
    dot: 'bg-emerald-500',
  },
};

const MODULE_ORDER: ModuleId[] = ['role', 'fewshot', 'cot'];

export const PromptLab: React.FC = () => {
  const [scenarioId, setScenarioId] = useState<string>(SCENARIOS[0].id);
  const [modules, setModules] = useState<Record<ModuleId, boolean>>({
    role: false,
    fewshot: false,
    cot: false,
  });

  const scenario = useMemo(
    () => SCENARIOS.find((item) => item.id === scenarioId) ?? SCENARIOS[0],
    [scenarioId]
  );

  const toggleModule = (id: ModuleId) => {
    setModules((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const activeCount = MODULE_ORDER.filter((id) => modules[id]).length;

  const score = 38 + (modules.role ? 18 : 0) + (modules.fewshot ? 20 : 0) + (modules.cot ? 24 : 0);
  const accuracyLabel = score >= 90 ? '高' : score >= 72 ? '较高' : score >= 55 ? '中' : '低';

  const answer = modules.cot
    ? modules.fewshot && modules.role
      ? scenario.answers.full
      : scenario.answers.reasoning
    : modules.role || modules.fewshot
      ? scenario.answers.structured
      : scenario.answers.weak;

  const segments = useMemo(() => {
    const list: Array<{ id: ModuleId | 'base'; block: PromptBlock }> = [
      { id: 'base', block: scenario.base },
    ];
    MODULE_ORDER.forEach((id) => {
      if (modules[id]) {
        list.push({ id, block: scenario[id] });
      }
    });
    return list;
  }, [modules, scenario]);

  const segmentStyle: Record<ModuleId | 'base', string> = {
    base: 'border-[#C4BDB3] bg-white',
    role: 'border-amber-400 bg-amber-50/70',
    fewshot: 'border-blue-400 bg-blue-50/70',
    cot: 'border-emerald-400 bg-emerald-50/70',
  };

  const segmentLabelColor: Record<ModuleId | 'base', string> = {
    base: 'text-[#78716C]',
    role: 'text-amber-800',
    fewshot: 'text-blue-800',
    cot: 'text-emerald-800',
  };

  return (
    <div className="space-y-4">
      {/* 场景与模块控制面板 */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#78716C]">真实场景：</span>
            {SCENARIOS.map((item) => {
              const active = item.id === scenarioId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScenarioId(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-[#2C2825] text-[#FAF8F5] shadow-2xs'
                      : 'border border-[#D8D0C5] bg-white text-[#57534E] hover:bg-[#F3EFE8]'
                  }`}
                >
                  {item.icon === 'algo' ? <Cpu className="h-3.5 w-3.5" /> : <Bug className="h-3.5 w-3.5" />}
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-xs text-[#57534E]">
              已叠加 {activeCount} / 3 个模块
            </span>
            <button
              type="button"
              onClick={() => setModules({ role: false, fewshot: false, cot: false })}
              className="rounded-lg bg-[#F3EFE8] px-2.5 py-1.5 text-xs font-semibold text-[#3F3A36] transition hover:bg-[#E7E0D5]"
            >
              重置模块
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 border-t border-[#EFEAE1] pt-3 sm:grid-cols-3">
          {MODULE_ORDER.map((id) => {
            const active = modules[id];
            const meta = MODULE_META[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => toggleModule(id)}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition ${
                  active
                    ? `${meta.color} ring-2 ring-current/20`
                    : 'border-[#E2DBD0] bg-white text-[#57534E] hover:bg-[#F8F7F4]'
                }`}
              >
                {active ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-[#C4BDB3]" />
                )}
                <span className="min-w-0">
                  <span className="block text-xs font-bold">{meta.label}</span>
                  <span className="block font-mono text-[10px] opacity-70">{meta.short}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* 左：拼接后的 Prompt */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[#EFEAE1] pb-2.5">
            <span className="flex items-center gap-2 text-sm font-bold text-[#2C2825]">
              <Braces className="h-4 w-4 text-amber-700" />
              拼接后的完整 Prompt
            </span>
            <span className="rounded bg-[#F3EFE8] px-2 py-0.5 font-mono text-xs text-[#57534E]">
              {segments.length} 段 · 实时联动
            </span>
          </div>

          <div className="space-y-2.5">
            {segments.map((segment) => (
              <div
                key={segment.id}
                className={`rounded-xl border-l-4 px-3 py-2.5 transition-all ${segmentStyle[segment.id]}`}
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className={`text-xs font-bold tracking-wide uppercase ${segmentLabelColor[segment.id]}`}>
                    {segment.block.label}
                  </span>
                  <span className="font-mono text-xs text-[#A8A29A]">
                    {segment.block.text.length} chars
                  </span>
                </div>
                <p className="whitespace-pre-wrap font-mono text-[11.5px] leading-relaxed text-[#3F3A36]">
                  {segment.block.text}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-xl bg-[#F8F7F4] p-3 text-sm leading-relaxed text-[#57534E]">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#2C2825]">
              <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
              观察提示
            </div>
            每叠加一个模块，Prompt 就多一层<strong>约束与先验</strong>：角色锁定风格，示例锁定格式，CoT 锁定推理路径。
          </div>
        </div>

        {/* 右：输出质量、思维链与最终回答 */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[#EFEAE1] pb-2.5">
            <span className="flex items-center gap-2 text-sm font-bold text-[#2C2825]">
              <Gauge className="h-4 w-4 text-amber-700" />
              输出质量对比
            </span>
            <span className="rounded bg-[#F3EFE8] px-2 py-0.5 font-mono text-xs text-[#57534E]">
              {scenario.label}
            </span>
          </div>

          <div className="rounded-xl border border-[#EFEAE1] bg-[#F8F7F4] p-3.5">
            <div className="flex items-end justify-between">
              <div>
                <span className="font-mono text-3xl font-bold text-[#2C2825]">{score}</span>
                <span className="ml-1 font-mono text-xs text-[#8C837A]">/ 100</span>
              </div>
              <div className="text-right">
                <div className="text-sm text-[#8C837A]">输出准确度</div>
                <div
                  className={`text-sm font-bold ${
                    score >= 90 ? 'text-emerald-700' : score >= 72 ? 'text-blue-700' : score >= 55 ? 'text-amber-700' : 'text-rose-700'
                  }`}
                >
                  {accuracyLabel} · {score}%
                </div>
              </div>
            </div>

            <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-[#E8E2D9]">
              <div
                style={{ width: `${score}%` }}
                className={`h-full rounded-full transition-all duration-500 ${
                  score >= 90
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
                    : score >= 72
                      ? 'bg-gradient-to-r from-blue-500 to-cyan-500'
                      : score >= 55
                        ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                        : 'bg-gradient-to-r from-rose-400 to-rose-500'
                }`}
              />
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10px]">
              <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[#78716C]">基础 38</span>
              {modules.role && <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-amber-800">Role +18</span>}
              {modules.fewshot && <span className="rounded bg-blue-100 px-1.5 py-0.5 font-mono text-blue-800">Few-Shot +20</span>}
              {modules.cot && <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-emerald-800">CoT +24</span>}
            </div>
          </div>

          {/* 思维链 */}
          <div className="rounded-xl border border-[#EFEAE1] bg-[#FDFBF7] p-3">
            <div className="mb-2 flex items-center gap-1.5 text-sm font-bold text-[#2C2825]">
              <Brain className="h-3.5 w-3.5 text-emerald-700" />
              推理草稿（思维链展开）
            </div>

            {modules.cot ? (
              <ol className="space-y-1.5">
                {scenario.reasoning.map((line, idx) => (
                  <li key={idx} className="flex gap-2 text-[15px] leading-relaxed text-[#4A443F]">
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-100 font-mono text-[9px] font-bold text-emerald-700">
                      {idx + 1}
                    </span>
                    <span>{line}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="rounded-lg bg-[#F3EFE8] px-2.5 py-2 text-sm leading-relaxed text-[#8C837A]">
                {scenario.weakIssue}
              </p>
            )}
          </div>

          {/* 最终回答 */}
          <div className="flex flex-col rounded-xl border border-[#EFEAE1] bg-[#F8F7F4] p-3">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-sm font-bold text-[#2C2825]">
                <MessageSquare className="h-3.5 w-3.5 text-amber-700" />
                最终回答
              </span>
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                  score >= 90
                    ? 'bg-emerald-100 text-emerald-800'
                    : score >= 55
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-rose-100 text-rose-700'
                }`}
              >
                {score >= 90 ? '精准 · 可解析' : score >= 55 ? '基本可用' : '含糊 · 易出错'}
              </span>
            </div>
            <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-white p-3 font-mono text-sm leading-relaxed text-[#3F3A36]">
              {answer}
            </pre>
          </div>

          <div className="rounded-xl bg-[#F8F7F4] p-3 text-sm leading-relaxed text-[#57534E]">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#2C2825]">
              <Terminal className="h-3.5 w-3.5 text-amber-600" />
              评分说明
            </div>
            评分仅用于教学示意：<strong>CoT</strong> 对准确度提升最大，<strong>Few-Shot</strong> 主要稳定格式，
            <strong>Role</strong> 负责风格与边界。三者叠加时输出最稳定。
          </div>
        </div>
      </div>
    </div>
  );
};

export const PromptEngineeringNote: React.FC = () => {
  return (
    <article className="space-y-10">
      {/* 笔记头部信息 */}
      <header className="border-b border-[#E8E2D9] pb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-[#EFEAE1] px-3 py-1 font-medium text-[#57534E]">
            AI.04 · 交互与推理优化
          </span>
          <span className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1 font-medium text-amber-800">
            AI原理
          </span>
          <span className="text-[#8C837A]">交互式笔记 · 约 9 分钟阅读</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          Prompt 工程：如何用结构化指令释放大模型推理力
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#645D57]">
          大模型的输出本质是<strong>条件概率预测</strong>。模糊的提问只会激活平庸的统计平均，
          而<strong>角色、示例、思维链与结构化格式</strong>等约束，能把它锁定到高质量的推理路径上。
        </p>
      </header>

      {/* 上半部分：核心概念精讲 */}
      <section className="space-y-6">
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
          <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
            <Lightbulb className="h-4 w-4" />
            00 · 为什么提示词决定输出上限
          </div>
          <p className="text-[15px] leading-relaxed text-[#4A443F]">
            大模型的本质是<strong>条件概率预测 P(y | prompt)</strong>。模糊的提问会激活训练语料中的
            <strong>平庸统计平均回答</strong>，而精准的约束条件（角色、上下文、示例、推理步骤）相当于给概率分布加上强先验，
            能<strong>锁定高水平推理路径</strong>，让模型少走弯路、少说废话。
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <ShieldCheck className="h-4 w-4" />
              01 · System Prompt（系统级人设与边界约束）
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              在对话最上层设定<strong>角色身份</strong>、<strong>输出格式</strong>（如强制 JSON / Markdown）与
              <strong>负向约束</strong>（禁止编造、禁止超纲）。它像给模型戴上“职业面具”，
              决定回答的语气、结构与安全边界。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <ListChecks className="h-4 w-4" />
              02 · Few-Shot（少样本示例引导）
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              直接给模型 <strong>1~3 个“输入 → 期望输出”的样例</strong>，让它在上下文中模仿格式与推理方式，
              比写几百字抽象规则更管用。这本质上就是<strong>In-Context Learning（上下文内学习）</strong>。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Brain className="h-4 w-4" />
              03 · CoT（Chain-of-Thought 思维链）
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              通过<strong>“让我们一步步思考”</strong>或输出 <strong>&lt;thinking&gt;</strong> 标签，
              强迫模型把<strong>中间计算草稿</strong>写出来，避免心算跳步出错。
              它把“直接给答案”变成<strong>先推理、后结论</strong>，显著提升复杂任务的正确率。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Braces className="h-4 w-4" />
              04 · Structured Output（结构化输出）
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              通过明确的字段说明与示例，让自然语言回答变成<strong>代码可直接解析的 JSON</strong>。
              配合 <strong>Schema 校验</strong> 与重试机制，可以把模型输出稳定接入下游程序，
              是实现自动化的关键一步。
            </p>
          </div>
        </div>

        {/* SVG 对比插画 */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#2C2825]">模糊提示 vs 结构化提示</h2>
            <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-xs text-[#645D57]">
              概率发散 → 幻觉 &nbsp;|&nbsp; 注意力聚焦 → 精准推理
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl bg-[#FAF8F5] p-3">
            <svg
              viewBox="0 0 900 320"
              className="mx-auto w-full max-w-[900px] min-w-[720px]"
              role="img"
              aria-label="模糊提示与结构化提示的输出对比图"
            >
              <defs>
                <marker
                  id="prompt-arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#78716C" />
                </marker>
              </defs>

              {/* 左侧：模糊短提示 */}
              <rect x="14" y="14" width="424" height="292" rx="16" fill="#FDFBF7" stroke="#E8E2D9" strokeWidth="2" />
              <circle cx="34" cy="40" r="4" fill="#DC2626" />
              <text x="46" y="44" fill="#B91C1C" fontSize="14" fontWeight="700">
                模糊短提示
              </text>

              <rect x="34" y="58" width="384" height="52" rx="10" fill="#FFFFFF" stroke="#E2DBD0" strokeWidth="1.5" />
              <text x="48" y="78" fill="#A8A29A" fontSize="11.5">
                输入
              </text>
              <text x="48" y="97" fill="#3F3A36" fontSize="12.5">
                “写点关于排序的”
              </text>

              <line x1="226" y1="110" x2="226" y2="130" stroke="#78716C" strokeWidth="2" markerEnd="url(#prompt-arrow)" />

              <rect x="34" y="134" width="384" height="70" rx="10" fill="#FEF2F2" stroke="#FCA5A5" strokeWidth="1.5" />
              <text x="48" y="156" fill="#B91C1C" fontSize="12.5" fontWeight="700">
                LLM：概率分布发散
              </text>
              <text x="48" y="174" fill="#9F1239" fontSize="11.5">
                注意力分散 · 缺少约束
              </text>
              <rect x="292" y="168" width="10" height="22" rx="2" fill="#FCA5A5" />
              <rect x="312" y="158" width="10" height="32" rx="2" fill="#F87171" />
              <rect x="332" y="172" width="10" height="18" rx="2" fill="#FCA5A5" />
              <rect x="352" y="150" width="10" height="40" rx="2" fill="#F87171" />
              <rect x="372" y="164" width="10" height="26" rx="2" fill="#FCA5A5" />
              <rect x="392" y="174" width="10" height="16" rx="2" fill="#FCA5A5" />

              <line x1="226" y1="204" x2="226" y2="224" stroke="#78716C" strokeWidth="2" markerEnd="url(#prompt-arrow)" />

              <rect x="34" y="226" width="384" height="64" rx="10" fill="#FFFFFF" stroke="#E2DBD0" strokeWidth="1.5" />
              <text x="48" y="247" fill="#A8A29A" fontSize="11.5">
                输出
              </text>
              <text x="48" y="267" fill="#3F3A36" fontSize="12">
                “排序有很多种，各有优劣……”
              </text>
              <rect x="302" y="234" width="100" height="20" rx="10" fill="#FEE2E2" stroke="#FCA5A5" strokeWidth="1" />
              <text x="352" y="248" textAnchor="middle" fill="#B91C1C" fontSize="11.5" fontWeight="700">
                幻觉 / 废话
              </text>

              {/* 右侧：结构化提示 */}
              <rect x="462" y="14" width="424" height="292" rx="16" fill="#FDFBF7" stroke="#E8E2D9" strokeWidth="2" />
              <circle cx="482" cy="40" r="4" fill="#059669" />
              <text x="494" y="44" fill="#047857" fontSize="14" fontWeight="700">
                结构化提示
              </text>

              <rect x="482" y="58" width="384" height="52" rx="10" fill="#FFFFFF" stroke="#6EE7B7" strokeWidth="1.5" />
              <rect x="494" y="69" width="84" height="30" rx="8" fill="#ECFDF5" stroke="#6EE7B7" strokeWidth="1" />
              <text x="536" y="88" textAnchor="middle" fill="#047857" fontSize="11.5" fontWeight="700">
                Role
              </text>
              <rect x="586" y="69" width="84" height="30" rx="8" fill="#ECFDF5" stroke="#6EE7B7" strokeWidth="1" />
              <text x="628" y="88" textAnchor="middle" fill="#047857" fontSize="11.5" fontWeight="700">
                Context
              </text>
              <rect x="678" y="69" width="84" height="30" rx="8" fill="#ECFDF5" stroke="#6EE7B7" strokeWidth="1" />
              <text x="720" y="88" textAnchor="middle" fill="#047857" fontSize="11.5" fontWeight="700">
                Few-Shot
              </text>
              <rect x="770" y="69" width="84" height="30" rx="8" fill="#ECFDF5" stroke="#6EE7B7" strokeWidth="1" />
              <text x="812" y="88" textAnchor="middle" fill="#047857" fontSize="11.5" fontWeight="700">
                CoT
              </text>

              <line x1="674" y1="110" x2="674" y2="130" stroke="#78716C" strokeWidth="2" markerEnd="url(#prompt-arrow)" />

              <rect x="482" y="134" width="384" height="70" rx="10" fill="#ECFDF5" stroke="#6EE7B7" strokeWidth="1.5" />
              <text x="496" y="156" fill="#047857" fontSize="12.5" fontWeight="700">
                LLM：注意力聚焦
              </text>
              <text x="496" y="174" fill="#065F46" fontSize="11.5">
                锁定推理路径 · 约束明确
              </text>
              <line x1="700" y1="146" x2="792" y2="190" stroke="#34D399" strokeWidth="1.5" />
              <line x1="730" y1="146" x2="792" y2="190" stroke="#34D399" strokeWidth="1.5" />
              <line x1="760" y1="146" x2="792" y2="190" stroke="#34D399" strokeWidth="1.5" />
              <line x1="790" y1="146" x2="792" y2="190" stroke="#34D399" strokeWidth="1.5" />
              <circle cx="792" cy="192" r="4" fill="#059669" />

              <line x1="674" y1="204" x2="674" y2="224" stroke="#78716C" strokeWidth="2" markerEnd="url(#prompt-arrow)" />

              <rect x="482" y="226" width="384" height="64" rx="10" fill="#FFFFFF" stroke="#6EE7B7" strokeWidth="1.5" />
              <text x="496" y="247" fill="#A8A29A" fontSize="11.5">
                输出
              </text>
              <text x="496" y="267" fill="#3F3A36" fontSize="12" fontFamily="Consolas, monospace">
                ## 思路 → 哈希表 O(n) → 可运行代码
              </text>
              <rect x="750" y="234" width="100" height="20" rx="10" fill="#D1FAE5" stroke="#6EE7B7" strokeWidth="1" />
              <text x="800" y="248" textAnchor="middle" fill="#047857" fontSize="11.5" fontWeight="700">
                精准 / 可解析
              </text>
            </svg>
          </div>
        </div>
      </section>

      {/* 下半部分：Prompt 结构化改造与 CoT 推理实验室 */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Sparkles className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
            Prompt 结构化改造与 CoT 推理实验室
          </h2>
        </div>
        <PromptLab />
      </section>
    </article>
  );
};
