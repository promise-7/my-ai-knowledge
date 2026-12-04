import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Code2,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';

type NodeId = string;

interface TreeNodeData {
  id: NodeId;
  x: number;
  y: number;
  depth: number;
  left?: NodeId;
  right?: NodeId;
}

type TreeMap = Record<NodeId, TreeNodeData>;

interface Step {
  line: number;
  desc: string;
  stack: NodeId[];
  queue: NodeId[];
  result: NodeId[];
  current: NodeId | null;
  node: NodeId | null;
  p: NodeId | null;
  lastVisited: NodeId | null;
  visited: NodeId[];
  done: boolean;
}

type NodeTone = 'idle' | 'stack' | 'queue' | 'current' | 'visited' | 'pointer' | 'last';

const LETTER_FULL_TREE: TreeMap = {
  A: { id: 'A', x: 300, y: 45, depth: 1, left: 'B', right: 'C' },
  B: { id: 'B', x: 160, y: 130, depth: 2, left: 'D', right: 'E' },
  C: { id: 'C', x: 440, y: 130, depth: 2, left: 'F', right: 'G' },
  D: { id: 'D', x: 90, y: 220, depth: 3 },
  E: { id: 'E', x: 230, y: 220, depth: 3 },
  F: { id: 'F', x: 370, y: 220, depth: 3 },
  G: { id: 'G', x: 510, y: 220, depth: 3 },
};

const NUMERIC_TREE: TreeMap = {
  '50': { id: '50', x: 300, y: 45, depth: 1, left: '30', right: '70' },
  '30': { id: '30', x: 160, y: 125, depth: 2, left: '20', right: '40' },
  '70': { id: '70', x: 440, y: 125, depth: 2, left: '60', right: '80' },
  '20': { id: '20', x: 90, y: 205, depth: 3, left: '10', right: '25' },
  '40': { id: '40', x: 230, y: 205, depth: 3 },
  '60': { id: '60', x: 370, y: 205, depth: 3 },
  '80': { id: '80', x: 510, y: 205, depth: 3, left: '75', right: '90' },
  '10': { id: '10', x: 50, y: 285, depth: 4 },
  '25': { id: '25', x: 130, y: 285, depth: 4 },
  '75': { id: '75', x: 470, y: 285, depth: 4 },
  '90': { id: '90', x: 550, y: 285, depth: 4 },
};

const PREORDER_CODE: string[] = [
  'def preorder(root):',
  '    if root is None:',
  '        return []',
  '    stack = [root]',
  '    result = []',
  '    while stack:',
  '        node = stack.pop()        # 弹出栈顶',
  '        result.append(node.val)   # 访问根',
  '        if node.right is not None:',
  '            stack.append(node.right)  # 先压右孩子',
  '        if node.left is not None:',
  '            stack.append(node.left)   # 再压左孩子',
  '    return result',
];

const INORDER_CODE: string[] = [
  'def inorder(root):',
  '    stack = []',
  '    result = []',
  '    p = root',
  '    while p is not None or stack:',
  '        while p is not None:',
  '            stack.append(p)       # 沿左侧链入栈',
  '            p = p.left',
  '        p = stack.pop()           # 弹出栈顶',
  '        result.append(p.val)      # 访问根',
  '        p = p.right               # 转向右子树',
  '    return result',
];

const POSTORDER_CODE: string[] = [
  'def postorder(root):',
  '    stack = []',
  '    result = []',
  '    p = root',
  '    last_visited = None',
  '    while p is not None or stack:',
  '        if p is not None:',
  '            stack.append(p)       # 沿左侧入栈',
  '            p = p.left',
  '        else:',
  '            node = stack[-1]      # 查看栈顶',
  '            if (node.right is not None',
  '                    and last_visited is not node.right):',
  '                p = node.right    # 右子树未处理',
  '            else:',
  '                stack.pop()',
  '                result.append(node.val)',
  '                last_visited = node',
  '    return result',
];

const LEVEL_ORDER_CODE: string[] = [
  'from collections import deque',
  '',
  'def level_order(root):',
  '    if root is None:',
  '        return []',
  '    queue = deque([root])         # 根节点入队',
  '    result = []',
  '    while queue:',
  '        node = queue.popleft()    # 队头出队',
  '        result.append(node.val)   # 访问节点',
  '        if node.left is not None:',
  '            queue.append(node.left)   # 左孩子入队',
  '        if node.right is not None:',
  '            queue.append(node.right)  # 右孩子入队',
  '    return result',
];

const TONE_STYLES: Record<NodeTone, { fill: string; stroke: string; text: string }> = {
  idle: { fill: '#F1EDE6', stroke: '#C9BFB2', text: '#3F3A36' },
  stack: { fill: '#DBE7F3', stroke: '#7C9CBF', text: '#233B55' },
  queue: { fill: '#F4E3C8', stroke: '#C89B5A', text: '#5A3E18' },
  current: { fill: '#C2741F', stroke: '#E8A44B', text: '#FFFFFF' },
  visited: { fill: '#DCE9DD', stroke: '#8CAE8F', text: '#2F4A33' },
  pointer: { fill: '#E8DDF0', stroke: '#A88BBE', text: '#422F52' },
  last: { fill: '#E7D9D2', stroke: '#B98D7A', text: '#523126' },
};

