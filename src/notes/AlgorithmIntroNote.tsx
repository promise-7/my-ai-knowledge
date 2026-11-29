import React, { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';

const TRAITS = [
  {
    id: 'finite',
    title: '有穷性',
    meaning: '算法必须在有限步骤后结束，不能永远算下去。',
    bad: '反面踩坑：while True: pass 没有退出条件，程序永远不停，拿不到结果。',
  },
  {
    id: 'definite',
    title: '确定性',
    meaning: '每一步做什么都必须写得清清楚楚，不能靠猜。',
    bad: '反面踩坑：菜谱写“加少许盐”，不同人理解不同；程序里必须写成 add(2.5, "g")。',
  },
  {
    id: 'feasible',
    title: '可行性',
    meaning: '每一步都能用已有的基本操作在有限时间内完成。',
    bad: '反面踩坑：要求“瞬间算出所有可能的密码组合”，现有算力根本做不到。',
  },
  {
    id: 'input',
    title: '输入',
    meaning: '算法可以有零个或多个输入，它们是计算的起点。',
    bad: '反面踩坑：不接收任何输入却要“找出最大值”，巧妇难为无米之炊。',
  },
  {
    id: 'output',
    title: '输出',
    meaning: '算法至少产生一个结果，否则做了等于没做。',
    bad: '反面踩坑：循环跑完却不返回任何值，调用方拿不到答案。',
  },
];

const SIMPLIFY_STEPS = [
  {
    title: '原始计数 T(n) = 3n² + 5n + 10',
    desc: '先老老实实数基本操作：3n² 次主要操作、5n 次辅助操作、10 次固定开销。',
  },
  {
    title: '第一步：去掉常数 10',
    desc: 'n 变大之后，固定的 10 次几乎可以忽略，趋势由含 n 的项决定。',
  },
  {
    title: '第二步：去掉低次项 5n',
    desc: 'n = 1024 时 3n² 是三百多万次，5n 才五千次，低次项被彻底甩开。',
  },
  {
    title: '第三步：去掉系数 3，得到 O(n²)',
    desc: '大 O 只描述增长趋势，不关心具体几倍；3n² 与 n² 同阶。',
  },
];

const COMPLEXITIES = [
  {
    key: 'one' as const,
    label: 'O(1) 常数阶',
    code: 'value = arr[0]',
    note: '按下标直接取值，不管数组多长都只做 1 次。',
    color: '#7FA38D',
  },
  {
    key: 'log' as const,
    label: 'O(log n) 对数阶',
    code: 'while i < n:\n    i *= 2',
    note: '每轮砍一半，n = 1024 时只要 10 次。',
    color: '#6B8E78',
  },
  {
    key: 'linear' as const,
    label: 'O(n) 线性阶',
    code: 'for x in arr:\n    visit(x)',
    note: '单层循环从头走到尾，次数与 n 同步增长。',
    color: '#C4925A',
  },
  {
    key: 'square' as const,
    label: 'O(n²) 平方阶',
    code: 'for i in arr:\n    for j in arr:\n        compare(i, j)',
    note: '双层嵌套，n = 1024 时达到百万次级别。',
    color: '#C05B4D',
  },
];

const SPACE_CASES = [
  {
    label: 'O(1) 原地交换',
    desc: '只借一个临时变量 temp，无论数组多长都只多占一格。',
    bars: 1,
  },
  {
    label: 'O(n) 辅助数组',
    desc: '新建等长数组存放结果，n 多大就多借 n 格。',
    bars: 6,
  },
  {
    label: 'O(n) 递归调用栈',
    desc: '递归深度随问题规模增长，每层栈帧都占内存。',
    bars: 6,
  },
];

const TRADEOFFS = [
  {
    id: 'space' as const,
    title: '时间换空间：原地双指针翻转数组',
    desc: '不新建数组，只用左右两个指针交换元素，省内存；代价是要多走几步交换操作。',
    code: 'left, right = 0, n - 1\nwhile left < right:\n    arr[left], arr[right] = arr[right], arr[left]\n    left += 1\n    right -= 1',
    tag: 'S(n) = O(1) · T(n) = O(n)',
  },
  {
    id: 'time' as const,
    title: '空间换时间：哈希表 / 桶记账',
    desc: '额外开一张表记录出现过的元素，用内存换查询速度，之后查一次只要有 O(1)。',
    code: 'seen = {}\nfor x in arr:\n    seen[x] = seen.get(x, 0) + 1\nif target in seen:\n    return seen[target]',
    tag: 'S(n) = O(n) · 查询 T(n) = O(1)',
  },
];

const ARRAY_VALUES = [12, 23, 34, 45, 56, 67, 78, 89];

type SearchCaseId = 'first' | 'last' | 'miss' | 'random';

type SearchCase = {
  id: SearchCaseId;
  label: string;
  target: number;
  targetIndex: number; // -1 means not found
  comparisons: number;
  complexity: string;
  story: string;
  derivation: string[];
};

const SEARCH_CASES: SearchCase[] = [
  {
    id: 'first',
    label: '第一个命中',
    target: 12,
    targetIndex: 0,
    comparisons: 1,
    complexity: 'O(1)',
    story: '欧皇附体，拉开第 1 个抽屉就找到目标。',
    derivation: [
      '目标 12 正好在第 1 个位置，只比较 1 次就命中。',
      '后面 7 个元素直接跳过，不需要再看。',
      '无论数组有多长，最好情况都是 1 次，记为 O(1)。',
    ],
  },
  {
    id: 'last',
    label: '最后一个命中',
    target: 89,
    targetIndex: 7,
    comparisons: 8,
    complexity: 'O(n)',
    story: '非酋到底，目标藏在最末尾，只能一路翻到最后。',
    derivation: [
      '目标 89 在第 8 个位置，前面 7 个都要比较后才能走到它。',
      '共比较 8 次，即 n=8 时比较 n 次。',
      '规模扩大后最坏命中步数随 n 线性增长，记为 O(n)。',
    ],
  },
  {
    id: 'miss',
    label: '未命中',
    target: 99,
    targetIndex: -1,
    comparisons: 8,
    complexity: 'O(n)',
    story: '目标根本不在数组里，翻遍所有抽屉也只能死心。',
    derivation: [
      '目标 99 不在 [12,23,34,45,56,67,78,89] 中。',
      '必须把 8 个元素全部比较完，才能确认不存在并返回 -1。',
      '共比较 8 次，即 n 次，这也是最坏情况，记为 O(n)。',
    ],
  },
  {
    id: 'random',
    label: '随机分布',
    target: 56,
    targetIndex: 4,
    comparisons: 5,
    complexity: 'O(n)',
    story: '目标可能出现在任何位置，只能按概率算“平均要翻几次”。',
    derivation: [
      '假设目标等概率出现在 8 个位置，各占 1/8；出现在第 i 个位置需要比较 i 次。',
      '平均步数 = (1+2+3+4+5+6+7+8) / 8 = (n(n+1)/2) / n = (n+1)/2。',
      '当 n=8 时，平均需要 4.5 次；代入 (8+1)/2=4.5，结果一致。',
      '大 O 记法去掉系数 1/2 和常数，只保留增长趋势，仍记为 O(n)。',
    ],
  },
];

export const AlgorithmIntroNote: React.FC = () => {
  const [traitId, setTraitId] = useState(TRAITS[0].id);
  const [simplifyStep, setSimplifyStep] = useState(0);
  const [n, setN] = useState(100);
  const [tradeoffId, setTradeoffId] = useState<'space' | 'time'>('space');
  const [searchId, setSearchId] = useState<SearchCaseId>('first');
  const [targetIndex, setTargetIndex] = useState<number>(0);

  const activeTrait = TRAITS.find((item) => item.id === traitId) ?? TRAITS[0];
  const activeTradeoff = TRADEOFFS.find((item) => item.id === tradeoffId) ?? TRADEOFFS[0];
  const activeSearch = SEARCH_CASES.find((item) => item.id === searchId) ?? SEARCH_CASES[0];

  const currentTarget = targetIndex >= 0 ? ARRAY_VALUES[targetIndex] : 99;
  const comparisons = targetIndex >= 0 ? targetIndex + 1 : ARRAY_VALUES.length;
  const found = targetIndex >= 0;
  const complexity = found && targetIndex === 0 ? 'O(1)' : 'O(n)';
  const caseTitle =
    searchId === 'first'
      ? '第一个命中（最好情况 O(1)）'
      : searchId === 'last'
        ? '最后一个命中（最坏情况 O(n)）'
        : searchId === 'miss'
          ? '未命中（最坏情况 O(n)）'
          : '随机分布（平均情况 O(n)）';

  const applyCase = (id: SearchCaseId) => {
    const c = SEARCH_CASES.find((x) => x.id === id) ?? SEARCH_CASES[0];
    setSearchId(id);
    setTargetIndex(c.targetIndex);
  };

  const pickCell = (index: number) => {
    setTargetIndex(index);
    if (index === 0) setSearchId('first');
    else if (index === ARRAY_VALUES.length - 1) setSearchId('last');
    else setSearchId('random');
  };

  const counts = useMemo(
    () => ({
      one: 1,
      log: Math.floor(Math.log2(Math.max(2, n))),
      linear: n,
      square: n * n,
    }),
    [n]
  );

  const halving = useMemo(() => {
    const steps: number[] = [];
    let value = n;
    while (value >= 1) {
      steps.push(Math.floor(value));
      value /= 2;
    }
    return steps;
  }, [n]);

  const chart = useMemo(() => {
    const points = Array.from({ length: 25 }, (_, index) => {
      const x = 8 + ((n - 8) * index) / 24;
      return {
        one: 1,
        log: Math.floor(Math.log2(Math.max(2, x))),
        linear: x,
        square: x * x,
      };
    });
    const maxValue = Math.max(1, n * n);
    const y = (value: number) =>
      220 - (Math.log10(value + 1) / Math.log10(maxValue + 1)) * 190;
    const x = (index: number) => 48 + (620 * index) / (points.length - 1);
    const path = (key: 'one' | 'log' | 'linear' | 'square') =>
      points
        .map((point, index) => `${index === 0 ? 'M' : 'L'} ${x(index).toFixed(1)} ${y(point[key]).toFixed(1)}`)
        .join(' ');
    return { path, maxValue };
  }, [n]);

  return (
    <article className="mx-auto w-[94vw] max-w-[1440px] space-y-10">
      <header>
        <p className="text-sm text-amber-800">CH.00 · 入门与复杂度基础</p>
        <h1 className="mt-2 font-serif-book text-3xl font-bold sm:text-4xl">
          算法导论：什么是好算法？（时间与空间复杂度交互实验室）
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[#4A443F]">
          这套课程的总序言。先用番茄炒蛋食谱理解“算法是什么”，再丢掉秒表学会数操作次数，亲手拖动 n 看四种循环如何拉开差距，最后把时间、空间与最坏情况一起算清楚。
        </p>
      </header>

      <section className="space-y-5">
        <div>
          <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">Module 01</div>
          <h2 className="mt-1 font-serif-book text-2xl font-bold text-[#2C2825]">
            模块一：什么是算法？（食谱类比与五大特征）
          </h2>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E6DFD3] bg-white p-6 shadow-sm">
            <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">生活类比</div>
            <h3 className="mt-1 font-serif-book text-xl font-bold text-[#2C2825]">番茄炒蛋食谱 vs 计算机程序</h3>
            <p className="mt-3 text-[15px] leading-relaxed text-[#4A443F]">
              一份番茄炒蛋食谱会写清“准备什么食材、按什么顺序下锅、炒到什么状态出锅”。算法就是计算机版的食谱：把输入变成输出的一套明确、有限、可执行的步骤。
            </p>
            <div className="mt-4 rounded-r-xl border-l-4 border-[#6B8E78] bg-[#FAF8F5] p-4 text-[15px] leading-relaxed text-[#4A443F]">
              程序 = 数据结构 + 算法。数据结构决定食材怎么摆放、取用（组织与存储），算法决定先切后炒还是先炒后切（步骤与策略）。同样的食材，摆法和顺序不同，做出来的效率与味道也不同。
            </div>
          </div>
          <div className="rounded-2xl border border-[#E6DFD3] bg-white p-6 shadow-sm">
            <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">五大核心特征</div>
            <p className="mt-2 text-[15px] leading-relaxed text-[#57534E]">点选任一特征，对照它的“反面踩坑案例”更好记。</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {TRAITS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTraitId(item.id)}
                  className={`rounded-full px-3.5 py-1.5 text-[15px] font-semibold transition ${
                    traitId === item.id
                      ? 'bg-[#6B8E78] text-white'
                      : 'border border-[#E6DFD3] bg-[#FDFBF7] text-[#645D57] hover:bg-white'
                  }`}
                >
                  {item.title}
                </button>
              ))}
            </div>
            <div className="mt-4 rounded-xl border border-[#E8E1D6] bg-[#FDFBF7] p-4">
              <p className="text-[15px] font-bold leading-relaxed text-[#3F3A36]">{activeTrait.title}</p>
              <p className="mt-1.5 text-[15px] leading-relaxed text-[#4A443F]">{activeTrait.meaning}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-[#A1543F]">{activeTrait.bad}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-5 border-t border-[#E8E2D9] pt-8">
        <div>
          <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">Module 02</div>
          <h2 className="mt-1 font-serif-book text-2xl font-bold text-[#2C2825]">
            模块二：为什么不用秒表测快慢？
          </h2>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E6DFD3] bg-white p-6 shadow-sm">
            <h3 className="font-serif-book text-lg font-bold text-[#2C2825]">事后统计法：跑一遍看秒表</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-[#4A443F]">
              把代码跑一次、按下秒表，看似直观，却受电脑配置、编程语言、编译器优化、当前负载影响。同一段代码在不同机器上的秒数可以差好几倍，测出来的只是这一次的表现。
            </p>
          </div>
          <div className="rounded-2xl border border-[#E6DFD3] bg-white p-6 shadow-sm">
            <h3 className="font-serif-book text-lg font-bold text-[#2C2825]">事前分析法：数基本操作 T(n)</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-[#4A443F]">
              只看数据规模 n 增长时，基本操作执行次数怎么变。忽略机器差异，抓住增长趋势，这正是大 O 渐进表示法要做的事。
            </p>
          </div>
        </div>
        <div className="rounded-2xl border border-[#E6DFD3] bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">大 O 化简实验室 · 3n² + 5n + 10 → O(n²)</div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSimplifyStep((value) => Math.max(0, value - 1))}
                className="rounded-lg border border-[#DFD8CE] bg-white px-3 py-1.5 text-[15px] font-medium text-[#57534E] transition hover:bg-[#F3EFE8]"
              >
                上一步
              </button>
              <button
                type="button"
                onClick={() => setSimplifyStep((value) => Math.min(SIMPLIFY_STEPS.length - 1, value + 1))}
                className="rounded-lg bg-[#6B8E78] px-3 py-1.5 text-[15px] font-medium text-white transition hover:bg-[#5B7D68]"
              >
                下一步
              </button>
              <button
                type="button"
                onClick={() => setSimplifyStep(0)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#DFD8CE] bg-white px-3 py-1.5 text-[15px] font-medium text-[#57534E] transition hover:bg-[#F3EFE8]"
              >
                <RotateCcw className="h-4 w-4" />
                重置
              </button>
            </div>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {SIMPLIFY_STEPS.map((item, index) => (
              <div
                key={item.title}
                className={`rounded-xl border p-4 transition ${
                  index === simplifyStep
                    ? 'border-[#7FA38D] bg-[#EFF5F1]'
                    : index < simplifyStep
                      ? 'border-[#E6DFD3] bg-[#FDFBF7]'
                      : 'border-[#EDE7DD] bg-white'
                }`}
              >
                <p className="text-[15px] font-bold text-[#3F3A36]">{item.title}</p>
                {index === simplifyStep && (
                  <p className="mt-2 text-[15px] leading-relaxed text-[#4A443F]">{item.desc}</p>
                )}
              </div>
            ))}
          </div>
          <p className="mt-4 text-[15px] leading-relaxed text-[#57534E]">
            大白话口诀：常数全丢、低次项全丢、最高次的系数也丢，剩下的就是增长趋势。
          </p>
        </div>
      </section>

      <section className="space-y-5 border-t border-[#E8E2D9] pt-8">
        <div>
          <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">Module 03</div>
          <h2 className="mt-1 font-serif-book text-2xl font-bold text-[#2C2825]">
            模块三：时间复杂度交互实验室
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-[#645D57]">
            拖动 n 看四种循环的基本操作次数如何爆炸拉开；点击快捷按钮回到常用规模。
          </p>
        </div>

        <div className="rounded-2xl border border-[#E6DFD3] bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-[15px] font-bold text-[#3F3A36]">数据规模 n = {n}</div>
            <div className="flex flex-wrap items-center gap-2">
              {[10, 100, 1000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setN(preset)}
                  className={`rounded-full px-3 py-1.5 text-[15px] font-medium transition ${
                    n === preset
                      ? 'bg-[#6B8E78] text-white'
                      : 'border border-[#E6DFD3] bg-[#FDFBF7] text-[#645D57] hover:bg-white'
                  }`}
                >
                  n = {preset}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setN(100)}
                className="inline-flex items-center gap-1 rounded-full border border-[#DFD8CE] bg-white px-3 py-1.5 text-[15px] text-[#57534E] transition hover:bg-[#F3EFE8]"
              >
                <RotateCcw className="h-4 w-4" />
                重置
              </button>
            </div>
          </div>
          <input
            type="range"
            min={8}
            max={1024}
            step={1}
            value={n}
            onChange={(event) => setN(Number(event.target.value))}
            aria-label="数据规模 n"
            className="mt-4 w-full accent-[#6B8E78]"
          />
          <div className="mt-1 flex justify-between text-[15px] text-[#8C837A]">
            <span>8</span>
            <span>1024</span>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          {COMPLEXITIES.map((item) => {
            const value = counts[item.key];
            const danger = item.key === 'square' && value >= 1000000;
            return (
              <div
                key={item.key}
                className={`rounded-2xl border bg-white p-6 shadow-sm ${danger ? 'border-[#D89B8F]' : 'border-[#E6DFD3]'}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-serif-book text-lg font-bold text-[#2C2825]">{item.label}</h3>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[15px] font-bold ${danger ? 'bg-[#FBEDE9] text-[#A1543F]' : 'bg-[#F3EFE8] text-[#57534E]'}`}
                  >
                    {value.toLocaleString('en-US')} 次
                  </span>
                </div>
                <pre className="mt-3 overflow-x-auto rounded-lg bg-[#FAF8F5] p-3 font-mono text-[15px] leading-relaxed text-[#4A443F]">
                  {item.code}
                </pre>
                <p className="mt-2 text-[15px] leading-relaxed text-[#57534E]">{item.note}</p>
                {danger && (
                  <p className="mt-2 rounded-lg bg-[#FBEDE9] px-3 py-2 text-[15px] font-bold leading-relaxed text-[#A1543F]">
                    红色预警：百万次操作！n 再大一点，平方阶就会把机器拖垮。
                  </p>
                )}
                {item.key === 'log' && (
                  <div className="mt-3">
                    <div className="text-[15px] font-bold text-[#5F6F65]">砍半过程可视化（共 {halving.length} 次）</div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {halving.map((val, index) => (
                        <span
                          key={`${val}-${index}`}
                          className="rounded-lg border border-[#B8D0C1] bg-[#EFF5F1] px-2.5 py-1 text-[15px] font-medium text-[#3F5F4A]"
                        >
                          {val}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="rounded-2xl border border-[#E6DFD3] bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">动态生长曲线（纵轴按对数刻度压缩）</div>
            <div className="flex flex-wrap gap-3">
              {COMPLEXITIES.map((item) => (
                <span key={item.key} className="inline-flex items-center gap-1.5 text-[15px] text-[#57534E]">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} aria-hidden="true" />
                  {item.label}
                </span>
              ))}
            </div>
          </div>
          <div className="mt-4 overflow-x-auto">
            <svg viewBox="0 0 720 260" className="min-w-[680px] w-full" role="img" aria-label="四种时间复杂度的增长曲线对比">
              {[0, 1, 2, 3, 4].map((line) => (
                <line
                  key={line}
                  x1={48}
                  x2={668}
                  y1={30 + line * 47.5}
                  y2={30 + line * 47.5}
                  stroke="#EAE3D7"
                  strokeWidth={1}
                />
              ))}
              <line x1={48} y1={220} x2={668} y2={220} stroke="#B8AFA4" strokeWidth={1.5} />
              <line x1={48} y1={30} x2={48} y2={220} stroke="#B8AFA4" strokeWidth={1.5} />
              {COMPLEXITIES.map((item) => (
                <path
                  key={item.key}
                  d={chart.path(item.key)}
                  fill="none"
                  stroke={item.color}
                  strokeWidth={2.6}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ))}
              <text x={48} y={250} fontSize="15" fill="#8C837A">
                n = 8
              </text>
              <text x={620} y={250} fontSize="15" fill="#8C837A">
                n = {n}
              </text>
              <text x={4} y={28} fontSize="15" fill="#8C837A">
                次数 ↑
              </text>
            </svg>
          </div>
          <p className="mt-3 rounded-xl bg-[#FAF8F5] p-4 text-[15px] leading-relaxed text-[#4A443F]">
            常见增长率口诀：O(1) &lt; O(log n) &lt; O(n) &lt; O(n log n) &lt; O(n²) &lt; O(2^n)。越往右增长越猛，n 一大就先从右边排除。
          </p>
        </div>
      </section>

      <section className="space-y-5 border-t border-[#E8E2D9] pt-8">
        <div>
          <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">Module 04</div>
          <h2 className="mt-1 font-serif-book text-2xl font-bold text-[#2C2825]">
            模块四：空间复杂度与“以时间换空间 / 以空间换时间”
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-[#645D57]">
            空间复杂度 S(n) 算的是算法运行过程中额外借用了多少临时内存，而不是输入数据本身占的空间。
          </p>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          {SPACE_CASES.map((item) => (
            <div key={item.label} className="rounded-2xl border border-[#E6DFD3] bg-white p-6 shadow-sm">
              <h3 className="font-serif-book text-lg font-bold text-[#2C2825]">{item.label}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-[#4A443F]">{item.desc}</p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {Array.from({ length: item.bars }, (_, index) => (
                  <span
                    key={index}
                    className="h-6 w-6 rounded border border-[#C9D6E6] bg-[#F2F6FA]"
                    aria-hidden="true"
                  />
                ))}
              </div>
              <p className="mt-3 text-[15px] text-[#8C837A]">格子数表示额外占用的内存量级</p>
            </div>
          ))}
        </div>
        <div className="rounded-2xl border border-[#E6DFD3] bg-white p-6 shadow-sm">
          <div className="flex flex-wrap gap-2">
            {TRADEOFFS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTradeoffId(item.id)}
                className={`rounded-full px-4 py-1.5 text-[15px] font-semibold transition ${
                  tradeoffId === item.id
                    ? 'bg-[#6B8E78] text-white'
                    : 'border border-[#E6DFD3] bg-[#FDFBF7] text-[#645D57] hover:bg-white'
                }`}
              >
                {item.id === 'space' ? '时间换空间' : '空间换时间'}
              </button>
            ))}
          </div>
          <h3 className="mt-4 font-serif-book text-lg font-bold text-[#2C2825]">{activeTradeoff.title}</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-[#4A443F]">{activeTradeoff.desc}</p>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-[#FAF8F5] p-3 font-mono text-[15px] leading-relaxed text-[#4A443F]">
            {activeTradeoff.code}
          </pre>
          <p className="mt-2 text-[15px] font-bold text-amber-800">{activeTradeoff.tag}</p>
        </div>
      </section>

      <section className="space-y-5 border-t border-[#E8E2D9] pt-8">
        <div>
          <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">Module 05</div>
          <h2 className="mt-1 font-serif-book text-2xl font-bold text-[#2C2825]">
            模块五：最好、最坏与平均时间复杂度
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-[#645D57]">
            同一份顺序查找代码，因为目标数字藏的位置不同，跑出来的步数也不同，所以要分三种情况衡量。
          </p>
        </div>

        <div className="rounded-2xl border border-[#E6DFD3] bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            {SEARCH_CASES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => applyCase(item.id)}
                className={`rounded-full px-3.5 py-1.5 text-[15px] font-medium transition ${
                  searchId === item.id
                    ? 'bg-[#6B8E78] text-white'
                    : 'border border-[#E6DFD3] bg-[#FDFBF7] text-[#645D57] hover:bg-white'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => applyCase('first')}
              className="inline-flex items-center gap-1 rounded-full border border-[#DFD8CE] bg-white px-3 py-1.5 text-[15px] text-[#57534E] transition hover:bg-[#F3EFE8]"
            >
              <RotateCcw className="h-4 w-4" />
              重置
            </button>
          </div>

          <p className="mt-4 text-[15px] leading-relaxed text-[#57534E]">
            点击任意数字格子，可把它设为本次查找的目标 <span className="font-bold text-[#3F3A36]">target</span>，观察扫描轨迹和比较次数的变化。
          </p>

          <div className="mt-4 flex flex-wrap gap-3">
            {ARRAY_VALUES.map((value, index) => {
              const isScanned = index < comparisons;
              const isHit = found && index === targetIndex;
              const isMiss = !found;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => pickCell(index)}
                  className={`relative flex h-16 w-16 flex-col items-center justify-center rounded-xl border text-[15px] font-bold transition ${
                    isHit
                      ? 'border-[#6B8E78] bg-[#EFF5F1] text-[#3F5F4A] shadow-[inset_0_0_0_1px_rgba(107,142,120,0.25)]'
                      : isScanned
                        ? 'border-[#D8CBB8] bg-[#F5F0E6] text-[#57534E]'
                        : 'border-[#E6DFD3] bg-[#FAF8F5] text-[#8C837A] hover:bg-white'
                  }`}
                  aria-label={`将 ${value} 设为查找目标`}
                  title={`查找 ${value}`}
                >
                  <span>{value}</span>
                  {isScanned && (
                    <span
                      className={`mt-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none ${
                        isHit ? 'bg-[#6B8E78] text-white' : 'bg-[#E8E1D6] text-[#786F66]'
                      }`}
                    >
                      {isHit ? '命中!' : `第${index + 1}次`}
                    </span>
                  )}
                  {!isScanned && isMiss && (
                    <span className="mt-0.5 rounded-full bg-[#E8E1D6] px-1.5 py-0.5 text-[11px] font-semibold leading-none text-[#786F66]">
                      未扫
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
            <div className="space-y-4">
              <div className="rounded-xl border border-[#E8E1D6] bg-[#FDFBF7] p-4">
                <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">顺序查找代码骨架</div>
                <pre className="mt-2 overflow-x-auto rounded-lg bg-[#FAF8F5] p-3 font-mono text-[15px] leading-relaxed text-[#4A443F]">{`for i in range(n):
    if arr[i] == target:  # 比较一次
        return i
return -1  # 全部查完仍未命中`}</pre>
              </div>

              <div className="rounded-xl border border-[#E8E1D6] bg-white p-4">
                <div className="text-sm font-bold tracking-wider text-[#5F6F65] uppercase">当前扫描结果</div>
                <p className="mt-2 text-[15px] leading-relaxed text-[#3F3A36]">
                  目标 <span className="font-bold text-amber-800">{currentTarget}</span> · {caseTitle}
                </p>
                <p className="mt-1.5 text-[15px] leading-relaxed text-[#4A443F]">
                  已比较 <span className="font-bold text-[#3F3A36]">{comparisons}</span> 次，时间复杂度 <span className="font-bold text-amber-800">{complexity}</span>。
                </p>
                <p className="mt-1.5 text-[15px] leading-relaxed text-[#4A443F]">
                  {found ? `在第 ${targetIndex + 1} 个格子命中，返回索引 ${targetIndex}。` : '8 个格子全部查完，查找失败，返回 -1。'}
                </p>
                <p className="mt-3 rounded-lg bg-[#FAF8F5] px-3 py-2 text-[15px] leading-relaxed text-[#57534E]">
                  {activeSearch.story}
                </p>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
                <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">考研与工程保底原则</div>
                <p className="mt-2 text-[15px] leading-relaxed text-[#57534E]">
                  我们通常默认以<strong className="text-amber-900">最坏时间复杂度</strong>作为指标，因为它给出性能下限：无论输入多倒霉，算法都不会比这个更慢。工程上这意味着容量规划和超时保护有底气；考研/笔试里若未特别说明，也默认按最坏情况回答。
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">四种情况精讲与推导</div>
              {SEARCH_CASES.map((item) => {
                const active = item.id === searchId;
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-4 transition ${
                      active ? 'border-[#7FA38D] bg-[#F7FBF8]' : 'border-[#E8E1D6] bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[15px] font-bold text-[#3F3A36]">
                        {item.id === 'first'
                          ? '第一个命中（最好情况 O(1)）'
                          : item.id === 'last'
                            ? '最后一个命中（最坏情况 O(n)）'
                            : item.id === 'miss'
                              ? '未命中（最坏情况 O(n)）'
                              : '随机分布（平均情况 O(n)）'}
                      </p>
                      <span className={`rounded-full px-2.5 py-0.5 text-sm font-semibold ${active ? 'bg-[#6B8E78] text-white' : 'bg-[#F3EFE8] text-[#786F66]'}`}>
                        {item.comparisons} 次
                      </span>
                    </div>
                    <p className="mt-2 text-[15px] leading-relaxed text-[#57534E]">{item.story}</p>
                    <div className="mt-2 space-y-1.5">
                      {item.derivation.map((line) => (
                        <p key={line} className="text-[15px] leading-relaxed text-[#4A443F]">
                          <span className="mr-1.5 text-[#7FA38D]">•</span>
                          {line}
                        </p>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </article>
  );
};
