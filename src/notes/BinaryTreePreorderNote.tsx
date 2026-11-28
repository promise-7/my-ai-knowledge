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
  pairs: Array<{ id: NodeId; depth: number }>;
  queue: NodeId[];
  result: NodeId[];
  current: NodeId | null;
  node: NodeId | null;
  p: NodeId | null;
  lastVisited: NodeId | null;
  visited: NodeId[];
  levelSize: number | null;
  remaining: number | null;
  height: number;
  depths: Record<NodeId, number>;
  maxDepth: number;
  highlightLevel: number | null;
  done: boolean;
}

type NodeTone = 'idle' | 'stack' | 'queue' | 'current' | 'visited' | 'pointer' | 'last' | 'level';

const NUMERIC_TREE: TreeMap = {
  '50': { id: '50', x: 300, y: 40, depth: 1, left: '30', right: '70' },
  '30': { id: '30', x: 160, y: 120, depth: 2, left: '20', right: '40' },
  '70': { id: '70', x: 440, y: 120, depth: 2, left: '60', right: '80' },
  '20': { id: '20', x: 90, y: 200, depth: 3, left: '10', right: '25' },
  '40': { id: '40', x: 230, y: 200, depth: 3 },
  '60': { id: '60', x: 370, y: 200, depth: 3 },
  '80': { id: '80', x: 510, y: 200, depth: 3, left: '75', right: '90' },
  '10': { id: '10', x: 50, y: 280, depth: 4 },
  '25': { id: '25', x: 130, y: 280, depth: 4 },
  '75': { id: '75', x: 470, y: 280, depth: 4 },
  '90': { id: '90', x: 550, y: 280, depth: 4 },
};

const LETTER_FULL_TREE: TreeMap = {
  A: { id: 'A', x: 210, y: 40, depth: 1, left: 'B', right: 'C' },
  B: { id: 'B', x: 110, y: 120, depth: 2, left: 'D', right: 'E' },
  C: { id: 'C', x: 310, y: 120, depth: 2, left: 'F', right: 'G' },
  D: { id: 'D', x: 60, y: 200, depth: 3 },
  E: { id: 'E', x: 160, y: 200, depth: 3 },
  F: { id: 'F', x: 260, y: 200, depth: 3 },
  G: { id: 'G', x: 360, y: 200, depth: 3 },
};

const LETTER_BFS_TREE: TreeMap = {
  A: { id: 'A', x: 210, y: 40, depth: 1, left: 'B', right: 'C' },
  B: { id: 'B', x: 110, y: 120, depth: 2, left: 'D' },
  C: { id: 'C', x: 310, y: 120, depth: 2, left: 'F', right: 'G' },
  D: { id: 'D', x: 60, y: 200, depth: 3 },
  F: { id: 'F', x: 260, y: 200, depth: 3 },
  G: { id: 'G', x: 360, y: 200, depth: 3 },
};

const PREORDER_CODE: string[] = [
  'def preorder_iterative(root):',
  '    if root is None:',
  '        return []',
  '    stack = [root]',
  '    result = []',
  '    while stack:',
  '        node = stack.pop()',
  '        result.append(node.val)',
  '        if node.right is not None:',
  '            stack.append(node.right)',
  '        if node.left is not None:',
  '            stack.append(node.left)',
  '    return result',
];

const POSTORDER_CODE: string[] = [
  'def postorder(root):',
  '    stack = []',
  '    result = []',
  '    p = root',
  '    last_visited = None',
  '',
  '    while p is not None or stack:',
  '        if p is not None:',
  '            # 沿左侧入栈',
  '            stack.append(p)',
  '            p = p.left',
  '        else:',
  '            # 查看栈顶，暂不弹出',
  '            node = stack[-1]',
  '            # 右子树存在且尚未处理完成',
  '            if (node.right is not None',
  '                    and last_visited is not node.right):',
  '                p = node.right',
  '            else:',
  '                # 右子树为空或已处理完成',
  '                stack.pop()',
  '                result.append(node.data)',
  '                last_visited = node',
  '    return result',
];

const INORDER_CODE: string[] = [
  'def inorder(root):',
  '    stack = []',
  '    result = []',
  '    p = root',
  '',
  '    while p is not None or stack:',
  '        # ① 沿左侧一直入栈',
  '        while p is not None:',
  '            stack.append(p)',
  '            p = p.left',
  '',
  '        # ② 弹出栈顶并访问',
  '        p = stack.pop()',
  '        result.append(p.val)',
  '',
  '        # ③ 转向右子树',
  '        p = p.right',
  '',
  '    return result',
];

const LEVEL_ORDER_CODE: string[] = [
  'from collections import deque',
  '',
  'def level_order(root):',
  '    if root is None:',
  '        return',
  '    queue = deque([root])          # 根节点入队',
  '    while queue:',
  '        node = queue.popleft()     # 队头节点出队',
  '        print(node.data, end=" ")  # 访问节点',
  '        if node.left is not None:',
  '            queue.append(node.left)   # 左孩子入队',
  '        if node.right is not None:',
  '            queue.append(node.right)  # 右孩子入队',
];

const HEIGHT_CODE: string[] = [
  'from collections import deque',
  '',
  'def height_bfs(root):',
  '    if root is None:',
  '        return 0',
  '    queue = deque([root])',
  '    height = 0',
  '    while queue:',
  '        level_size = len(queue)',
  '        for _ in range(level_size):',
  '            node = queue.popleft()',
  '            if node.left is not None:',
  '                queue.append(node.left)',
  '            if node.right is not None:',
  '                queue.append(node.right)',
  '        height += 1',
  '    return height',
];

const DEPTH_CODE: string[] = [
  'def depths_stack(root):',
  '    if root is None:',
  '        return {}',
  '    depths = {}',
  '    stack = [(root, 1)]',
  '    while stack:',
  '        node, depth = stack.pop()',
  '        depths[node.val] = depth',
  '        if node.right is not None:',
  '            stack.append((node.right, depth + 1))',
  '        if node.left is not None:',
  '            stack.append((node.left, depth + 1))',
  '    return depths',
];

const TONE_STYLES: Record<NodeTone, { fill: string; stroke: string; text: string }> = {
  idle: { fill: '#F1EDE6', stroke: '#C9BFB2', text: '#3F3A36' },
  stack: { fill: '#DBE7F3', stroke: '#7C9CBF', text: '#233B55' },
  queue: { fill: '#F4E3C8', stroke: '#C89B5A', text: '#5A3E18' },
  current: { fill: '#C2741F', stroke: '#E8A44B', text: '#FFFFFF' },
  visited: { fill: '#DCE9DD', stroke: '#8CAE8F', text: '#2F4A33' },
  pointer: { fill: '#E8DDF0', stroke: '#A88BBE', text: '#422F52' },
  last: { fill: '#E7D9D2', stroke: '#B98D7A', text: '#523126' },
  level: { fill: '#FDF0D5', stroke: '#D9A441', text: '#614712' },
};