const makeStep = (line: number, desc: string, extra: Partial<Step> = {}): Step => ({
  line,
  desc,
  stack: [],
  queue: [],
  result: [],
  current: null,
  node: null,
  p: null,
  lastVisited: null,
  visited: [],
  done: false,
  ...extra,
});

function generatePreorderSteps(tree: TreeMap, rootId: NodeId): Step[] {
  const steps: Step[] = [];
  const stack: NodeId[] = [];
  const result: NodeId[] = [];
  const visited: NodeId[] = [];

  steps.push(makeStep(1, '准备开始先序非递归遍历：访问顺序是 根 → 左 → 右。'));
  stack.push(rootId);
  steps.push(makeStep(4, `初始化：把根节点 ${rootId} 压入栈，stack = [${stack.join(', ')}]。`, { stack: [...stack] }));
  steps.push(makeStep(5, 'result = []，用于记录访问序列。', { stack: [...stack] }));

  while (stack.length > 0) {
    steps.push(makeStep(6, `while stack：栈不为空，继续处理。`, { stack: [...stack], result: [...result], visited: [...visited] }));
    const id = stack.pop() as NodeId;
    steps.push(makeStep(7, `node = stack.pop()：弹出栈顶 ${id}。`, { stack: [...stack], current: id, result: [...result], visited: [...visited] }));

    result.push(id);
    visited.push(id);
    steps.push(makeStep(8, `访问 ${id}，result.append(${id})，当前序列 [${result.join(', ')}]。`, {
      stack: [...stack], current: id, result: [...result], visited: [...visited],
    }));

    const right = tree[id].right;
    if (right) {
      steps.push(makeStep(9, `检查右孩子：${id}.right = ${right}，不为空。`, { stack: [...stack], result: [...result], visited: [...visited], current: id }));
      stack.push(right);
      steps.push(makeStep(10, `先压右孩子 ${right}（后进先出，保证左孩子先被弹出）。stack = [${stack.join(', ')}]。`, {
        stack: [...stack], result: [...result], visited: [...visited],
      }));
    } else {
      steps.push(makeStep(9, `检查右孩子：${id} 没有右孩子，跳过。`, { stack: [...stack], result: [...result], visited: [...visited] }));
    }

    const left = tree[id].left;
    if (left) {
      steps.push(makeStep(11, `检查左孩子：${id}.left = ${left}，不为空。`, { stack: [...stack], result: [...result], visited: [...visited], current: id }));
      stack.push(left);
      steps.push(makeStep(12, `再压左孩子 ${left}，使它位于栈顶，下一轮优先访问。stack = [${stack.join(', ')}]。`, {
        stack: [...stack], result: [...result], visited: [...visited],
      }));
    } else {
      steps.push(makeStep(11, `检查左孩子：${id} 没有左孩子，跳过。`, { stack: [...stack], result: [...result], visited: [...visited] }));
    }
  }

  steps.push(makeStep(13, `栈已清空，先序遍历结束：${result.join(' → ')}。`, { result: [...result], visited: [...visited], done: true }));
  return steps;
}
function generateInorderSteps(tree: TreeMap, rootId: NodeId): Step[] {
  const steps: Step[] = [];
  const stack: NodeId[] = [];
  const result: NodeId[] = [];
  const visited: NodeId[] = [];
  let p: NodeId | null = rootId;

  steps.push(makeStep(1, '准备开始中序非递归遍历：访问顺序是 左 → 根 → 右。', { p }));
  steps.push(makeStep(2, 'stack = []，初始化空栈。', { p }));
  steps.push(makeStep(3, 'result = []，初始化访问序列。', { p }));
  steps.push(makeStep(4, `p = root，当前指针指向 ${rootId}。`, { p, current: p }));

  while (p !== null || stack.length > 0) {
    steps.push(makeStep(5, `while p is not None or stack：p = ${p ?? 'None'}，stack 长度 ${stack.length}，继续。`, {
      p, stack: [...stack], result: [...result], visited: [...visited], current: p,
    }));

    while (p !== null) {
      const cur: NodeId = p;
      steps.push(makeStep(6, `内层 while：p = ${cur} 不为空，沿左侧链继续深入。`, { p: cur, current: cur, stack: [...stack], result: [...result], visited: [...visited] }));
      stack.push(cur);
      steps.push(makeStep(7, `stack.append(${cur})，stack = [${stack.join(', ')}]。`, { p: cur, current: cur, stack: [...stack], result: [...result], visited: [...visited] }));
      p = tree[cur].left ?? null;
      steps.push(makeStep(8, `p = ${cur}.left = ${p ?? 'None'}。`, { p, current: p, stack: [...stack], result: [...result], visited: [...visited] }));
    }

    steps.push(makeStep(6, '内层 while 条件不成立：p 为空，左链已走到底。', { p, stack: [...stack], result: [...result], visited: [...visited] }));

    const popped = stack.pop() as NodeId;
    p = popped;
    steps.push(makeStep(9, `p = stack.pop() = ${popped}，出栈时才访问根节点。`, { p, current: popped, stack: [...stack], result: [...result], visited: [...visited] }));

    result.push(popped);
    visited.push(popped);
    steps.push(makeStep(10, `访问 ${popped}，result = [${result.join(', ')}]。`, { p, current: popped, stack: [...stack], result: [...result], visited: [...visited] }));

    p = tree[popped].right ?? null;
    steps.push(makeStep(11, `p = ${popped}.right = ${p ?? 'None'}，转向右子树。`, { p, current: p, stack: [...stack], result: [...result], visited: [...visited] }));
  }

  steps.push(makeStep(12, `栈空且 p 为空，中序遍历结束：${result.join(' → ')}。`, { stack: [...stack], result: [...result], visited: [...result], done: true }));
  return steps;
}

