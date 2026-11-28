import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Code2,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';

type NodeId = 'A' | 'B' | 'C' | 'D' | 'F' | 'G';

interface TreeNodeData {
  id: NodeId;
  x: number;
  y: number;
  left?: NodeId;
  right?: NodeId;
}

const TREE_NODES: Record<NodeId, TreeNodeData> = {
  A: { id: 'A', x: 200, y: 46, left: 'B', right: 'C' },
  B: { id: 'B', x: 110, y: 126, left: 'D' },
  C: { id: 'C', x: 290, y: 126, left: 'F', right: 'G' },
  D: { id: 'D', x: 64, y: 208 },
  F: { id: 'F', x: 244, y: 208 },
  G: { id: 'G', x: 336, y: 208 },
};

const TREE_EDGES: Array<[NodeId, NodeId]> = [
  ['A', 'B'],
  ['A', 'C'],
  ['B', 'D'],
  ['C', 'F'],
  ['C', 'G'],
];

const CODE_LINES = [
  'def preorder_iterative(root):',
  '    if not root:',
  '        return []',
  '    stack = [root]',
  '    result = []',
  '    while stack:',
  '        node = stack.pop()',
  '        result.append(node.val)',
  '        if node.right:',
  '            stack.append(node.right)',
  '        if node.left:',
  '            stack.append(node.left)',
  '    return result',
];

const ANNOTATED_PYTHON_CODE = `class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

# 作业二叉树结构：根 A -> 左 B(左 D)，右 C(左 F, 右 G)
root = TreeNode("A",
    left=TreeNode("B", left=TreeNode("D")),
    right=TreeNode("C", left=TreeNode("F"), right=TreeNode("G"))
)

def preorder_iterative(root):
    if not root:
        return []

    stack = [root]            # 1. 初始化栈，先压入根节点
    result = []

    while stack:
        node = stack.pop()    # 2. 弹出栈顶并访问（根）
        result.append(node.val)

        # 3. 关键：栈是后进先出，必须“先压右子树，再压左子树”
        #    这样下一次 pop() 时才会先弹出左子树！
        if node.right:
            stack.append(node.right)
        if node.left:
            stack.append(node.left)

    return result             # 输出: ['A', 'B', 'D', 'C', 'F', 'G']`;

interface TraversalStep {
  line: number;
  stack: NodeId[];
  result: NodeId[];
  current: NodeId | null;
  visited: NodeId[];
  desc: string;
  done: boolean;
}

function generatePreorderSteps(): TraversalStep[] {
  const steps: TraversalStep[] = [];
  const stack: NodeId[] = [];
  const result: NodeId[] = [];
  const visited: NodeId[] = [];

  const pushStep = (
    line: number,
    current: NodeId | null,
    desc: string,
    done = false
  ) => {
    steps.push({
      line,
      stack: [...stack],
      result: [...result],
      current,
      visited: [...visited],
      desc,
      done,
    });
  };

  pushStep(1, null, '准备开始非递归前序遍历（根 → 左 → 右）。');

  stack.push('A');
  pushStep(4, null, '初始化：将根节点 A 压入栈中，stack = [A]，result = []。');

  while (stack.length > 0) {
    const nodeId = stack.pop()!;
    const node = TREE_NODES[nodeId];
    pushStep(
      7,
      nodeId,
      `从栈顶弹出节点 ${nodeId}，准备访问它。`
    );

    result.push(nodeId);
    visited.push(nodeId);
    pushStep(
      8,
      nodeId,
      `访问节点 ${nodeId}，将其加入结果序列 result = [${result.join(', ')}]。`
    );

    if (node.right) {
      stack.push(node.right);
      pushStep(
        10,
        nodeId,
        `节点 ${nodeId} 有右子树 ${node.right}：先压入右子树 ${node.right}（让左子树后进先出）。`
      );
    } else {
      pushStep(
        9,
        nodeId,
        `检查右子树：节点 ${nodeId} 没有右子树，跳过压栈。`
      );
    }

    if (node.left) {
      stack.push(node.left);
      pushStep(
        12,
        nodeId,
        `节点 ${nodeId} 有左子树 ${node.left}：再压入左子树 ${node.left} 到栈顶。`
      );
    } else {
      pushStep(
        11,
        nodeId,
        `检查左子树：节点 ${nodeId} 没有左子树，跳过压栈。`
      );
    }
  }

  pushStep(
    13,
    null,
    `栈已清空，遍历结束！前序遍历输出序列：[${result.join(', ')}]。`,
    true
  );

  return steps;
}