const makeStep = (line: number, desc: string, extra: Partial<Step> = {}): Step => ({
  line,
  desc,
  stack: [],
  pairs: [],
  queue: [],
  result: [],
  current: null,
  node: null,
  p: null,
  lastVisited: null,
  visited: [],
  levelSize: null,
  remaining: null,
  height: 0,
  depths: {},
  maxDepth: 0,
  highlightLevel: null,
  done: false,
  ...extra,
});

function generatePreorderSteps(tree: TreeMap, rootId: NodeId): Step[] {
  const steps: Step[] = [];
  const stack: NodeId[] = [];
  const result: NodeId[] = [];
  const visited: NodeId[] = [];

  steps.push(makeStep(1, '准备开始先序非递归遍历：访问顺序是根 → 左 → 右。'));

  stack.push(rootId);
  steps.push(makeStep(4, `初始化：把根节点 ${rootId} 压入栈，stack = [${stack.join(', ')}]。`, { stack: [...stack] }));

  while (stack.length > 0) {
    const id = stack.pop() as NodeId;
    steps.push(makeStep(7, `stack.pop() 弹出 ${id}，准备访问它。`, { stack: [...stack], current: id, visited: [...visited] }));

    result.push(id);
    visited.push(id);
    steps.push(makeStep(8, `访问 ${id}，result = [${result.join(', ')}]。`, {
      stack: [...stack],
      current: id,
      result: [...result],
      visited: [...visited],
    }));

    const right = tree[id].right;
    if (right) {
      stack.push(right);
      steps.push(makeStep(10, `节点 ${id} 有右孩子 ${right}：必须先压右孩子。stack = [${stack.join(', ')}]。`, {
        stack: [...stack],
        result: [...result],
        visited: [...visited],
      }));
    } else {
      steps.push(makeStep(9, `节点 ${id} 没有右孩子，跳过压栈。`, {
        stack: [...stack],
        result: [...result],
        visited: [...visited],
      }));
    }

    const left = tree[id].left;
    if (left) {
      stack.push(left);
      steps.push(makeStep(12, `节点 ${id} 有左孩子 ${left}：再压左孩子，使它位于栈顶。stack = [${stack.join(', ')}]。`, {
        stack: [...stack],
        result: [...result],
        visited: [...visited],
      }));
    } else {
      steps.push(makeStep(11, `节点 ${id} 没有左孩子，跳过压栈。stack = [${stack.join(', ')}]。`, {
        stack: [...stack],
        result: [...result],
        visited: [...visited],
      }));
    }
  }

  steps.push(makeStep(13, `栈已清空，遍历结束。先序序列：${result.join(' → ')}。`, {
    result: [...result],
    visited: [...visited],
    done: true,
  }));

  return steps;
}

function generatePostorderSteps(tree: TreeMap, rootId: NodeId): Step[] {
  const steps: Step[] = [];
  const stack: NodeId[] = [];
  const result: NodeId[] = [];
  let p: NodeId | null = rootId;
  let lastVisited: NodeId | null = null;
  let node: NodeId | null = null;

  steps.push(makeStep(1, '准备开始后序非递归遍历：访问顺序是左 → 右 → 根。', { p, stack: [...stack], result: [...result] }));
  steps.push(makeStep(2, 'stack = []，初始化空栈。', { p, stack: [...stack], result: [...result] }));
  steps.push(makeStep(3, 'result = []，初始化访问序列。', { p, stack: [...stack], result: [...result] }));
  steps.push(makeStep(4, `p = root，当前指针指向 ${rootId}。`, { p, stack: [...stack], result: [...result] }));
  steps.push(makeStep(5, 'last_visited = None，还没有访问过任何节点。', { p, stack: [...stack], result: [...result], lastVisited }));

  while (p !== null || stack.length > 0) {
    steps.push(makeStep(7, `while 条件成立：p = ${p ?? 'None'}，stack 有 ${stack.length} 个节点。`, {
      p,
      stack: [...stack],
      result: [...result],
      node,
      lastVisited,
    }));

    if (p !== null) {
      const cur: NodeId = p;
      steps.push(makeStep(8, `p 不为空，沿左侧深入：当前 p = ${cur}。`, {
        p: cur,
        current: cur,
        stack: [...stack],
        result: [...result],
        node,
        lastVisited,
      }));

      stack.push(cur);
      steps.push(makeStep(10, `把 ${cur} 压入栈，stack = [${stack.join(', ')}]。`, {
        p: cur,
        current: cur,
        stack: [...stack],
        result: [...result],
        node,
        lastVisited,
      }));

      p = tree[cur].left ?? null;
      steps.push(makeStep(11, `p = ${cur}.left = ${p ?? 'None'}，继续向左链下降。`, {
        p,
        stack: [...stack],
        result: [...result],
        node,
        lastVisited,
      }));
    } else {
      steps.push(makeStep(12, 'p 为空，转为查看栈顶节点，暂时不要弹出。', {
        p,
        stack: [...stack],
        result: [...result],
        node,
        lastVisited,
      }));

      node = stack[stack.length - 1];
      steps.push(makeStep(14, `node = stack[-1] = ${node}，先窥视栈顶。`, {
        p,
        stack: [...stack],
        result: [...result],
        node,
        lastVisited,
      }));

      const right = tree[node].right ?? null;
      steps.push(makeStep(16, right ? `检查 node.right：${node} 的右孩子是 ${right}。` : `检查 node.right：${node} 没有右孩子。`, {
        p,
        stack: [...stack],
        result: [...result],
        node,
        lastVisited,
      }));

      if (right !== null && lastVisited !== right) {
        steps.push(makeStep(17, `last_visited = ${lastVisited ?? 'None'}，不等于 ${right}，说明右子树尚未处理。`, {
          p,
          stack: [...stack],
          result: [...result],
          node,
          lastVisited,
        }));

        p = right;
        steps.push(makeStep(18, `p = node.right = ${right}，转向右子树。`, {
          p,
          stack: [...stack],
          result: [...result],
          node,
          lastVisited,
        }));
      } else {
        steps.push(makeStep(19, right === null ? `${node} 的右子树为空，可以弹出访问。` : `${right} 已处理完成，可以弹出 ${node}。`, {
          p,
          stack: [...stack],
          result: [...result],
          node,
          lastVisited,
        }));

        stack.pop();
        steps.push(makeStep(21, `stack.pop() 弹出 ${node}，stack = [${stack.join(', ')}]。`, {
          p,
          stack: [...stack],
          result: [...result],
          node,
          lastVisited,
        }));

        result.push(node);
        steps.push(makeStep(22, `result.append(${node})，访问序列变为 [${result.join(', ')}]。`, {
          p,
          stack: [...stack],
          result: [...result],
          node,
          lastVisited,
        }));

        lastVisited = node;
        steps.push(makeStep(23, `last_visited = ${lastVisited}，标记 ${node} 已处理完成。`, {
          p,
          stack: [...stack],
          result: [...result],
          node,
          lastVisited,
        }));
      }
    }
  }

  steps.push(makeStep(24, `栈与指针都结束，后序序列：${result.join(' → ')}。`, {
    stack: [...stack],
    result: [...result],
    visited: [...result],
    lastVisited,
    done: true,
  }));

  return steps;
}