function generatePostorderSteps(tree: TreeMap, rootId: NodeId): Step[] {
  const steps: Step[] = [];
  const stack: NodeId[] = [];
  const result: NodeId[] = [];
  let p: NodeId | null = rootId;
  let lastVisited: NodeId | null = null;
  let node: NodeId | null = null;

  steps.push(makeStep(1, '准备开始后序非递归遍历：访问顺序是 左 → 右 → 根。', { p }));
  steps.push(makeStep(2, 'stack = []。', { p }));
  steps.push(makeStep(3, 'result = []。', { p }));
  steps.push(makeStep(4, `p = root = ${rootId}。`, { p, current: p }));
  steps.push(makeStep(5, 'last_visited = None，用于标记刚访问过的右子树。', { p, lastVisited }));

  while (p !== null || stack.length > 0) {
    steps.push(makeStep(6, `while p is not None or stack：p = ${p ?? 'None'}，stack 长度 ${stack.length}。`, {
      p, stack: [...stack], result: [...result], node, lastVisited,
    }));

    if (p !== null) {
      const cur: NodeId = p;
      steps.push(makeStep(7, `p = ${cur} 不为空，沿左侧链入栈。`, { p: cur, current: cur, stack: [...stack], result: [...result], node, lastVisited }));
      stack.push(cur);
      steps.push(makeStep(8, `stack.append(${cur})，stack = [${stack.join(', ')}]。`, { p: cur, current: cur, stack: [...stack], result: [...result], node, lastVisited }));
      p = tree[cur].left ?? null;
      steps.push(makeStep(9, `p = ${cur}.left = ${p ?? 'None'}。`, { p, current: p, stack: [...stack], result: [...result], node, lastVisited }));
    } else {
      steps.push(makeStep(10, 'p 为空，进入 else 分支：查看栈顶，但先不弹出。', { p, stack: [...stack], result: [...result], node, lastVisited }));
      node = stack[stack.length - 1];
      steps.push(makeStep(11, `node = stack[-1] = ${node}，窥视栈顶。`, { p, stack: [...stack], result: [...result], node, lastVisited }));

      const right = tree[node].right ?? null;
      if (right !== null && lastVisited !== right) {
        steps.push(makeStep(12, `node.right = ${right} 存在且 last_visited(${lastVisited ?? 'None'}) != ${right}，右子树尚未处理。`, {
          p, stack: [...stack], result: [...result], node, lastVisited,
        }));
        p = right;
        steps.push(makeStep(14, `p = node.right = ${right}，转向右子树。`, { p, stack: [...stack], result: [...result], node, lastVisited }));
      } else {
        steps.push(makeStep(12, right === null ? `${node} 没有右孩子，可以直接访问。` : `${node}.right = ${right} 已等于 last_visited，右子树已处理完成。`, {
          p, stack: [...stack], result: [...result], node, lastVisited,
        }));
        stack.pop();
        steps.push(makeStep(16, `stack.pop() 弹出 ${node}。stack = [${stack.join(', ')}]。`, { p, stack: [...stack], result: [...result], node, lastVisited }));
        result.push(node);
        steps.push(makeStep(17, `访问 ${node}，result = [${result.join(', ')}]。`, { p, stack: [...stack], result: [...result], node, lastVisited }));
        lastVisited = node;
        steps.push(makeStep(18, `last_visited = ${node}，标记该节点已处理完成。`, { p, stack: [...stack], result: [...result], node, lastVisited }));
      }
    }
  }

  steps.push(makeStep(19, `栈空且 p 为空，后序遍历结束：${result.join(' → ')}。`, {
    stack: [...stack], result: [...result], visited: [...result], lastVisited, done: true,
  }));
  return steps;
}
function generateLevelOrderSteps(tree: TreeMap, rootId: NodeId): Step[] {
  const steps: Step[] = [];
  const queue: NodeId[] = [rootId];
  const result: NodeId[] = [];
  const visited: NodeId[] = [];

  steps.push(makeStep(1, '从 collections 导入 deque，用双端队列实现 FIFO。'));
  steps.push(makeStep(3, `准备层序遍历，根节点是 ${rootId}。`));
  steps.push(makeStep(4, `root = ${rootId}，不为空。`, { queue: [...queue] }));
  steps.push(makeStep(6, `queue = deque([${rootId}])，根节点从右侧入队。`, { queue: [...queue] }));
  steps.push(makeStep(7, 'result = []。', { queue: [...queue] }));

  while (queue.length > 0) {
    steps.push(makeStep(8, `while queue：队列不为空，queue = [${queue.join(', ')}]。`, { queue: [...queue], result: [...result], visited: [...visited] }));
    const id = queue.shift() as NodeId;
    steps.push(makeStep(9, `node = queue.popleft()：从左侧队头出队 ${id}。`, { queue: [...queue], current: id, result: [...result], visited: [...visited] }));

    result.push(id);
    visited.push(id);
    steps.push(makeStep(10, `访问 ${id}，result = [${result.join(', ')}]。`, { queue: [...queue], current: id, result: [...result], visited: [...visited] }));

    const left = tree[id].left;
    if (left) {
      steps.push(makeStep(11, `检查左孩子：${id}.left = ${left}。`, { queue: [...queue], current: id, result: [...result], visited: [...visited] }));
      queue.push(left);
      steps.push(makeStep(12, `左孩子 ${left} 从右侧队尾入队。queue = [${queue.join(', ')}]。`, { queue: [...queue], current: id, result: [...result], visited: [...visited] }));
    } else {
      steps.push(makeStep(11, `检查左孩子：${id} 没有左孩子。`, { queue: [...queue], current: id, result: [...result], visited: [...visited] }));
    }

    const right = tree[id].right;
    if (right) {
      steps.push(makeStep(13, `检查右孩子：${id}.right = ${right}。`, { queue: [...queue], current: id, result: [...result], visited: [...visited] }));
      queue.push(right);
      steps.push(makeStep(14, `右孩子 ${right} 从右侧队尾入队。queue = [${queue.join(', ')}]。`, { queue: [...queue], current: id, result: [...result], visited: [...visited] }));
    } else {
      steps.push(makeStep(13, `检查右孩子：${id} 没有右孩子。`, { queue: [...queue], current: id, result: [...result], visited: [...visited] }));
    }
  }

  steps.push(makeStep(15, `队列为空，层序遍历结束：${result.join(' → ')}。`, { queue: [...queue], result: [...result], visited: [...result], done: true }));
  return steps;
}