const PREORDER_STEPS = generatePreorderSteps();

export const BinaryTreePreorderSimulator: React.FC = () => {
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const s = PREORDER_STEPS[currentStep] ?? PREORDER_STEPS[0];

  const stopPlay = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const nextStep = useCallback(() => {
    setCurrentStep((prev) => {
      if (prev < PREORDER_STEPS.length - 1) {
        return prev + 1;
      }
      setIsPlaying(false);
      return prev;
    });
  }, []);

  const prevStep = useCallback(() => {
    stopPlay();
    setCurrentStep((prev) => (prev > 0 ? prev - 1 : 0));
  }, [stopPlay]);

  const resetStep = useCallback(() => {
    stopPlay();
    setCurrentStep(0);
  }, [stopPlay]);

  const togglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      if (prev) return false;
      if (currentStep >= PREORDER_STEPS.length - 1) {
        setCurrentStep(0);
      }
      return true;
    });
  }, [currentStep]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setCurrentStep((prev) => {
        if (prev < PREORDER_STEPS.length - 1) {
          return prev + 1;
        }
        setIsPlaying(false);
        return prev;
      });
    }, 950);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        nextStep();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prevStep();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [nextStep, prevStep]);

  const getNodeStyle = (id: NodeId) => {
    if (s.current === id) {
      return {
        fill: '#d97706', // 琥珀色：当前正在访问
        stroke: '#f59e0b',
        text: '#ffffff',
        label: '当前',
      };
    }
    if (s.visited.includes(id)) {
      return {
        fill: '#059669', // 绿色：已访问
        stroke: '#10b981',
        text: '#ffffff',
        label: '已访问',
      };
    }
    if (s.stack.includes(id)) {
      return {
        fill: '#2563eb', // 蓝色：在栈中等待
        stroke: '#60a5fa',
        text: '#ffffff',
        label: '栈中',
      };
    }
    return {
      fill: '#f1ede6', // 未访问
      stroke: '#c9bfb2',
      text: '#3f3a36',
      label: '',
    };
  };

  return (
    <div className="space-y-4">
      {/* 顶部步骤控制栏 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-4 shadow-sm">
        <div>
          <h3 className="text-base font-bold text-[#2C2825]">
            迭代前序遍历三联动实验室
          </h3>
          <p className="text-sm text-[#78716C]">
            树结构：根 A（左 B-左 D，右 C-左 F-右 G） · 弹出访问 → 先压右 → 再压左
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-xs font-semibold text-[#57534E]">
            步骤: {currentStep} / {PREORDER_STEPS.length - 1}
          </span>
          <button
            type="button"
            onClick={prevStep}
            disabled={currentStep === 0}
            className="inline-flex items-center gap-1 rounded-lg bg-[#F3EFE8] px-3 py-1.5 text-xs font-semibold text-[#3F3A36] transition hover:bg-[#E7E0D5] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            上一步
          </button>
          <button
            type="button"
            onClick={togglePlay}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                暂停
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                自动播放
              </>
            )}
          </button>
          <button
            type="button"
            onClick={nextStep}
            disabled={currentStep === PREORDER_STEPS.length - 1}
            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-45"
          >
            下一步
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={resetStep}
            className="inline-flex items-center gap-1 rounded-lg bg-[#F3EFE8] px-2.5 py-1.5 text-xs font-semibold text-[#3F3A36] transition hover:bg-[#E7E0D5]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            重置
          </button>
        </div>
      </div>

      {/* 三联动主体 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* 区域 1：树形结构 SVG 可视化图 + 动作日志 */}
        <div className="flex flex-col gap-4 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-5">
          <div className="text-sm font-bold text-[#2C2825]">1. 二叉树结构 SVG 可视化</div>

          {/* 动作日志 */}
          <div className="flex min-h-[54px] items-center rounded-lg border-l-4 border-amber-600 bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-[#2C2825]">
            {s.desc}
          </div>

          <div className="flex items-center justify-center rounded-xl bg-[#F8F7F4] p-2">
            <svg viewBox="0 0 400 255" className="w-full max-w-[380px]">
              {/* 连线 */}
              {TREE_EDGES.map(([fromId, toId]) => {
                const from = TREE_NODES[fromId];
                const to = TREE_NODES[toId];
                return (
                  <line
                    key={`${fromId}-${toId}`}
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke="#CBC2B6"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                );
              })}

              {/* 节点 */}
              {(Object.keys(TREE_NODES) as NodeId[]).map((id) => {
                const node = TREE_NODES[id];
                const style = getNodeStyle(id);
                const isCurrent = s.current === id;

                return (
                  <g key={id}>
                    {isCurrent && (
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={27}
                        fill="none"
                        stroke="#fbbf24"
                        strokeWidth="3"
                        strokeDasharray="4 3"
                      />
                    )}
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={22}
                      fill={style.fill}
                      stroke={style.stroke}
                      strokeWidth="2.5"
                      className="transition-all duration-200"
                    />
                    <text
                      x={node.x}
                      y={node.y + 6}
                      textAnchor="middle"
                      fill={style.text}
                      fontSize="17"
                      fontWeight="700"
                      fontFamily="Consolas, monospace"
                    >
                      {id}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* 颜色图例 */}
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#57534E]">
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-3 w-3 rounded-full bg-amber-600" />
              当前访问
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-3 w-3 rounded-full bg-emerald-600" />
              已访问
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-3 w-3 rounded-full bg-blue-600" />
              栈中等待
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-3 w-3 rounded-full border border-[#C9BFB2] bg-[#F1EDE6]" />
              未入栈
            </span>
          </div>
        </div>

        {/* 区域 2：实时双容器状态面板（stack + result） */}
        <div className="flex flex-col gap-4 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-3">
          <div className="text-sm font-bold text-[#2C2825]">2. 实时双容器状态</div>

          {/* stack 容器 */}
          <div className="flex flex-1 flex-col rounded-xl border border-blue-200 bg-blue-50/50 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-sm font-bold text-blue-900">
                stack = [{s.stack.join(', ')}]
              </span>
              <span className="text-sm text-blue-700">右端为栈顶</span>
            </div>

            <div className="flex min-h-[110px] flex-wrap items-center gap-2 rounded-lg border border-dashed border-blue-300 bg-white p-3">
              {s.stack.length === 0 ? (
                <span className="mx-auto font-mono text-sm text-slate-400">空栈 []</span>
              ) : (
                s.stack.map((nodeId, idx) => {
                  const isTop = idx === s.stack.length - 1;
                  return (
                    <div
                      key={`${nodeId}-${idx}`}
                      className={`flex h-10 w-10 flex-col items-center justify-center rounded-lg font-mono text-sm font-bold text-white shadow-xs ${
                        isTop ? 'bg-blue-600 ring-2 ring-blue-300' : 'bg-blue-500/85'
                      }`}
                    >
                      <span>{nodeId}</span>
                      {isTop && <span className="text-[10px] leading-none opacity-90">top</span>}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* result 容器 */}
          <div className="flex flex-1 flex-col rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-sm font-bold text-emerald-900">
                result = [{s.result.join(', ')}]
              </span>
              <span className="text-sm text-emerald-700">遍历输出</span>
            </div>

            <div className="flex min-h-[110px] flex-wrap items-center gap-2 rounded-lg border border-dashed border-emerald-300 bg-white p-3">
              {s.result.length === 0 ? (
                <span className="mx-auto font-mono text-sm text-slate-400">暂无输出 []</span>
              ) : (
                s.result.map((nodeId, idx) => (
                  <div
                    key={`${nodeId}-${idx}`}
                    className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-600 font-mono text-sm font-bold text-white shadow-xs"
                  >
                    {nodeId}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* 区域 3：右侧 Python 代码同步行高亮 */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#2C2825]">
            <Code2 className="h-4 w-4 text-amber-700" />
            3. Python 代码同步高亮
          </div>

          <div className="overflow-x-auto rounded-xl bg-[#0F172A] py-3.5 font-mono text-[12.5px] leading-relaxed text-slate-200">
            {CODE_LINES.map((line, idx) => {
              const lineNum = idx + 1;
              const isActive = lineNum === s.line;
              return (
                <div
                  key={lineNum}
                  className={`flex gap-3 border-l-[3px] px-4 py-0.5 whitespace-pre transition-colors ${
                    isActive
                      ? 'border-sky-400 bg-sky-500/25 text-white'
                      : 'border-transparent'
                  }`}
                >
                  <span className="w-5 shrink-0 select-none text-right text-slate-500">
                    {lineNum}
                  </span>
                  <span>{line}</span>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl bg-[#F8F7F4] p-3 text-sm leading-relaxed text-[#57534E]">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#2C2825]">
              <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
              核心记忆点
            </div>
            支持键盘 <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">←</code> /{' '}
            <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">→</code>{' '}
            方向键单步控制。因为栈是“后进先出”，所以必须{' '}
            <strong className="text-[#2C2825]">先压右子树、再压左子树</strong>，才能保证左子树排在栈顶被优先弹出访问。
          </div>
        </div>
      </div>
    </div>
  );
};

export const BinaryTreePreorderNote: React.FC = () => {
  return (
    <article className="space-y-10">
      {/* 笔记头部信息 */}
      <header className="border-b border-[#E8E2D9] pb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-[#EFEAE1] px-3 py-1 font-medium text-[#57534E]">
            CH.04 · 树与图
          </span>
          <span className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1 font-medium text-amber-800">
            数据结构与算法
          </span>
          <span className="text-[#8C837A]">交互式笔记 · 约 6 分钟阅读</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          二叉树前序遍历（迭代栈实现）
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#645D57]">
          前序遍历的访问顺序是 <strong className="text-[#2C2825]">根节点 → 左子树 → 右子树</strong>。
          不使用函数递归时，我们可以显式借助一个栈（Stack）来模拟系统调用栈的回溯过程。
        </p>
      </header>

      {/* 上半部分：核心思想与代码讲解 */}
      <section className="space-y-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              01 · 为什么能用栈替代递归
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              递归的本质就是系统自动维护了一个函数调用栈。手动创建一个列表 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-xs">stack</code> 暂存待访问的节点，即可把递归改写为清晰的 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-xs">while stack</code> 循环。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              02 · 为什么要“先右后左”压栈
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              前序要求“先左后右”访问。由于栈是后进先出 (LIFO)，只有先将右孩子压入栈底，再将左孩子压入栈顶，下一次 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-xs">pop()</code> 才会先取出左孩子。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              03 · 时间与空间复杂度
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              每个节点恰好入栈一次、出栈一次，时间复杂度为 O(n)；栈中最多保存树高 h 层的节点，空间复杂度为 O(h)（最坏退化为链状时为 O(n)）。
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#2C2825]">
              <Code2 className="h-5 w-5 text-amber-700" />
              作业二叉树与非递归前序遍历代码
            </h2>
            <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-xs text-[#645D57]">
              时间 O(n) · 空间 O(h)
            </span>
          </div>
          <pre className="overflow-x-auto rounded-xl bg-[#0F172A] p-4 font-mono text-[13px] leading-relaxed text-slate-200">
            <code>{ANNOTATED_PYTHON_CODE}</code>
          </pre>
        </div>
      </section>

      {/* 下半部分：三联动交互演示 */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Sparkles className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
            三联动交互步进演示
          </h2>
        </div>
        <BinaryTreePreorderSimulator />
      </section>
    </article>
  );
};