function generateInorderSteps(tree: TreeMap, rootId: NodeId): Step[] {
  const steps: Step[] = [];
  const stack: NodeId[] = [];
  const result: NodeId[] = [];
  const visited: NodeId[] = [];
  let p: NodeId | null = rootId;

  steps.push(makeStep(1, '准备开始中序非递归遍历：访问顺序是左 → 根 → 右。', { p, stack: [...stack], result: [...result] }));
  steps.push(makeStep(2, 'stack = []，初始化空栈。', { p, stack: [...stack], result: [...result] }));
  steps.push(makeStep(3, 'result = []，初始化访问序列。', { p, stack: [...stack], result: [...result] }));
  steps.push(makeStep(4, `p = root，当前指针指向 ${rootId}。`, { p, stack: [...stack], result: [...result] }));

  while (p !== null || stack.length > 0) {
    steps.push(makeStep(6, `while 条件成立：p = ${p ?? 'None'}，stack 有 ${stack.length} 个节点。`, {
      p,
      current: p,
      stack: [...stack],
      result: [...result],
      visited: [...visited],
    }));

    if (p !== null) {
      const cur: NodeId = p;
      steps.push(makeStep(7, '① 沿左侧一直入栈：先把左链上的节点全部压栈。', {
        p: cur,
        current: cur,
        stack: [...stack],
        result: [...result],
        visited: [...visited],
      }));
      steps.push(makeStep(8, `内层 while p is not None：当前 p = ${cur}，继续向左。`, {
        p: cur,
        current: cur,
        stack: [...stack],
        result: [...result],
        visited: [...visited],
      }));

      stack.push(cur);
      steps.push(makeStep(9, `stack.append(${cur})，stack = [${stack.join(', ')}]。`, {
        p: cur,
        current: cur,
        stack: [...stack],
        result: [...result],
        visited: [...visited],
      }));

      p = tree[cur].left ?? null;
      steps.push(makeStep(10, `p = ${cur}.left = ${p ?? 'None'}。`, {
        p,
        current: p,
        stack: [...stack],
        result: [...result],
        visited: [...visited],
      }));
      continue;
    }

    steps.push(makeStep(8, '内层 while 条件不成立：p 为空，退出左链入栈。', {
      p,
      stack: [...stack],
      result: [...result],
      visited: [...visited],
    }));
    steps.push(makeStep(12, '② 弹出栈顶并访问：左子树已经处理完毕。', {
      p,
      stack: [...stack],
      result: [...result],
      visited: [...visited],
    }));

    const popped = stack.pop() as NodeId;
    p = popped;
    steps.push(makeStep(13, `p = stack.pop() = ${popped}，stack = [${stack.join(', ')}]。`, {
      p,
      current: popped,
      stack: [...stack],
      result: [...result],
      visited: [...visited],
    }));

    result.push(popped);
    visited.push(popped);
    steps.push(makeStep(14, `访问 ${popped}，result = [${result.join(', ')}]。`, {
      p,
      current: popped,
      stack: [...stack],
      result: [...result],
      visited: [...visited],
    }));

    steps.push(makeStep(16, '③ 转向右子树：根节点访问后立刻处理右子树。', {
      p,
      current: popped,
      stack: [...stack],
      result: [...result],
      visited: [...visited],
    }));

    p = tree[popped].right ?? null;
    steps.push(makeStep(17, `p = ${popped}.right = ${p ?? 'None'}。`, {
      p,
      current: p,
      stack: [...stack],
      result: [...result],
      visited: [...visited],
    }));
  }

  steps.push(makeStep(19, `栈空且 p 为空，中序序列：${result.join(' → ')}。`, {
    stack: [...stack],
    result: [...result],
    visited: [...result],
    done: true,
  }));

  return steps;
}

function generateLevelOrderSteps(tree: TreeMap, rootId: NodeId): Step[] {
  const steps: Step[] = [];
  const queue: NodeId[] = [rootId];
  const result: NodeId[] = [];

  steps.push(makeStep(1, '从 collections 导入 deque，用双端队列承载 BFS 的 FIFO 顺序。'));
  steps.push(makeStep(3, `准备层序遍历，根节点是 ${rootId}。`));
  steps.push(makeStep(4, `root = ${rootId}，不为空，继续执行。`, { queue: [...queue] }));
  steps.push(makeStep(6, `queue = deque([${rootId}])：根节点从队尾入队。`, { queue: [...queue] }));

  while (queue.length > 0) {
    steps.push(makeStep(7, `while queue：队列还有 ${queue.length} 个节点。`, { queue: [...queue], result: [...result] }));

    const id = queue.shift() as NodeId;
    steps.push(makeStep(8, `queue.popleft() 从左侧队头弹出 ${id}。`, {
      queue: [...queue],
      current: id,
      result: [...result],
      visited: [...result],
    }));

    result.push(id);
    steps.push(makeStep(9, `访问 ${id}，result = [${result.join(', ')}]。`, {
      queue: [...queue],
      current: id,
      result: [...result],
      visited: [...result],
    }));

    const left = tree[id].left;
    if (left) {
      steps.push(makeStep(10, `检查左孩子：${id} 的左孩子是 ${left}。`, {
        queue: [...queue],
        current: id,
        result: [...result],
        visited: [...result],
      }));
      queue.push(left);
      steps.push(makeStep(11, `左孩子 ${left} 从右侧队尾入队。queue = [${queue.join(', ')}]。`, {
        queue: [...queue],
        current: id,
        result: [...result],
        visited: [...result],
      }));
    } else {
      steps.push(makeStep(10, `检查左孩子：${id} 没有左孩子。`, {
        queue: [...queue],
        current: id,
        result: [...result],
        visited: [...result],
      }));
    }

    const right = tree[id].right;
    if (right) {
      steps.push(makeStep(12, `检查右孩子：${id} 的右孩子是 ${right}。`, {
        queue: [...queue],
        current: id,
        result: [...result],
        visited: [...result],
      }));
      queue.push(right);
      steps.push(makeStep(13, `右孩子 ${right} 从右侧队尾入队。queue = [${queue.join(', ')}]。`, {
        queue: [...queue],
        current: id,
        result: [...result],
        visited: [...result],
      }));
    } else {
      steps.push(makeStep(12, `检查右孩子：${id} 没有右孩子。`, {
        queue: [...queue],
        current: id,
        result: [...result],
        visited: [...result],
      }));
    }
  }

  steps.push(makeStep(7, `queue 已空，层序遍历结束：${result.join(' → ')}。`, {
    queue: [...queue],
    result: [...result],
    visited: [...result],
    done: true,
  }));

  return steps;
}