const PRE_LETTER_STEPS = generatePreorderSteps(LETTER_FULL_TREE, 'A');
const IN_LETTER_STEPS = generateInorderSteps(LETTER_FULL_TREE, 'A');
const POST_LETTER_STEPS = generatePostorderSteps(LETTER_FULL_TREE, 'A');
const LEVEL_LETTER_STEPS = generateLevelOrderSteps(LETTER_FULL_TREE, 'A');

const PRE_NUM_STEPS = generatePreorderSteps(NUMERIC_TREE, '50');
const IN_NUM_STEPS = generateInorderSteps(NUMERIC_TREE, '50');
const POST_NUM_STEPS = generatePostorderSteps(NUMERIC_TREE, '50');
const LEVEL_NUM_STEPS = generateLevelOrderSteps(NUMERIC_TREE, '50');
function SubTabs<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="tablist">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          onClick={() => onChange(option.value)}
          className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
            value === option.value
              ? 'border-amber-700 bg-amber-700 text-white'
              : 'border-[#E6DFD3] bg-[#FDFBF7] text-[#57534E] hover:border-[#C8BFB2] hover:bg-white'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function TreeView({ tree, toneFor, minWidth }: { tree: TreeMap; toneFor: (id: NodeId) => NodeTone; minWidth: number }) {
  const nodes = useMemo(() => Object.values(tree).sort((a, b) => a.depth - b.depth || a.x - b.x), [tree]);
  const edges = useMemo(
    () =>
      nodes.flatMap((node) =>
        ([node.left, node.right]
          .filter((id): id is NodeId => Boolean(id))
          .map((id) => ({ from: node, to: tree[id] }))),
      ),
    [nodes, tree],
  );
  const maxX = Math.max(...nodes.map((n) => n.x)) + 60;
  const maxY = Math.max(...nodes.map((n) => n.y)) + 55;

  return (
    <div className="overflow-x-auto rounded-xl bg-[#F8F7F4] p-3">
      <svg viewBox={`0 0 ${maxX} ${maxY}`} className="w-full" style={{ minWidth }}>
        {edges.map(({ from, to }) => (
          <line key={`${from.id}-${to.id}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="#CBC2B6" strokeWidth="2.5" strokeLinecap="round" />
        ))}
        {nodes.map((node) => {
          const tone = toneFor(node.id);
          const style = TONE_STYLES[tone];
          return (
            <g key={node.id}>
              {tone === 'current' && <circle cx={node.x} cy={node.y} r="28" fill="none" stroke="#E9B85F" strokeWidth="3" strokeDasharray="5 4" />}
              <circle cx={node.x} cy={node.y} r="22" fill={style.fill} stroke={style.stroke} strokeWidth="2.5" className="transition-all duration-200" />
              <text x={node.x} y={node.y + 6} textAnchor="middle" fill={style.text} fontSize="17" fontWeight="700" fontFamily="Consolas, monospace">
                {node.id}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function Chip({ children, tone = 'plain' }: { children: React.ReactNode; tone?: 'plain' | 'amber' | 'blue' | 'green' | 'purple' }) {
  const styles: Record<string, string> = {
    plain: 'border-[#E6DFD3] bg-[#FDFBF7] text-[#3F3A36]',
    amber: 'border-amber-300 bg-amber-50 text-amber-900',
    blue: 'border-blue-300 bg-blue-50 text-blue-900',
    green: 'border-emerald-300 bg-emerald-50 text-emerald-900',
    purple: 'border-purple-300 bg-purple-50 text-purple-900',
  };
  return <span className={`inline-flex min-w-11 items-center justify-center rounded-lg border px-2.5 py-1.5 font-mono text-[15px] font-bold ${styles[tone]}`}>{children}</span>;
}

function StateBox({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-[#E6DFD3] bg-[#FDFBF7] p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="text-sm font-bold text-[#2C2825]">{title}</div>
        {note && <div className="text-[15px] text-[#78716C]">{note}</div>}
      </div>
      <div className="mt-3 flex min-h-[56px] flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}
function StackPanel({ step, resultLabel }: { step: Step; resultLabel: string }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <StateBox title="模拟栈 stack" note="右端是栈顶">
        {step.stack.length === 0 ? <span className="text-[15px] text-[#8C837A]">空栈 []</span> : step.stack.map((id, i) => <Chip key={`${id}-${i}`} tone={i === step.stack.length - 1 ? 'blue' : 'plain'}>{id}</Chip>)}
      </StateBox>
      <StateBox title="访问序列 result" note={resultLabel}>
        {step.result.length === 0 ? <span className="text-[15px] text-[#8C837A]">暂无输出 []</span> : step.result.map((id, i) => <Chip key={`${id}-${i}`} tone="green">{id}</Chip>)}
      </StateBox>
    </div>
  );
}

function InorderPanel({ step }: { step: Step }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <StateBox title="当前指针 p" note="沿左链下降 / 转向右子树">
        <Chip tone="purple">{step.p ?? 'None'}</Chip>
      </StateBox>
      <StateBox title="模拟栈 stack" note="右端是栈顶">
        {step.stack.length === 0 ? <span className="text-[15px] text-[#8C837A]">空栈 []</span> : step.stack.map((id, i) => <Chip key={`${id}-${i}`} tone={i === step.stack.length - 1 ? 'blue' : 'plain'}>{id}</Chip>)}
      </StateBox>
      <StateBox title="访问序列 result" note="中序输出">
        {step.result.length === 0 ? <span className="text-[15px] text-[#8C837A]">暂无输出 []</span> : step.result.map((id, i) => <Chip key={`${id}-${i}`} tone="green">{id}</Chip>)}
      </StateBox>
    </div>
  );
}

function PostorderPanel({ step }: { step: Step }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StateBox title="当前指针 p"><Chip tone="purple">{step.p ?? 'None'}</Chip></StateBox>
        <StateBox title="查看栈顶 node"><Chip tone="amber">{step.node ?? 'None'}</Chip></StateBox>
        <StateBox title="last_visited"><Chip tone="plain">{step.lastVisited ?? 'None'}</Chip></StateBox>
        <StateBox title="模拟栈 stack" note="右端栈顶">
          {step.stack.length === 0 ? <span className="text-[15px] text-[#8C837A]">空栈 []</span> : step.stack.map((id, i) => <Chip key={`${id}-${i}`} tone={i === step.stack.length - 1 ? 'blue' : 'plain'}>{id}</Chip>)}
        </StateBox>
      </div>
      <StateBox title="访问序列 result" note="后序输出：左 → 右 → 根">
        {step.result.length === 0 ? <span className="text-[15px] text-[#8C837A]">暂无输出 []</span> : step.result.map((id, i) => <Chip key={`${id}-${i}`} tone="green">{id}</Chip>)}
      </StateBox>
    </div>
  );
}

function QueuePanel({ step }: { step: Step }) {
  return (
    <div className="space-y-4">
      <StateBox title="FIFO 队列 queue" note="左侧队头出队 · 右侧队尾入队">
        {step.queue.length === 0 ? <span className="text-[15px] text-[#8C837A]">队列为空 []</span> : step.queue.map((id, i) => (
          <div key={`${id}-${i}`} className="flex items-center gap-1.5">
            <Chip tone={i === 0 ? 'amber' : 'plain'}>{id}</Chip>
            {i === 0 && <span className="text-[15px] font-semibold text-amber-800">队头</span>}
            {i === step.queue.length - 1 && i !== 0 && <span className="text-[15px] font-semibold text-blue-800">队尾</span>}
            {i === 0 && step.queue.length === 1 && <span className="text-[15px] font-semibold text-blue-800">/队尾</span>}
          </div>
        ))}
      </StateBox>
      <StateBox title="访问序列 result" note="按层输出">
        {step.result.length === 0 ? <span className="text-[15px] text-[#8C837A]">暂无输出 []</span> : step.result.map((id, i) => <Chip key={`${id}-${i}`} tone="green">{id}</Chip>)}
      </StateBox>
    </div>
  );
}
function AlgorithmLab({
  title,
  subtitle,
  steps,
  codeLines,
  tree,
  toneFor,
  minWidth,
  legend,
  renderState,
}: {
  title: string;
  subtitle: string;
  steps: Step[];
  codeLines: string[];
  tree: TreeMap;
  toneFor: (id: NodeId, step: Step) => NodeTone;
  minWidth: number;
  legend: Array<{ tone: NodeTone; label: string }>;
  renderState: (step: Step) => React.ReactNode;
}) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const indexRef = useRef(0);
  const runRef = useRef(0);

  const jumpTo = useCallback((next: number) => {
    const clamped = Math.max(0, Math.min(next, steps.length - 1));
    indexRef.current = clamped;
    setIndex(clamped);
  }, [steps.length]);

  const stopPlay = useCallback(() => { runRef.current += 1; setPlaying(false); }, []);

  useEffect(() => { stopPlay(); jumpTo(0); }, [steps, stopPlay, jumpTo]);

  useEffect(() => {
    if (!playing) return;
    const run = runRef.current;
    const timer = window.setInterval(() => {
      if (runRef.current !== run) return;
      if (indexRef.current >= steps.length - 1) { setPlaying(false); return; }
      jumpTo(indexRef.current + 1);
    }, 950);
    return () => window.clearInterval(timer);
  }, [playing, steps.length, jumpTo]);

  const step = steps[index] ?? steps[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-4 shadow-sm">
        <div>
          <h3 className="text-base font-bold text-[#2C2825]">{title}</h3>
          <p className="mt-1 text-[15px] leading-relaxed text-[#645D57]">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg border border-[#E6DFD3] bg-white px-3 py-1.5 text-sm font-semibold text-[#57534E]">步骤 {index + 1} / {steps.length}</span>
          <button type="button" onClick={() => { stopPlay(); jumpTo(indexRef.current - 1); }} disabled={index === 0} className="inline-flex items-center gap-1 rounded-lg border border-[#E6DFD3] bg-white px-3 py-1.5 text-sm font-semibold text-[#3F3A36] transition hover:bg-[#F3EFE8] disabled:cursor-not-allowed disabled:opacity-45"><ChevronLeft className="h-4 w-4" />上一步</button>
          <button type="button" onClick={() => { if (playing) { stopPlay(); return; } if (indexRef.current >= steps.length - 1) jumpTo(0); runRef.current += 1; setPlaying(true); }} className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-semibold text-white transition ${playing ? 'bg-amber-700 hover:bg-amber-800' : 'bg-emerald-700 hover:bg-emerald-800'}`}>{playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}{playing ? '暂停' : '自动播放'}</button>
          <button type="button" onClick={() => { stopPlay(); jumpTo(indexRef.current + 1); }} disabled={index === steps.length - 1} className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-45">下一步<ChevronRight className="h-4 w-4" /></button>
          <button type="button" onClick={() => { stopPlay(); jumpTo(0); }} className="inline-flex items-center gap-1 rounded-lg border border-[#E6DFD3] bg-white px-3 py-1.5 text-sm font-semibold text-[#3F3A36] transition hover:bg-[#F3EFE8]"><RotateCcw className="h-4 w-4" />重置</button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm">
            <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">树结构可视化</div>
            <div className="mt-3 rounded-xl border-l-4 border-amber-700 bg-[#F8F7F4] px-4 py-3 text-[15px] leading-relaxed text-[#3F3A36]">{step.desc}</div>
            <div className="mt-4"><TreeView tree={tree} toneFor={(id) => toneFor(id, step)} minWidth={minWidth} /></div>
            <div className="mt-3 flex flex-wrap gap-3 text-[15px] text-[#57534E]">
              {legend.map((item) => (
                <span key={item.tone} className="inline-flex items-center gap-1.5">
                  <i className="inline-block h-3 w-3 rounded-full border" style={{ background: TONE_STYLES[item.tone].fill, borderColor: TONE_STYLES[item.tone].stroke }} />
                  {item.label}
                </span>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5 shadow-sm">{renderState(step)}</div>
        </div>

        <div className="flex flex-col gap-4 rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase"><Code2 className="h-4 w-4" />Python 代码同步高亮</div>
          <div className="overflow-x-auto rounded-xl bg-[#0F172A] py-3 font-mono text-[15px] leading-relaxed text-slate-200">
            {codeLines.map((line, idx) => {
              const lineNum = idx + 1;
              const active = lineNum === step.line;
              return (
                <div key={lineNum} className={`flex gap-3 border-l-[3px] px-4 py-0.5 whitespace-pre transition-colors ${active ? 'border-amber-400 bg-amber-400/20 text-white' : 'border-transparent'}`}>
                  <span className="w-7 shrink-0 select-none text-right text-slate-500">{lineNum}</span>
                  <span>{line || ' '}</span>
                </div>
              );
            })}
          </div>
          <div className="rounded-xl bg-[#F8F7F4] p-4 text-[15px] leading-relaxed text-[#57534E]">
            <div className="mb-1 flex items-center gap-2 font-bold text-[#2C2825]"><Lightbulb className="h-4 w-4 text-amber-700" />当前行解析</div>
            {step.desc}
          </div>
        </div>
      </div>
    </div>
  );
}
type TraversalMode = 'preorder' | 'inorder' | 'postorder' | 'level';
type TreePreset = 'letter' | 'numeric';

const DFS_LEGEND: Array<{ tone: NodeTone; label: string }> = [
  { tone: 'current', label: '当前访问 / 弹出' },
  { tone: 'stack', label: '栈中等待' },
  { tone: 'pointer', label: '指针 p / 栈顶窥视' },
  { tone: 'last', label: 'last_visited' },
  { tone: 'visited', label: '已访问' },
];

const BFS_LEGEND: Array<{ tone: NodeTone; label: string }> = [
  { tone: 'current', label: '当前出队' },
  { tone: 'queue', label: '队列中' },
  { tone: 'visited', label: '已访问' },
];

function getModeData(mode: TraversalMode, preset: TreePreset) {
  const isLetter = preset === 'letter';
  const tree = isLetter ? LETTER_FULL_TREE : NUMERIC_TREE;
  const minWidth = isLetter ? 560 : 620;
  if (mode === 'preorder') return { tree, steps: isLetter ? PRE_LETTER_STEPS : PRE_NUM_STEPS, code: PREORDER_CODE, minWidth };
  if (mode === 'inorder') return { tree, steps: isLetter ? IN_LETTER_STEPS : IN_NUM_STEPS, code: INORDER_CODE, minWidth };
  if (mode === 'postorder') return { tree, steps: isLetter ? POST_LETTER_STEPS : POST_NUM_STEPS, code: POSTORDER_CODE, minWidth };
  return { tree, steps: isLetter ? LEVEL_LETTER_STEPS : LEVEL_NUM_STEPS, code: LEVEL_ORDER_CODE, minWidth };
}

export const BinaryTreePreorderNote: React.FC = () => {
  const [mode, setMode] = useState<TraversalMode>('preorder');
  const [preset, setPreset] = useState<TreePreset>('letter');
  const data = getModeData(mode, preset);

  const modeTitle: Record<TraversalMode, string> = {
    preorder: '先序遍历（Preorder · 显式栈）',
    inorder: '中序遍历（Inorder · 显式栈）',
    postorder: '后序遍历（Postorder · 显式栈 + last_visited）',
    level: '层次遍历（Level Order · 先进先出队列）',
  };
  const modeSubtitle: Record<TraversalMode, string> = {
    preorder: preset === 'letter' ? '满二叉树 A(B(D,E), C(F,G))：根→左→右，最终序列 A → B → D → E → C → F → G。' : '数字搜索树：根→左→右，弹出即访问，先压右孩子再压左孩子。',
    inorder: preset === 'letter' ? '满二叉树 A(B(D,E), C(F,G))：左→根→右，最终序列 D → B → E → A → F → C → G。' : '数字搜索树：沿左链入栈，出栈访问后转向右子树。',
    postorder: preset === 'letter' ? '满二叉树 A(B(D,E), C(F,G))：左→右→根，最终序列 D → E → B → F → G → C → A。' : '数字搜索树：用 last_visited 判断右子树是否已处理完成。',
    level: preset === 'letter' ? '满二叉树 A(B(D,E), C(F,G))：按层自上而下、从左到右，最终序列 A → B → C → D → E → F → G。' : '数字搜索树：队头出队访问，左右孩子依次从队尾入队。',
  };

  return (
    <article className="space-y-10">
      <header className="border-b border-[#E8E2D9] pb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full bg-[#EFEAE1] px-3 py-1 font-medium text-[#57534E]">CH.04 · 树与图</span>
          <span className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1 font-medium text-amber-800">数据结构与算法</span>
          <span className="text-[#8C837A]">交互式笔记 · 约 12 分钟阅读</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">二叉树的四大遍历实战（先序 / 中序 / 后序 / 层序）</h1>
        <p className="mt-3 text-base leading-relaxed text-[#645D57]">
          在同一棵经典满二叉树 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono text-[15px]">A(B(D,E), C(F,G))</code> 上，逐行拆解<strong className="text-[#2C2825]">先序、中序、后序、层序</strong>四种遍历的非递归实现：DFS 三兄弟依赖显式栈回溯，BFS 层序依赖 FIFO 队列逐层扩散。
        </p>
      </header>

      <section className="space-y-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">先序 Preorder</div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]"><strong>根 → 左 → 右</strong>。显式栈弹出即访问；为保证左子树先出栈，必须<strong>先压右孩子，再压左孩子</strong>。</p>
          </div>
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">中序 / 后序</div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]"><strong>中序（左根右）</strong>沿左链入栈，出栈才访问再转右；<strong>后序（左右根）</strong>需 <code className="rounded bg-[#EFEAE1] px-1 font-mono">last_visited</code> 判断右子树是否已处理，避免重复入栈。</p>
          </div>
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">层序 Level Order</div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]"><strong>按层从左到右</strong>。FIFO 队列：左侧 <code className="rounded bg-[#EFEAE1] px-1 font-mono">popleft()</code> 出队访问，右侧 <code className="rounded bg-[#EFEAE1] px-1 font-mono">append()</code> 入队左右孩子。</p>
          </div>
        </div>
      </section>
      <section className="space-y-5">
        <div className="flex items-center gap-3 border-t border-[#E8E2D9] pt-8">
          <span className="rounded-lg border border-[#E6DFD3] bg-white px-3 py-1.5 font-mono text-sm font-bold text-amber-800">LAB</span>
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">二叉树遍历交互实验室</h2>
        </div>
        <p className="text-[15px] leading-relaxed text-[#57534E]">
          默认使用经典满二叉树 <strong className="text-[#2C2825]">A(B(D, E), C(F, G))</strong>，也可切换到数字搜索树。四种模式均支持上一步 / 下一步 / 自动播放 / 重置，右侧 Python 代码行同步高亮。
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <SubTabs<TraversalMode>
            value={mode}
            onChange={setMode}
            options={[
              { value: 'preorder', label: '先序遍历 Preorder' },
              { value: 'inorder', label: '中序遍历 Inorder' },
              { value: 'postorder', label: '后序遍历 Postorder' },
              { value: 'level', label: '层序遍历 Level Order' },
            ]}
          />
          <div className="ml-auto flex items-center gap-2">
            <span className="text-[15px] font-semibold text-[#78716C]">示例树：</span>
            <button type="button" onClick={() => setPreset('letter')} className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${preset === 'letter' ? 'bg-[#2C2825] text-[#FAF8F5]' : 'border border-[#D8D0C5] bg-white text-[#57534E] hover:bg-[#F3EFE8]'}`}>字母满二叉树</button>
            <button type="button" onClick={() => setPreset('numeric')} className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${preset === 'numeric' ? 'bg-[#2C2825] text-[#FAF8F5]' : 'border border-[#D8D0C5] bg-white text-[#57534E] hover:bg-[#F3EFE8]'}`}>数字搜索树</button>
          </div>
        </div>

        <AlgorithmLab
          title={modeTitle[mode]}
          subtitle={modeSubtitle[mode]}
          steps={data.steps}
          codeLines={data.code}
          tree={data.tree}
          minWidth={data.minWidth}
          legend={mode === 'level' ? BFS_LEGEND : DFS_LEGEND}
          toneFor={(id, step) => {
            if (step.current === id) return 'current';
            if (mode === 'level') {
              if (step.queue.includes(id)) return 'queue';
            } else {
              if (step.node === id) return 'pointer';
              if (step.p === id && step.current !== id) return 'pointer';
              if (step.lastVisited === id) return 'last';
              if (step.stack.includes(id)) return 'stack';
            }
            if (step.visited.includes(id)) return 'visited';
            return 'idle';
          }}
          renderState={(step) => {
            if (mode === 'preorder') return <StackPanel step={step} resultLabel="先序输出：根→左→右" />;
            if (mode === 'inorder') return <InorderPanel step={step} />;
            if (mode === 'postorder') return <PostorderPanel step={step} />;
            return <QueuePanel step={step} />;
          }}
        />
      </section>

      <section className="space-y-5">
        <div className="flex items-center gap-3 border-t border-[#E8E2D9] pt-8">
          <span className="rounded-lg border border-[#E6DFD3] bg-white px-3 py-1.5 font-mono text-sm font-bold text-amber-800">VS</span>
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">四大遍历核心规则对比</h2>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5 shadow-sm">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">先序 Preorder</div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]"><strong>根 → 左 → 右</strong>。DFS 栈实现：<strong>弹出即访问</strong>，再<strong>先压右、后压左</strong>，保证左子树位于栈顶优先处理。</p>
          </div>
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5 shadow-sm">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">中序 Inorder</div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]"><strong>左 → 根 → 右</strong>。DFS 栈实现：沿左链一路入栈，<strong>出栈时才访问</strong>根节点，随后转向 <code className="rounded bg-[#EFEAE1] px-1 font-mono">p.right</code>。</p>
          </div>
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5 shadow-sm">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">后序 Postorder</div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]"><strong>左 → 右 → 根</strong>。DFS 栈实现：节点会<strong>两次经过栈顶</strong>，需用 <code className="rounded bg-[#EFEAE1] px-1 font-mono">last_visited</code> 判断右子树是否已处理，防止重复进入。</p>
          </div>
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5 shadow-sm">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">层序 Level Order</div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]"><strong>逐层从左到右</strong>。BFS 队列实现：<strong>FIFO</strong> 保证层级顺序，左侧队头出队访问，右侧队尾依次入队左右孩子。</p>
          </div>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5">
          <p className="text-[15px] leading-relaxed text-[#57534E]">
            <strong className="text-[#2C2825]">一句话总结：</strong>DFS（先序/中序/后序）依赖<strong>栈（LIFO）</strong>实现回溯，差异在于“何时访问根”；BFS（层序）依赖<strong>队列（FIFO）</strong>实现逐层扩散。
          </p>
        </div>
      </section>
    </article>
  );
};

export default BinaryTreePreorderNote;