function generateHeightSteps(tree: TreeMap, rootId: NodeId): Step[] {
  const steps: Step[] = [];
  const queue: NodeId[] = [rootId];
  const visited: NodeId[] = [];
  let height = 0;
  let level = 1;

  steps.push(makeStep(1, '从 collections 导入 deque，用队列按层推进。'));
  steps.push(makeStep(3, `准备计算以 ${rootId} 为根的树高。`));
  steps.push(makeStep(4, `root = ${rootId}，不为空，树高至少不是 0。`, { queue: [...queue] }));
  steps.push(makeStep(6, `queue = deque([${rootId}])：根节点单独入队。`, { queue: [...queue] }));
  steps.push(makeStep(7, 'height = 0，开始逐层累加。', { queue: [...queue], height }));

  while (queue.length > 0) {
    const levelSize = queue.length;
    steps.push(makeStep(8, `进入第 ${level} 轮：当前队列里正好是本层的 ${levelSize} 个节点。`, {
      queue: [...queue],
      levelSize,
      height,
      highlightLevel: level,
      visited: [...visited],
    }));
    steps.push(makeStep(9, `level_size = len(queue) = ${levelSize}，必须在处理前锁定。`, {
      queue: [...queue],
      levelSize,
      remaining: levelSize,
      height,
      highlightLevel: level,
      visited: [...visited],
    }));
    steps.push(makeStep(10, `for _ in range(${levelSize})：本轮只处理这 ${levelSize} 个节点。`, {
      queue: [...queue],
      levelSize,
      remaining: levelSize,
      height,
      highlightLevel: level,
      visited: [...visited],
    }));

    let remaining = levelSize;
    for (let i = 0; i < levelSize; i += 1) {
      const id = queue.shift() as NodeId;
      remaining -= 1;
      steps.push(makeStep(11, `第 ${level} 层出队 ${id}，本层还剩 ${remaining} 个固定名额。`, {
        queue: [...queue],
        current: id,
        levelSize,
        remaining,
        height,
        highlightLevel: level,
        visited: [...visited],
      }));

      visited.push(id);
      const left = tree[id].left;
      if (left) {
        queue.push(left);
        steps.push(makeStep(13, `左孩子 ${left} 入队，但它属于下一层，不会混入本轮。`, {
          queue: [...queue],
          current: id,
          levelSize,
          remaining,
          height,
          highlightLevel: level,
          visited: [...visited],
        }));
      } else {
        steps.push(makeStep(12, `节点 ${id} 没有左孩子。`, {
          queue: [...queue],
          current: id,
          levelSize,
          remaining,
          height,
          highlightLevel: level,
          visited: [...visited],
        }));
      }

      const right = tree[id].right;
      if (right) {
        queue.push(right);
        steps.push(makeStep(15, `右孩子 ${right} 入队，同样留给下一轮处理。`, {
          queue: [...queue],
          current: id,
          levelSize,
          remaining,
          height,
          highlightLevel: level,
          visited: [...visited],
        }));
      } else {
        steps.push(makeStep(14, `节点 ${id} 没有右孩子。`, {
          queue: [...queue],
          current: id,
          levelSize,
          remaining,
          height,
          highlightLevel: level,
          visited: [...visited],
        }));
      }
    }

    height += 1;
    steps.push(makeStep(16, `第 ${level} 层的 ${levelSize} 个节点处理完毕，height = ${height}。`, {
      queue: [...queue],
      levelSize,
      remaining: 0,
      height,
      highlightLevel: level,
      visited: [...visited],
    }));
    level += 1;
  }

  steps.push(makeStep(17, `queue 为空，返回树高 ${height}。`, {
    queue: [...queue],
    height,
    visited: [...visited],
    done: true,
  }));

  return steps;
}

function generateDepthSteps(tree: TreeMap, rootId: NodeId): Step[] {
  const steps: Step[] = [];
  const pairs: Array<{ id: NodeId; depth: number }> = [{ id: rootId, depth: 1 }];
  const depths: Record<NodeId, number> = {};
  let maxDepth = 0;

  steps.push(makeStep(1, '准备用显式栈同时保存节点与它的深度。'));
  steps.push(makeStep(2, `root = ${rootId}，不为空，继续执行。`));
  steps.push(makeStep(4, 'depths = {}，用字典记录每个节点的深度。'));
  steps.push(makeStep(5, `stack = [(${rootId}, 1)]：根节点深度为 1。`, { pairs: [...pairs] }));

  while (pairs.length > 0) {
    steps.push(makeStep(6, `while stack：还有 ${pairs.length} 个待处理节点。`, {
      pairs: [...pairs],
      depths: { ...depths },
      maxDepth,
    }));

    const item = pairs.pop() as { id: NodeId; depth: number };
    steps.push(makeStep(7, `stack.pop() 取出 (${item.id}, ${item.depth})。`, {
      pairs: [...pairs],
      depths: { ...depths },
      current: item.id,
      maxDepth,
      highlightLevel: item.depth,
    }));

    depths[item.id] = item.depth;
    maxDepth = Math.max(maxDepth, item.depth);
    steps.push(makeStep(8, `depths[${item.id}] = ${item.depth}，当前最大深度 ${maxDepth}。`, {
      pairs: [...pairs],
      depths: { ...depths },
      current: item.id,
      maxDepth,
      highlightLevel: item.depth,
    }));

    const right = tree[item.id].right;
    if (right) {
      steps.push(makeStep(9, `检查右孩子：${item.id} 的右孩子是 ${right}。`, {
        pairs: [...pairs],
        depths: { ...depths },
        current: item.id,
        maxDepth,
        highlightLevel: item.depth,
      }));
      pairs.push({ id: right, depth: item.depth + 1 });
      steps.push(makeStep(10, `右孩子 ${right} 入栈，深度为 ${item.depth + 1}。`, {
        pairs: [...pairs],
        depths: { ...depths },
        current: item.id,
        maxDepth,
        highlightLevel: item.depth,
      }));
    } else {
      steps.push(makeStep(9, `检查右孩子：${item.id} 没有右孩子。`, {
        pairs: [...pairs],
        depths: { ...depths },
        current: item.id,
        maxDepth,
        highlightLevel: item.depth,
      }));
    }

    const left = tree[item.id].left;
    if (left) {
      steps.push(makeStep(11, `检查左孩子：${item.id} 的左孩子是 ${left}。`, {
        pairs: [...pairs],
        depths: { ...depths },
        current: item.id,
        maxDepth,
        highlightLevel: item.depth,
      }));
      pairs.push({ id: left, depth: item.depth + 1 });
      steps.push(makeStep(12, `左孩子 ${left} 入栈，深度为 ${item.depth + 1}。`, {
        pairs: [...pairs],
        depths: { ...depths },
        current: item.id,
        maxDepth,
        highlightLevel: item.depth,
      }));
    } else {
      steps.push(makeStep(11, `检查左孩子：${item.id} 没有左孩子。`, {
        pairs: [...pairs],
        depths: { ...depths },
        current: item.id,
        maxDepth,
        highlightLevel: item.depth,
      }));
    }
  }

  steps.push(makeStep(13, `栈已清空，最大深度为 ${maxDepth}，所有节点深度已写入 depths。`, {
    pairs: [...pairs],
    depths: { ...depths },
    maxDepth,
    done: true,
  }));

  return steps;
}

const PREORDER_STEPS = generatePreorderSteps(NUMERIC_TREE, '50');
const INORDER_STEPS = generateInorderSteps(LETTER_FULL_TREE, 'A');
const POSTORDER_STEPS = generatePostorderSteps(LETTER_FULL_TREE, 'A');
const BFS_NUMERIC_STEPS = generateLevelOrderSteps(NUMERIC_TREE, '50');
const BFS_LETTER_STEPS = generateLevelOrderSteps(LETTER_BFS_TREE, 'A');
const HEIGHT_STEPS = generateHeightSteps(NUMERIC_TREE, '50');
const DEPTH_STEPS = generateDepthSteps(NUMERIC_TREE, '50');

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

function ModuleTitle({ number, children }: { number: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 border-t border-[#E8E2D9] pt-8">
      <span className="rounded-lg border border-[#E6DFD3] bg-white px-3 py-1.5 font-mono text-sm font-bold text-amber-800">
        {number}
      </span>
      <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">{children}</h2>
    </div>
  );
}

function TreeView({
  tree,
  toneFor,
  showDepth,
  minWidth,
}: {
  tree: TreeMap;
  toneFor: (id: NodeId) => NodeTone;
  showDepth?: boolean;
  minWidth: number;
}) {
  const nodes = useMemo(() => Object.values(tree).sort((a, b) => a.depth - b.depth || a.x - b.x), [tree]);
  const edges = useMemo(
    () =>
      nodes.flatMap((node) =>
        ([node.left, node.right]
          .filter((id): id is NodeId => Boolean(id))
          .map((id) => ({ from: node, to: tree[id] })))
      ),
    [nodes, tree]
  );
  const maxX = Math.max(...nodes.map((node) => node.x)) + 60;
  const maxY = Math.max(...nodes.map((node) => node.y)) + 55;

  return (
    <div className="overflow-x-auto rounded-xl bg-[#F8F7F4] p-3">
      <svg viewBox={`0 0 ${maxX} ${maxY}`} className="w-full" style={{ minWidth }}>
        {edges.map(({ from, to }) => (
          <line
            key={`${from.id}-${to.id}`}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            stroke="#CBC2B6"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        ))}
        {nodes.map((node) => {
          const tone = toneFor(node.id);
          const style = TONE_STYLES[tone];
          return (
            <g key={node.id}>
              {tone === 'current' && (
                <circle
                  cx={node.x}
                  cy={node.y}
                  r="28"
                  fill="none"
                  stroke="#E9B85F"
                  strokeWidth="3"
                  strokeDasharray="5 4"
                />
              )}
              <circle
                cx={node.x}
                cy={node.y}
                r="22"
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
                {node.id}
              </text>
              {showDepth && (
                <text
                  x={node.x + 25}
                  y={node.y - 16}
                  textAnchor="middle"
                  fill="#8C837A"
                  fontSize="13"
                  fontFamily="Consolas, monospace"
                >
                  d{node.depth}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function Chip({
  children,
  tone = 'plain',
}: {
  children: React.ReactNode;
  tone?: 'plain' | 'amber' | 'blue' | 'green' | 'purple';
}) {
  const styles: Record<'plain' | 'amber' | 'blue' | 'green' | 'purple', string> = {
    plain: 'border-[#E6DFD3] bg-[#FDFBF7] text-[#3F3A36]',
    amber: 'border-amber-300 bg-amber-50 text-amber-900',
    blue: 'border-blue-300 bg-blue-50 text-blue-900',
    green: 'border-emerald-300 bg-emerald-50 text-emerald-900',
    purple: 'border-purple-300 bg-purple-50 text-purple-900',
  };
  return (
    <span className={`inline-flex min-w-11 items-center justify-center rounded-lg border px-2.5 py-1.5 font-mono text-[15px] font-bold ${styles[tone]}`}>
      {children}
    </span>
  );
}

function StateBox({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-[#E6DFD3] bg-[#FDFBF7] p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="text-sm font-bold text-[#2C2825]">{title}</div>
        {note && <div className="text-[15px] text-[#78716C]">{note}</div>}
      </div>
      <div className="mt-3 flex min-h-[64px] flex-wrap items-center gap-2">{children}</div>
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
  showDepth,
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
  showDepth?: boolean;
  minWidth: number;
  legend: Array<{ tone: NodeTone; label: string }>;
  renderState: (step: Step) => React.ReactNode;
}) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const indexRef = useRef(0);
  const runRef = useRef(0);

  const jumpTo = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(next, steps.length - 1));
      indexRef.current = clamped;
      setIndex(clamped);
    },
    [steps.length]
  );

  const stopPlay = useCallback(() => {
    runRef.current += 1;
    setPlaying(false);
  }, []);

  useEffect(() => {
    stopPlay();
    jumpTo(0);
  }, [steps, stopPlay, jumpTo]);

  useEffect(() => {
    if (!playing) return;
    const run = runRef.current;
    const timer = window.setInterval(() => {
      if (runRef.current !== run) return;
      if (indexRef.current >= steps.length - 1) {
        setPlaying(false);
        return;
      }
      jumpTo(indexRef.current + 1);
    }, 900);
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
          <span className="rounded-lg border border-[#E6DFD3] bg-white px-3 py-1.5 text-sm font-semibold text-[#57534E]">
            步骤 {index + 1} / {steps.length}
          </span>
          <button
            type="button"
            onClick={() => {
              stopPlay();
              jumpTo(indexRef.current - 1);
            }}
            disabled={index === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E6DFD3] bg-white px-3 py-1.5 text-sm font-semibold text-[#3F3A36] transition hover:bg-[#F3EFE8] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ChevronLeft className="h-4 w-4" />
            上一步
          </button>
          <button
            type="button"
            onClick={() => {
              if (playing) {
                stopPlay();
                return;
              }
              if (indexRef.current >= steps.length - 1) jumpTo(0);
              runRef.current += 1;
              setPlaying(true);
            }}
            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-semibold text-white transition ${
              playing ? 'bg-amber-700 hover:bg-amber-800' : 'bg-emerald-700 hover:bg-emerald-800'
            }`}
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {playing ? '暂停' : '自动播放'}
          </button>
          <button
            type="button"
            onClick={() => {
              stopPlay();
              jumpTo(indexRef.current + 1);
            }}
            disabled={index === steps.length - 1}
            className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-45"
          >
            下一步
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              stopPlay();
              jumpTo(0);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E6DFD3] bg-white px-3 py-1.5 text-sm font-semibold text-[#3F3A36] transition hover:bg-[#F3EFE8]"
          >
            <RotateCcw className="h-4 w-4" />
            重置
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm">
            <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">树结构可视化</div>
            <div className="mt-3 rounded-xl border-l-4 border-amber-700 bg-[#F8F7F4] px-4 py-3 text-[15px] leading-relaxed text-[#3F3A36]">
              {step.desc}
            </div>
            <div className="mt-4">
              <TreeView
                tree={tree}
                toneFor={(id) => toneFor(id, step)}
                showDepth={showDepth}
                minWidth={minWidth}
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-3 text-[15px] text-[#57534E]">
              {legend.map((item) => (
                <span key={item.tone} className="inline-flex items-center gap-1.5">
                  <i
                    className="inline-block h-3 w-3 rounded-full border"
                    style={{
                      background: TONE_STYLES[item.tone].fill,
                      borderColor: TONE_STYLES[item.tone].stroke,
                    }}
                  />
                  {item.label}
                </span>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5 shadow-sm">{renderState(step)}</div>
        </div>

        <div className="flex flex-col gap-4 rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
            <Code2 className="h-4 w-4" />
            Python 代码同步高亮
          </div>
          <div className="overflow-x-auto rounded-xl bg-[#0F172A] py-3 font-mono text-[15px] leading-relaxed text-slate-200">
            {codeLines.map((line, idx) => {
              const lineNum = idx + 1;
              const active = lineNum === step.line;
              return (
                <div
                  key={lineNum}
                  className={`flex gap-3 border-l-[3px] px-4 py-0.5 whitespace-pre transition-colors ${
                    active ? 'border-amber-400 bg-amber-400/20 text-white' : 'border-transparent'
                  }`}
                >
                  <span className="w-7 shrink-0 select-none text-right text-slate-500">{lineNum}</span>
                  <span>{line || ' '}</span>
                </div>
              );
            })}
          </div>
          <div className="rounded-xl bg-[#F8F7F4] p-4 text-[15px] leading-relaxed text-[#57534E]">
            <div className="mb-1 flex items-center gap-2 font-bold text-[#2C2825]">
              <Lightbulb className="h-4 w-4 text-amber-700" />
              当前行解析
            </div>
            {step.desc}
          </div>
        </div>
      </div>
    </div>
  );
}

function StackResultPanel({ step }: { step: Step }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <StateBox title="模拟栈 stack" note="右端是栈顶">
        {step.stack.length === 0 ? (
          <span className="text-[15px] text-[#8C837A]">空栈 []</span>
        ) : (
          step.stack.map((id, idx) => (
            <Chip key={`${id}-${idx}`} tone={idx === step.stack.length - 1 ? 'blue' : 'plain'}>
              {id}
            </Chip>
          ))
        )}
      </StateBox>
      <StateBox title="访问序列 result" note="先序输出">
        {step.result.length === 0 ? (
          <span className="text-[15px] text-[#8C837A]">暂无输出 []</span>
        ) : (
          step.result.map((id, idx) => (
            <Chip key={`${id}-${idx}`} tone="green">
              {id}
            </Chip>
          ))
        )}
      </StateBox>
    </div>
  );
}

function PostorderPanel({ step }: { step: Step }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StateBox title="当前指针 p">
          <Chip tone="purple">{step.p ?? 'None'}</Chip>
        </StateBox>
        <StateBox title="栈顶 node">
          <Chip tone="amber">{step.node ?? 'None'}</Chip>
        </StateBox>
        <StateBox title="last_visited">
          <Chip tone="plain">{step.lastVisited ?? 'None'}</Chip>
        </StateBox>
        <StateBox title="模拟栈 stack" note="右端栈顶">
          {step.stack.length === 0 ? (
            <span className="text-[15px] text-[#8C837A]">空栈 []</span>
          ) : (
            step.stack.map((id, idx) => (
              <Chip key={`${id}-${idx}`} tone={idx === step.stack.length - 1 ? 'blue' : 'plain'}>
                {id}
              </Chip>
            ))
          )}
        </StateBox>
      </div>
      <StateBox title="访问序列 result" note="后序输出：D → E → B → F → G → C → A">
        {step.result.length === 0 ? (
          <span className="text-[15px] text-[#8C837A]">暂无输出 []</span>
        ) : (
          step.result.map((id, idx) => (
            <Chip key={`${id}-${idx}`} tone="green">
              {id}
            </Chip>
          ))
        )}
      </StateBox>
    </div>
  );
}

function InorderPanel({ step }: { step: Step }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <StateBox title="当前指针 p" note="沿左链下降 / 出栈后转向右">
        <Chip tone="purple">{step.p ?? 'None'}</Chip>
      </StateBox>
      <StateBox title="模拟栈 stack" note="右端是栈顶">
        {step.stack.length === 0 ? (
          <span className="text-[15px] text-[#8C837A]">空栈 []</span>
        ) : (
          step.stack.map((id, idx) => (
            <Chip key={`${id}-${idx}`} tone={idx === step.stack.length - 1 ? 'blue' : 'plain'}>
              {id}
            </Chip>
          ))
        )}
      </StateBox>
      <StateBox title="访问序列 result" note="中序输出：D → B → E → A → F → C → G">
        {step.result.length === 0 ? (
          <span className="text-[15px] text-[#8C837A]">暂无输出 []</span>
        ) : (
          step.result.map((id, idx) => (
            <Chip key={`${id}-${idx}`} tone="green">
              {id}
            </Chip>
          ))
        )}
      </StateBox>
    </div>
  );
}

function QueuePanel({ step }: { step: Step }) {
  return (
    <div className="space-y-4">
      <StateBox title="FIFO 队列 queue" note="左侧队头出队 · 右侧队尾入队">
        {step.queue.length === 0 ? (
          <span className="text-[15px] text-[#8C837A]">队列为空 []</span>
        ) : (
          step.queue.map((id, idx) => (
            <div key={`${id}-${idx}`} className="flex items-center gap-2">
              <Chip tone={idx === 0 ? 'amber' : 'plain'}>{id}</Chip>
              {idx === 0 && <span className="text-[15px] text-amber-800">队头</span>}
              {idx === step.queue.length - 1 && <span className="text-[15px] text-blue-800">队尾</span>}
            </div>
          ))
        )}
      </StateBox>
      <StateBox title="访问序列 result" note="按层输出">
        {step.result.length === 0 ? (
          <span className="text-[15px] text-[#8C837A]">暂无输出 []</span>
        ) : (
          step.result.map((id, idx) => (
            <Chip key={`${id}-${idx}`} tone="green">
              {id}
            </Chip>
          ))
        )}
      </StateBox>
    </div>
  );
}

function HeightPanel({ step }: { step: Step }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <StateBox title="本轮锁定 level_size" note="不随入队变化">
        <span className="font-mono text-[15px] font-bold text-amber-900">{step.levelSize ?? '—'}</span>
      </StateBox>
      <StateBox title="本层剩余名额" note="倒计时">
        <span className="font-mono text-[15px] font-bold text-blue-900">{step.remaining ?? '—'}</span>
      </StateBox>
      <StateBox title="累计 height" note="整层结束才加 1">
        <span className="font-mono text-[15px] font-bold text-emerald-900">{step.height}</span>
      </StateBox>
      <div className="sm:col-span-3">
        <StateBox title="当前队列 queue" note="新入队节点属于下一层">
          {step.queue.length === 0 ? (
            <span className="text-[15px] text-[#8C837A]">队列为空 []</span>
          ) : (
            step.queue.map((id, idx) => (
              <Chip key={`${id}-${idx}`} tone="plain">
                {id}
              </Chip>
            ))
          )}
        </StateBox>
      </div>
    </div>
  );
}

function DepthPanel({ step }: { step: Step }) {
  const entries = Object.entries(step.depths);
  return (
    <div className="space-y-4">
      <StateBox title="模拟栈 stack" note="元素为 (节点, 深度)">
        {step.pairs.length === 0 ? (
          <span className="text-[15px] text-[#8C837A]">空栈 []</span>
        ) : (
          step.pairs.map((item, idx) => (
            <Chip key={`${item.id}-${idx}`} tone={idx === step.pairs.length - 1 ? 'blue' : 'plain'}>
              ({item.id}, {item.depth})
            </Chip>
          ))
        )}
      </StateBox>
      <StateBox title="depths 字典" note={`当前最大深度 ${step.maxDepth}`}>
        {entries.length === 0 ? (
          <span className="text-[15px] text-[#8C837A]">dict = {}</span>
        ) : (
          entries.map(([id, depth]) => (
            <Chip key={id} tone={depth === step.maxDepth ? 'amber' : 'green'}>
              {id}: {depth}
            </Chip>
          ))
        )}
      </StateBox>
    </div>
  );
}

const DFS_LEGEND: Array<{ tone: NodeTone; label: string }> = [
  { tone: 'current', label: '当前弹出 / 指针' },
  { tone: 'stack', label: '栈中等待' },
  { tone: 'pointer', label: '栈顶窥视' },
  { tone: 'last', label: 'last_visited' },
  { tone: 'visited', label: '已访问' },
];

const BFS_LEGEND: Array<{ tone: NodeTone; label: string }> = [
  { tone: 'current', label: '当前出队' },
  { tone: 'queue', label: '队列中' },
  { tone: 'visited', label: '已访问' },
];

const MEASURE_LEGEND: Array<{ tone: NodeTone; label: string }> = [
  { tone: 'current', label: '当前节点' },
  { tone: 'level', label: '当前层 / 当前深度' },
  { tone: 'visited', label: '已处理' },
];

type DfsMode = 'preorder' | 'inorder' | 'postorder';
type BfsPreset = 'numeric' | 'letter';
type MeasureMode = 'height' | 'depth';

export const BinaryTreePreorderNote: React.FC = () => {
  const [dfsMode, setDfsMode] = useState<DfsMode>('preorder');
  const [bfsPreset, setBfsPreset] = useState<BfsPreset>('numeric');
  const [measureMode, setMeasureMode] = useState<MeasureMode>('height');

  return (
    <article className="space-y-10">
      <header className="border-b border-[#E8E2D9] pb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full bg-[#EFEAE1] px-3 py-1 font-medium text-[#57534E]">
            CH.04 · 树与图
          </span>
          <span className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1 font-medium text-amber-800">
            数据结构与算法
          </span>
          <span className="text-[#8C837A]">交互式笔记 · 约 12 分钟阅读</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          二叉树的遍历与非递归实战（先序 / 中序 / 后序 / 层序 / 树高与深度）
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#645D57]">
          从显式栈到 FIFO 队列，逐行拆解<strong className="text-[#2C2825]">先序 / 中序 / 后序 / 层序遍历</strong>，再用“锁定层宽”与“栈存深度”两种非递归写法求树高和节点深度；所有演示都与 Python 代码行同步高亮。
        </p>
      </header>

      <section className="space-y-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">01 · 显式栈改写 DFS</div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              递归依靠系统调用栈回溯。手动创建 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-[15px]">stack</code> 后，先序是“弹出即访问”，中序是“沿左链入栈、出栈才访问”，后序则要靠 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-[15px]">last_visited</code> 判断右子树是否已经处理完成。
            </p>
          </div>
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">02 · FIFO 队列改写 BFS</div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              层序遍历用 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-[15px]">deque</code> 维护队列：左侧 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-[15px]">popleft()</code> 出队访问，右孩子、左孩子依次从右侧 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-[15px]">append()</code> 入队，天然按层扩散。
            </p>
          </div>
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">03 · 树高与节点深度</div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              <strong className="text-[#2C2825]">深度</strong>是某个节点到根的路径长度，<strong className="text-[#2C2825]">树高</strong>是所有节点深度的最大值。层序求高必须锁定本层 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-[15px]">level_size</code>；栈求深度则把 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-[15px]">(node, depth)</code> 一起入栈。
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-5">
        <ModuleTitle number="01">非递归 DFS：先序 / 中序 / 后序遍历</ModuleTitle>
        <p className="text-[15px] leading-relaxed text-[#57534E]">
          同一棵二叉树，先序“刚弹出就访问”，中序“沿左链入栈、出栈时访问”，后序则等“右子树也处理完”才访问。切换三个子标签，观察栈、指针与访问序列如何联动。
        </p>
        <SubTabs<DfsMode>
          value={dfsMode}
          onChange={setDfsMode}
          options={[
            { value: 'preorder', label: '先序非递归' },
            { value: 'inorder', label: '中序非递归' },
            { value: 'postorder', label: '后序非递归' },
          ]}
        />
        {dfsMode === 'preorder' ? (
          <AlgorithmLab
            title="先序非递归演练 · 数字二叉搜索树"
            subtitle="根 50；左 30、右 70；30 下有 20 / 40；20 下有 10 / 25；70 下有 60 / 80；80 下有 75 / 90。"
            steps={PREORDER_STEPS}
            codeLines={PREORDER_CODE}
            tree={NUMERIC_TREE}
            minWidth={600}
            legend={DFS_LEGEND}
            toneFor={(id, step) => {
              if (step.current === id) return 'current';
              if (step.stack.includes(id)) return 'stack';
              if (step.visited.includes(id)) return 'visited';
              return 'idle';
            }}
            renderState={(step) => <StackResultPanel step={step} />}
          />
        ) : dfsMode === 'inorder' ? (
          <AlgorithmLab
            title="中序非递归演练 · 字母满二叉树 + 当前指针 p"
            subtitle="A 的左子树 B(D, E)、右子树 C(F, G)；沿左链一路压栈，出栈时访问，随后把 p 移向右孩子。"
            steps={INORDER_STEPS}
            codeLines={INORDER_CODE}
            tree={LETTER_FULL_TREE}
            minWidth={420}
            legend={DFS_LEGEND}
            toneFor={(id, step) => {
              if (step.current === id) return 'current';
              if (step.p === id) return 'pointer';
              if (step.stack.includes(id)) return 'stack';
              if (step.visited.includes(id)) return 'visited';
              return 'idle';
            }}
            renderState={(step) => <InorderPanel step={step} />}
          />
        ) : (
          <AlgorithmLab
            title="后序非递归演练 · 字母满二叉树 + last_visited"
            subtitle="A 的左子树 B(D, E)、右子树 C(F, G)；p 沿左链入栈，last_visited 阻止重复进入右子树。"
            steps={POSTORDER_STEPS}
            codeLines={POSTORDER_CODE}
            tree={LETTER_FULL_TREE}
            minWidth={420}
            legend={DFS_LEGEND}
            toneFor={(id, step) => {
              if (step.current === id) return 'current';
              if (step.node === id) return 'pointer';
              if (step.lastVisited === id) return 'last';
              if (step.stack.includes(id)) return 'stack';
              if (step.visited.includes(id)) return 'visited';
              return 'idle';
            }}
            renderState={(step) => <PostorderPanel step={step} />}
          />
        )}
      </section>

      <section className="space-y-5">
        <ModuleTitle number="02">层序遍历：BFS 队列演练</ModuleTitle>
        <p className="text-[15px] leading-relaxed text-[#57534E]">
          队列展示为横向 FIFO 管道：<strong className="text-[#2C2825]">左侧队头出队、右侧队尾入队</strong>。先看数字搜索树，再切到字母树验证“只有左孩子”的分支。
        </p>
        <SubTabs<BfsPreset>
          value={bfsPreset}
          onChange={setBfsPreset}
          options={[
            { value: 'numeric', label: '数字搜索树（50, 30, 70...）' },
            { value: 'letter', label: '字母树（A, B, C, D, F, G）' },
          ]}
        />
        {bfsPreset === 'numeric' ? (
          <AlgorithmLab
            title="层序遍历 · 数字二叉搜索树"
            subtitle="50 出队后 30、70 入队，随后 20、40、60、80 依次按层出队，完整队列变化与代码行同步。"
            steps={BFS_NUMERIC_STEPS}
            codeLines={LEVEL_ORDER_CODE}
            tree={NUMERIC_TREE}
            minWidth={600}
            legend={BFS_LEGEND}
            toneFor={(id, step) => {
              if (step.current === id) return 'current';
              if (step.queue.includes(id)) return 'queue';
              if (step.visited.includes(id)) return 'visited';
              return 'idle';
            }}
            renderState={(step) => <QueuePanel step={step} />}
          />
        ) : (
          <AlgorithmLab
            title="层序遍历 · 字母树"
            subtitle="A 出队后 B、C 入队；B 只有左孩子 D，C 有左孩子 F 和右孩子 G。"
            steps={BFS_LETTER_STEPS}
            codeLines={LEVEL_ORDER_CODE}
            tree={LETTER_BFS_TREE}
            minWidth={420}
            legend={BFS_LEGEND}
            toneFor={(id, step) => {
              if (step.current === id) return 'current';
              if (step.queue.includes(id)) return 'queue';
              if (step.visited.includes(id)) return 'visited';
              return 'idle';
            }}
            renderState={(step) => <QueuePanel step={step} />}
          />
        )}
      </section>

      <section className="space-y-5">
        <ModuleTitle number="03">树高与节点深度：两种非递归代码实战</ModuleTitle>
        <p className="text-[15px] leading-relaxed text-[#57534E]">
          树高用层序“整层推进”，节点深度用栈“携带层级”。数字树中树高为 4，所有节点的深度也最多到 4。
        </p>
        <SubTabs<MeasureMode>
          value={measureMode}
          onChange={setMeasureMode}
          options={[
            { value: 'height', label: '树高：非递归层序代码' },
            { value: 'depth', label: '节点深度：非递归栈代码' },
          ]}
        />
        {measureMode === 'height' ? (
          <AlgorithmLab
            title="height_bfs · 逐层锁定 level_size"
            subtitle="每轮开始先固定本层节点数；下一层入队节点不会混入当前 for 循环。"
            steps={HEIGHT_STEPS}
            codeLines={HEIGHT_CODE}
            tree={NUMERIC_TREE}
            minWidth={600}
            legend={MEASURE_LEGEND}
            toneFor={(id, step) => {
              const depth = NUMERIC_TREE[id].depth;
              if (step.current === id) return 'current';
              if (step.highlightLevel === depth) return 'level';
              if (step.visited.includes(id)) return 'visited';
              return 'idle';
            }}
            renderState={(step) => <HeightPanel step={step} />}
          />
        ) : (
          <AlgorithmLab
            title="depths_stack · 栈中保存 (节点, 深度)"
            subtitle="初始 [(root, 1)]，右孩子先入栈、左孩子后入栈，深度随出栈写入 depths。"
            steps={DEPTH_STEPS}
            codeLines={DEPTH_CODE}
            tree={NUMERIC_TREE}
            minWidth={600}
            legend={MEASURE_LEGEND}
            showDepth
            toneFor={(id, step) => {
              if (step.current === id) return 'current';
              if (step.highlightLevel === NUMERIC_TREE[id].depth) return 'level';
              if (Object.prototype.hasOwnProperty.call(step.depths, id)) return 'visited';
              if (step.pairs.some((pair) => pair.id === id)) return 'stack';
              return 'idle';
            }}
            renderState={(step) => <DepthPanel step={step} />}
          />
        )}
      </section>

      <section className="space-y-5">
        <ModuleTitle number="04">课堂易错点速记卡片</ModuleTitle>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5 shadow-sm">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">先序压栈为什么先右后左</div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              栈是后进先出（LIFO）。只有先把右孩子压入栈底、再把左孩子压在栈顶，下一次 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-[15px]">pop()</code> 才能先取出左孩子，得到“根 → 左 → 右”的先序顺序。
            </p>
          </div>
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5 shadow-sm">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">后序为什么需要 last_visited</div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              根节点会两次经过栈顶：从左子树返回时、从右子树返回时。必须用 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-[15px]">last_visited is not node.right</code> 判断右子树是否真的访问过，否则会反复进入右子树形成死循环。
            </p>
          </div>
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5 shadow-sm">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">层序求树高为什么锁定 level_size</div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              队列在 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-[15px]">for</code> 循环里会不断追加下一层节点。必须在每轮 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-[15px]">while</code> 开头用 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-[15px]">level_size = len(queue)</code> 固定本层总数，处理完这些节点后才 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-[15px]">height += 1</code>。
            </p>
          </div>
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5 shadow-sm">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">中序非递归为什么“出栈时才访问”</div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              沿左链一路压栈只是寻找最左下角起点。只有当左子树全部处理完、节点从栈顶弹出时才访问根；访问后立刻把指针 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-[15px]">p</code> 移向 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-[15px]">p.right</code>，才能转到右子树继续中序遍历。
            </p>
          </div>
        </div>
      </section>
    </article>
  );
};

export const BinaryTreePreorderSimulator: React.FC = () => (
  <AlgorithmLab
    title="先序非递归演练 · 数字二叉搜索树"
    subtitle="兼容旧版导出：弹出访问 → 先压右 → 再压左。"
    steps={PREORDER_STEPS}
    codeLines={PREORDER_CODE}
    tree={NUMERIC_TREE}
    minWidth={600}
    legend={DFS_LEGEND}
    toneFor={(id, step) => {
      if (step.current === id) return 'current';
      if (step.stack.includes(id)) return 'stack';
      if (step.visited.includes(id)) return 'visited';
      return 'idle';
    }}
    renderState={(step) => <StackResultPanel step={step} />}
  />
);
