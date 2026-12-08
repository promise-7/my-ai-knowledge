import React, { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Cpu,
  GitBranch,
  Layers,
  Lightbulb,
  List,
  Network,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Table2,
  Zap,
} from 'lucide-react';

type GraphType = 'undirected' | 'directed';
type Algorithm = 'dfs' | 'bfs';
type StorageView = 'matrix' | 'list';
type Phase =
  | 'init'
  | 'visit'
  | 'scan'
  | 'enter'
  | 'skip'
  | 'backtrack'
  | 'pop'
  | 'mark'
  | 'enqueue'
  | 'done';

interface GraphData {
  vertices: string[];
  adjacency: number[][];
  edges: Array<[number, number]>;
  directed: boolean;
}

interface TraversalStep {
  line: number;
  phase: Phase;
  current: number | null;
  edge: [number, number] | null;
  visited: boolean[];
  stack: number[];
  queue: number[];
  order: number[];
  treeEdges: Array<[number, number]>;
  desc: string;
}

const VERTICES = ['A', 'B', 'C', 'D', 'E', 'F'];

const UNDIRECTED_EDGES: Array<[number, number]> = [
  [0, 1],
  [0, 2],
  [1, 3],
  [2, 3],
  [3, 4],
  [2, 5],
  [4, 5],
];

const DIRECTED_EDGES: Array<[number, number]> = [
  [0, 1],
  [0, 2],
  [1, 3],
  [2, 3],
  [3, 4],
  [4, 5],
  [5, 2],
];

const NODE_POS = [
  { x: 64, y: 165 },
  { x: 218, y: 68 },
  { x: 218, y: 262 },
  { x: 392, y: 165 },
  { x: 544, y: 68 },
  { x: 544, y: 262 },
];

const DFS_CODE = [
  'visited = [False] * n',
  'order = []',
  '',
  'def dfs(u):',
  '    visited[u] = True',
  '    order.append(u)',
  '    for v in adj[u]:',
  '        if not visited[v]:',
  '            dfs(v)',
  '    return',
];

const BFS_CODE = [
  'from collections import deque',
  'visited = [False] * n',
  'order = []',
  '',
  'def bfs(s):',
  '    q = deque([s])',
  '    visited[s] = True',
  '    while q:',
  '        u = q.popleft()',
  '        order.append(u)',
  '        for v in adj[u]:',
  '            if not visited[v]:',
  '                visited[v] = True',
  '                q.append(v)',
];

const PHASE_LABEL: Record<Phase, string> = {
  init: '初始化',
  visit: '访问',
  scan: '扫描',
  enter: '深入',
  skip: '跳过',
  backtrack: '回溯',
  pop: '出队',
  mark: '标记',
  enqueue: '入队',
  done: '完成',
};

function buildGraph(type: GraphType): GraphData {
  const edges = type === 'undirected' ? UNDIRECTED_EDGES : DIRECTED_EDGES;
  const adjacency = VERTICES.map(() => [] as number[]);

  for (const [u, v] of edges) {
    adjacency[u].push(v);
    if (type === 'undirected') adjacency[v].push(u);
  }

  return {
    vertices: VERTICES,
    adjacency,
    edges,
    directed: type === 'directed',
  };
}

function buildMatrix(graph: GraphData): number[][] {
  const n = graph.vertices.length;
  const matrix = Array.from({ length: n }, () => Array<number>(n).fill(0));

  for (const [u, v] of graph.edges) {
    matrix[u][v] = 1;
    if (!graph.directed) matrix[v][u] = 1;
  }

  return matrix;
}

function generateDfsSteps(graph: GraphData): TraversalStep[] {
  const steps: TraversalStep[] = [];
  const visited = graph.vertices.map(() => false);
  const stack: number[] = [];
  const order: number[] = [];
  const treeEdges: Array<[number, number]> = [];
  const name = (index: number) => graph.vertices[index];

  const push = (
    line: number,
    phase: Phase,
    current: number | null,
    edge: [number, number] | null,
    desc: string
  ) => {
    steps.push({
      line,
      phase,
      current,
      edge,
      visited: [...visited],
      stack: [...stack],
      queue: [],
      order: [...order],
      treeEdges: treeEdges.map(([a, b]) => [a, b] as [number, number]),
      desc,
    });
  };

  push(
    1,
    'init',
    null,
    null,
    '初始化：visited 全为 False，递归调用栈为空。DFS 从起点出发后只做两件事——继续深入，或者无路可走时回溯。'
  );

  const walk = (u: number) => {
    visited[u] = true;
    stack.push(u);
    push(
      5,
      'visit',
      u,
      null,
      `进入 dfs(${name(u)})：目标是把 ${name(u)} 纳入已访问集合。动作：visited[${name(u)}] = True，并把 ${name(
        u
      )} 压入递归调用栈，栈顶就是当前正在展开的顶点。`
    );

    order.push(u);
    push(
      6,
      'visit',
      u,
      null,
      `记录访问顺序：order.append(${name(u)})，目前输出序列为 ${order.join(
        ' → '
      )}。DFS 的“访问”发生在刚进入节点时，所以这个顺序就是先序序列。`
    );

    for (const v of graph.adjacency[u]) {
      push(
        7,
        'scan',
        u,
        [u, v],
        `扫描 ${name(u)} 的邻接点：取到 ${name(
          v
        )}。目标是判断这条边走不走得通；这一步只读取邻接表，不改变 visited。`
      );

      if (!visited[v]) {
        treeEdges.push([u, v]);
        push(
          9,
          'enter',
          u,
          [u, v],
          `判断 visited[${name(v)}] = False：${name(
            v
          )} 还没被访问，说明这是一条能通向新区域的边。动作：递归 dfs(${name(
            v
          )})，沿这条路一直深入，直到撞上“南墙”再回溯。`
        );
        walk(v);
      } else {
        push(
          8,
          'skip',
          u,
          [u, v],
          `判断 visited[${name(v)}] = True：${name(
            v
          )} 已经访问过，再走就会绕回旧路。动作：跳过这条边，继续扫描 ${name(
            u
          )} 的下一个邻接点。`
        );
      }
    }

    stack.pop();
    const parent = stack.length > 0 ? stack[stack.length - 1] : null;
    if (parent !== null) {
      push(
        10,
        'backtrack',
        parent,
        null,
        `${name(
          u
        )} 的所有邻接点都扫描完了，动作：return 出栈，回溯到上一层 ${name(
          parent
        )}。这正是 DFS“一条路走到黑，再退回岔路口”的核心动作。`
      );
    } else {
      push(
        10,
        'backtrack',
        null,
        null,
        `${name(
          u
        )} 的所有邻接点都扫描完了，动作：return 出栈。此时递归栈已空，从起点可达的部分全部访问完毕。`
      );
    }
  };

  walk(0);

  push(
    10,
    'done',
    null,
    null,
    `DFS 结束：访问序列为 ${order.join(
      ' → '
    )}。递归栈的深度就是这一条深入路径的长度；每次回溯，栈顶就退回上一个岔路口。`
  );

  return steps;
}

function generateBfsSteps(graph: GraphData): TraversalStep[] {
  const steps: TraversalStep[] = [];
  const visited = graph.vertices.map(() => false);
  const queue: number[] = [];
  const order: number[] = [];
  const treeEdges: Array<[number, number]> = [];
  const name = (index: number) => graph.vertices[index];

  const push = (
    line: number,
    phase: Phase,
    current: number | null,
    edge: [number, number] | null,
    desc: string
  ) => {
    steps.push({
      line,
      phase,
      current,
      edge,
      visited: [...visited],
      stack: [],
      queue: [...queue],
      order: [...order],
      treeEdges: treeEdges.map(([a, b]) => [a, b] as [number, number]),
      desc,
    });
  };

  push(
    2,
    'init',
    null,
    null,
    '初始化：visited 全为 False，队列 q 为空。BFS 用先进先出队列保存“已经发现、但还没展开”的顶点，保证按层推进。'
  );

  queue.push(0);
  push(
    6,
    'enqueue',
    0,
    null,
    `把起点 ${name(0)} 放入队列：q = deque([${name(
      0
    )}])。它现在既是队头也是队尾，等待被展开。`
  );

  visited[0] = true;
  push(
    7,
    'visit',
    0,
    null,
    `立刻标记 visited[${name(
      0
    )}] = True。BFS 必须在“入队时”就标记，否则同一个顶点可能被多个邻居重复入队。`
  );

  while (queue.length > 0) {
    const u = queue.shift() as number;
    push(
      9,
      'pop',
      u,
      null,
      `队头出队：u = q.popleft() = ${name(u)}。当前队列为 [${
        queue.length ? queue.map(name).join(', ') : '空'
      }]，接下来展开 ${name(u)} 的所有邻接点。`
    );

    order.push(u);
    push(
      10,
      'visit',
      u,
      null,
      `记录输出：order.append(${name(
        u
      )})，目前序列为 ${order.join(
        ' → '
      )}。BFS 的输出顺序就是顶点被从队列取出、真正展开的顺序。`
    );

    for (const v of graph.adjacency[u]) {
      push(
        11,
        'scan',
        u,
        [u, v],
        `扫描 ${name(u)} 的邻接点 ${name(
          v
        )}：目标是看它是否已经被发现；若没有，就把它加入下一层。`
      );

      if (!visited[v]) {
        visited[v] = true;
        push(
          13,
          'mark',
          u,
          [u, v],
          `visited[${name(v)}] = False，说明 ${name(
            v
          )} 是新顶点。动作：先标记 visited[${name(
            v
          )}] = True，锁住它，防止后续邻居重复入队。`
        );

        queue.push(v);
        treeEdges.push([u, v]);
        push(
          14,
          'enqueue',
          u,
          [u, v],
          `把 ${name(v)} 追加到队尾：q.append(${name(v)})，当前队列为 [${queue
            .map(name)
            .join(
              ', '
            )}]。这样它会在当前层其他顶点之后、下一层之前被处理，形成“一圈一圈向外扩散”的顺序。`
        );
      } else {
        push(
          12,
          'skip',
          u,
          [u, v],
          `visited[${name(v)}] = True，${name(
            v
          )} 已被发现（可能还在队列中，也可能已经出队）。动作：跳过，避免重复入队和无限循环。`
        );
      }
    }
  }

  push(
    8,
    'done',
    null,
    null,
    `队列为空，while q 结束：BFS 完成，访问序列为 ${order.join(
      ' → '
    )}。同一层的顶点会连续输出，所以无权图上第一次到达某个顶点时，走过的边数就是最短距离。`
  );

  return steps;
}

function generateSteps(graph: GraphData, algorithm: Algorithm): TraversalStep[] {
  return algorithm === 'dfs' ? generateDfsSteps(graph) : generateBfsSteps(graph);
}

function edgeGeometry(fromIndex: number, toIndex: number) {
  const from = NODE_POS[fromIndex];
  const to = NODE_POS[toIndex];
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  const pad = 30;

  return {
    x1: from.x + ux * pad,
    y1: from.y + uy * pad,
    x2: to.x - ux * (pad + 2),
    y2: to.y - uy * (pad + 2),
  };
}

interface StatusProps {
  graph: GraphData;
  step: TraversalStep;
}

const TopologyCanvas: React.FC<StatusProps> = ({ graph, step }) => {
  return (
    <svg
      viewBox="0 0 620 335"
      role="img"
      aria-label="图的拓扑结构与当前遍历状态"
      className="w-full min-w-[520px] select-none"
    >
      <defs>
        <marker id="graph-arrow-amber" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
          <path d="M 0 0 L 7 3.5 L 0 7 z" fill="#B77932" />
        </marker>
        <marker id="graph-arrow-sage" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
          <path d="M 0 0 L 7 3.5 L 0 7 z" fill="#7FA38D" />
        </marker>
        <marker id="graph-arrow-gray" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
          <path d="M 0 0 L 7 3.5 L 0 7 z" fill="#CFC5B8" />
        </marker>
      </defs>

      {graph.edges.map(([u, v], index) => {
        const geometry = edgeGeometry(u, v);
        const isTree = step.treeEdges.some(([a, b]) => a === u && b === v);
        const isActive = Boolean(step.edge && step.edge[0] === u && step.edge[1] === v);
        const color = isActive ? '#B77932' : isTree ? '#7FA38D' : '#CFC5B8';
        const width = isActive ? 3.4 : isTree ? 2.8 : 1.8;
        const marker = isActive
          ? 'url(#graph-arrow-amber)'
          : graph.directed
            ? `url(#graph-arrow-${isTree ? 'sage' : 'gray'})`
            : undefined;

        return (
          <g key={`${u}-${v}-${index}`}>
            <line
              x1={geometry.x1}
              y1={geometry.y1}
              x2={geometry.x2}
              y2={geometry.y2}
              stroke={color}
              strokeWidth={width}
              strokeLinecap="round"
              markerEnd={marker}
              opacity={isActive || isTree ? 1 : 0.75}
            />
            {isActive && (
              <circle
                cx={(geometry.x1 + geometry.x2) / 2}
                cy={(geometry.y1 + geometry.y2) / 2}
                r="4.5"
                fill="#B77932"
                stroke="#FDFBF7"
                strokeWidth="1.5"
              />
            )}
          </g>
        );
      })}

      {graph.vertices.map((label, index) => {
        const position = NODE_POS[index];
        const isCurrent = step.current === index;
        const isVisited = step.visited[index];
        const orderIndex = step.order.indexOf(index);
        const fill = isCurrent ? '#F7E6C8' : isVisited ? '#EFF5F1' : '#F3EFE8';
        const stroke = isCurrent ? '#B77932' : isVisited ? '#7FA38D' : '#CFC5B8';
        const textColor = isCurrent ? '#7A4E1D' : isVisited ? '#3D5C4A' : '#8C837A';

        return (
          <g key={label}>
            {isCurrent && (
              <circle
                cx={position.x}
                cy={position.y}
                r="37"
                fill="none"
                stroke="#B77932"
                strokeWidth="2"
                strokeDasharray="5 4"
                opacity="0.8"
              />
            )}
            <circle
              cx={position.x}
              cy={position.y}
              r="28"
              fill={fill}
              stroke={stroke}
              strokeWidth={isCurrent ? 3 : 2}
            />
            <text
              x={position.x}
              y={position.y - 2}
              textAnchor="middle"
              fontSize="17"
              fontWeight="700"
              fill={textColor}
            >
              {label}
            </text>
            <text
              x={position.x}
              y={position.y + 15}
              textAnchor="middle"
              fontSize="11"
              fontWeight="600"
              fill={textColor}
            >
              {orderIndex >= 0 ? `#${orderIndex + 1}` : isVisited ? '已发现' : '未访问'}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

const MatrixView: React.FC<StatusProps> = ({ graph, step }) => {
  const matrix = useMemo(() => buildMatrix(graph), [graph]);
  const rowSums = matrix.map((row) => row.reduce((sum, value) => sum + value, 0));
  const totalDegree = rowSums.reduce((sum, value) => sum + value, 0);
  const colSums = graph.vertices.map((_, column) =>
    matrix.reduce((sum, row) => sum + row[column], 0)
  );

  return (
    <div>
      <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">邻接矩阵二维表</div>
      <p className="mt-1 text-sm leading-relaxed text-[#645D57]">
        {graph.directed
          ? '有向图：第 i 行之和 = 出度，第 i 列之和 = 入度；矩阵不一定对称。'
          : '无向图：矩阵沿主对角线对称；第 i 行之和 = 第 i 列之和 = 该顶点的度。'}
      </p>

      <div className="mt-3 overflow-x-auto">
        <table className="border-collapse text-center text-sm">
          <thead>
            <tr>
              <th className="h-8 w-8 border border-[#EFEAE1] bg-[#F8F7F4] font-mono text-[#8C837A]">
                i\j
              </th>
              {graph.vertices.map((label, column) => {
                const activeColumn = Boolean(step.edge && step.edge[1] === column);
                return (
                  <th
                    key={label}
                    className={`h-8 w-8 border border-[#EFEAE1] font-bold ${
                      activeColumn ? 'bg-amber-100 text-amber-900' : 'bg-[#F8F7F4] text-[#57534E]'
                    }`}
                  >
                    {label}
                  </th>
                );
              })}
              <th className="h-8 border border-[#EFEAE1] bg-[#EFF5F1] px-1.5 font-semibold text-[#3D5C4A]">
                Σ行
              </th>
            </tr>
          </thead>
          <tbody>
            {graph.vertices.map((rowLabel, row) => {
              const activeRow = step.current === row;
              return (
                <tr key={rowLabel} className={activeRow ? 'bg-amber-50' : 'bg-white'}>
                  <th
                    className={`h-8 w-8 border border-[#EFEAE1] font-bold ${
                      activeRow ? 'bg-amber-100 text-amber-900' : 'bg-[#F8F7F4] text-[#57534E]'
                    }`}
                  >
                    {rowLabel}
                  </th>
                  {graph.vertices.map((_, column) => {
                    const value = matrix[row][column];
                    const activeCell = Boolean(
                      step.edge && step.edge[0] === row && step.edge[1] === column
                    );
                    return (
                      <td
                        key={`${row}-${column}`}
                        className={`h-8 w-8 border border-[#EFEAE1] font-mono ${
                          activeCell
                            ? 'bg-amber-300 font-bold text-amber-950'
                            : value
                              ? 'font-bold text-amber-800'
                              : 'text-[#C8BFB2]'
                        }`}
                      >
                        {value}
                      </td>
                    );
                  })}
                  <td className="h-8 border border-[#EFEAE1] bg-[#F7FBF8] font-mono font-semibold text-[#3D5C4A]">
                    {rowSums[row]}
                  </td>
                </tr>
              );
            })}
            <tr>
              <th className="h-8 border border-[#EFEAE1] bg-[#EFF5F1] px-1.5 font-semibold text-[#3D5C4A]">
                Σ列
              </th>
              {colSums.map((sum, column) => (
                <td
                  key={column}
                  className="h-8 border border-[#EFEAE1] bg-[#F7FBF8] font-mono font-semibold text-[#3D5C4A]"
                >
                  {sum}
                </td>
              ))}
              <td className="h-8 border border-[#EFEAE1] bg-[#EFF5F1] font-mono font-bold text-[#3D5C4A]">
                {totalDegree}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <p className="mt-2 text-sm leading-relaxed text-[#78716C]">
        琥珀色行 = 当前扫描的顶点 u；深琥珀格 = 正在检查的边 (u, v)。右下角是全部行和之和：
        {graph.directed ? `等于边数 e = ${graph.edges.length}` : `等于 2e = ${totalDegree}，本例边数 e = ${graph.edges.length}`}。
      </p>
    </div>
  );
};

const AdjacencyListView: React.FC<StatusProps> = ({ graph, step }) => {
  return (
    <div>
      <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">邻接表链表结构</div>
      <p className="mt-1 text-sm leading-relaxed text-[#645D57]">
        左侧是头结点数组，右侧是每个顶点挂出的边表链表。扫描 u 时只走它自己那条链，代价是 O(deg(u))。
      </p>

      <div className="mt-3 space-y-1.5">
        {graph.vertices.map((label, row) => {
          const activeRow = step.current === row;
          return (
            <div
              key={label}
              className={`flex flex-wrap items-center gap-1 rounded-lg border px-2 py-1.5 transition ${
                activeRow ? 'border-amber-400 bg-amber-50/80' : 'border-[#E8E2D9] bg-white'
              }`}
            >
              <span
                className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border text-sm font-bold ${
                  step.visited[row]
                    ? 'border-[#B8D0C1] bg-[#EFF5F1] text-[#3D5C4A]'
                    : 'border-[#D8D0C5] bg-[#F8F7F4] text-[#57534E]'
                }`}
              >
                {label}
              </span>
              <span className="text-[#B8AFA4]">→</span>

              {graph.adjacency[row].map((neighbor) => {
                const activeEdge = Boolean(
                  step.edge && step.edge[0] === row && step.edge[1] === neighbor
                );
                return (
                  <Fragment key={neighbor}>
                    <span
                      className={`inline-flex h-6 min-w-6 items-center justify-center rounded border px-1.5 text-sm font-semibold ${
                        activeEdge
                          ? 'border-amber-500 bg-amber-200 text-amber-950'
                          : 'border-[#D8E4DB] bg-[#F7FBF8] text-[#3D5C4A]'
                      }`}
                    >
                      {graph.vertices[neighbor]}
                    </span>
                    <span className="text-[#C8BFB2]">→</span>
                  </Fragment>
                );
              })}

              <span className="text-sm text-[#9C948B]">∧</span>
              <span className="ml-auto rounded bg-[#F3EFE8] px-1.5 py-0.5 text-sm text-[#78716C]">
                {graph.directed ? '出度' : '度'} {graph.adjacency[row].length}
              </span>
            </div>
          );
        })}
      </div>

      <p className="mt-2 text-sm leading-relaxed text-[#78716C]">
        琥珀色头结点 = 当前顶点 u；深琥珀边结点 = 正在检查的邻接点 v。无向图的每条边会在两个链表中各出现一次。
      </p>
    </div>
  );
};

interface TrackerProps {
  graph: GraphData;
  step: TraversalStep;
  algorithm: Algorithm;
}

const TrackerPanel: React.FC<TrackerProps> = ({ graph, step, algorithm }) => {
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-[#E6DFD3] bg-[#FDFBF7] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[#2C2825]">
            {algorithm === 'dfs' ? (
              <Layers className="h-4 w-4 text-amber-700" />
            ) : (
              <GitBranch className="h-4 w-4 text-emerald-700" />
            )}
            {algorithm === 'dfs' ? '递归调用栈 Stack' : '先进先出队列 Queue'}
          </div>
          <span className="rounded-md bg-[#F3EFE8] px-2 py-0.5 text-sm font-mono text-[#57534E]">
            {algorithm === 'dfs' ? `深度 ${step.stack.length}` : `长度 ${step.queue.length}`}
          </span>
        </div>

        {algorithm === 'dfs' ? (
          <div className="mt-2 flex min-h-[76px] flex-col justify-end gap-1 rounded-lg border border-dashed border-[#D8D0C5] bg-white p-2">
            {step.stack.length === 0 ? (
              <span className="py-3 text-center text-sm text-[#9C948B]">栈空 · 等待进入起点</span>
            ) : (
              [...step.stack].reverse().map((vertex, index) => (
                <div
                  key={`${vertex}-${index}`}
                  className={`flex items-center justify-between rounded-md border px-2 py-1 text-sm font-semibold ${
                    index === 0
                      ? 'border-amber-500 bg-amber-50 text-amber-900'
                      : 'border-[#D8E4DB] bg-[#EFF5F1] text-[#3D5C4A]'
                  }`}
                >
                  <span className="font-mono">dfs({graph.vertices[vertex]})</span>
                  <span>{index === 0 ? '栈顶 · 当前' : '等待回溯'}</span>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="mt-2 rounded-lg border border-dashed border-[#D8D0C5] bg-white p-2">
            <div className="flex min-h-[52px] flex-wrap items-center gap-1">
              {step.queue.length === 0 ? (
                <span className="px-2 py-3 text-sm text-[#9C948B]">队列空 · 等待入队</span>
              ) : (
                step.queue.map((vertex, index) => (
                  <Fragment key={`${vertex}-${index}`}>
                    <span
                      className={`inline-flex h-8 min-w-8 items-center justify-center rounded-md border px-2 text-sm font-bold ${
                        index === 0
                          ? 'border-amber-500 bg-amber-50 text-amber-900'
                          : 'border-[#D8E4DB] bg-[#EFF5F1] text-[#3D5C4A]'
                      }`}
                    >
                      {graph.vertices[vertex]}
                    </span>
                    {index < step.queue.length - 1 && (
                      <ArrowRight className="h-3.5 w-3.5 text-[#B8AFA4]" />
                    )}
                  </Fragment>
                ))
              )}
            </div>
            <div className="mt-1 flex items-center justify-between text-sm text-[#8C837A]">
              <span>← 队头出队</span>
              <span>入队 → 队尾</span>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-[#E6DFD3] bg-white p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-bold tracking-wider text-amber-800 uppercase">visited[] 布尔数组</span>
          <span className="text-sm text-[#8C837A]">
            {step.visited.filter(Boolean).length} / {graph.vertices.length} 已访问
          </span>
        </div>
        <div className="mt-2 grid grid-cols-6 gap-1">
          {graph.vertices.map((label, index) => (
            <div
              key={label}
              className={`rounded-md border px-1 py-1 text-center ${
                step.visited[index]
                  ? 'border-[#B8D0C1] bg-[#EFF5F1] text-[#3D5C4A]'
                  : 'border-[#E6DFD3] bg-[#FAF8F5] text-[#9C948B]'
              }`}
            >
              <div className="text-sm font-bold">{label}</div>
              <div className="font-mono text-sm font-semibold">{step.visited[index] ? 'T' : 'F'}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-[#E6DFD3] bg-[#FDFBF7] p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-bold tracking-wider text-amber-800 uppercase">遍历输出序列</span>
          <span className="text-sm font-semibold text-[#57534E]">{step.order.length} 个顶点</span>
        </div>
        <div className="mt-2 flex min-h-[38px] flex-wrap items-center gap-1">
          {step.order.length === 0 ? (
            <span className="text-sm text-[#9C948B]">等待第一个顶点被访问...</span>
          ) : (
            step.order.map((vertex, index) => (
              <Fragment key={`${vertex}-${index}`}>
                <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-md border border-[#B8D0C1] bg-[#EFF5F1] px-1.5 text-sm font-bold text-[#3D5C4A]">
                  {graph.vertices[vertex]}
                </span>
                {index < step.order.length - 1 && (
                  <ArrowRight className="h-3.5 w-3.5 text-[#B8AFA4]" />
                )}
              </Fragment>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

const CodePanel: React.FC<{ algorithm: Algorithm; activeLine: number }> = ({
  algorithm,
  activeLine,
}) => {
  const code = algorithm === 'dfs' ? DFS_CODE : BFS_CODE;

  return (
    <div className="rounded-xl border border-[#E6DFD3] bg-white p-3">
      <div className="mb-2 flex items-center gap-2 text-sm font-bold text-[#2C2825]">
        <Code2 className="h-4 w-4 text-amber-700" />
        课堂 Python 代码同步高亮
      </div>
      <div className="w-full overflow-x-auto rounded-lg bg-[#0F172A] py-2 font-mono text-sm leading-relaxed text-slate-200">
        {code.map((line, index) => {
          const lineNumber = index + 1;
          const isActive = lineNumber === activeLine;
          return (
            <div
              key={lineNumber}
              className={`flex w-full gap-3 border-l-[3px] px-3 py-0.5 whitespace-pre transition-colors ${
                isActive ? 'border-sky-400 bg-sky-500/25 text-white' : 'border-transparent'
              }`}
            >
              <span className="w-5 shrink-0 select-none text-right text-xs text-slate-500">
                {lineNumber}
              </span>
              <span>{line || ' '}</span>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-sm leading-relaxed text-[#78716C]">
        {algorithm === 'dfs'
          ? 'DFS 用递归函数隐式维护调用栈：进入时压栈，邻接点穷尽后 return 出栈。'
          : 'BFS 用 deque 维护队列：入队时立刻标记 visited，出队时记录输出并展开邻居。'}
      </p>
    </div>
  );
};

const MATRIX_X = 96;
const MATRIX_Y = 86;
const MATRIX_CELL = 38;
const HEAD_X = 540;
const CHAIN_X = 620;
const ROW_Y = 78;
const ROW_H = 46;

const StorageStructureDiagram: React.FC = () => {
  const graph = useMemo(() => buildGraph('undirected'), []);
  const matrix = useMemo(() => buildMatrix(graph), [graph]);

  return (
    <div className="overflow-x-auto">
      <svg
        viewBox="0 0 980 385"
        role="img"
        aria-label="邻接矩阵与邻接表结构图解"
        className="w-full min-w-[880px]"
      >
        <defs>
          <marker id="struct-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
            <path d="M 0 0 L 7 3.5 L 0 7 z" fill="#A89E92" />
          </marker>
        </defs>

        <text x="40" y="30" fontSize="15" fontWeight="700" fill="#2C2825">
          ① 邻接矩阵（数组实现）
        </text>
        <text x="40" y="51" fontSize="13" fill="#78716C">
          空间 O(n²) · 稠密图首选 · 判断 (u, v) 是否有边只需 O(1)
        </text>

        {graph.vertices.map((_, column) => (
          <text
            key={`col-${column}`}
            x={MATRIX_X + column * MATRIX_CELL + MATRIX_CELL / 2 - 2}
            y={MATRIX_Y - 12}
            textAnchor="middle"
            fontSize="14"
            fontWeight="700"
            fill="#57534E"
          >
            {graph.vertices[column]}
          </text>
        ))}
        {graph.vertices.map((label, row) => (
          <text
            key={`row-${row}`}
            x={MATRIX_X - 18}
            y={MATRIX_Y + row * MATRIX_CELL + MATRIX_CELL / 2 + 4}
            textAnchor="middle"
            fontSize="14"
            fontWeight="700"
            fill="#57534E"
          >
            {label}
          </text>
        ))}
        <text
          x={MATRIX_X - 18}
          y={MATRIX_Y - 12}
          textAnchor="middle"
          fontSize="12"
          fill="#A89E92"
        >
          i\j
        </text>

        {graph.vertices.map((_, row) =>
          graph.vertices.map((__, column) => {
            const value = matrix[row][column];
            return (
              <g key={`${row}-${column}`}>
                <rect
                  x={MATRIX_X + column * MATRIX_CELL}
                  y={MATRIX_Y + row * MATRIX_CELL}
                  width={MATRIX_CELL - 4}
                  height={MATRIX_CELL - 4}
                  rx="4"
                  fill={value ? '#FAF1E6' : '#FFFFFF'}
                  stroke={value ? '#E3C6A4' : '#EFEAE1'}
                  strokeWidth="1"
                />
                <text
                  x={MATRIX_X + column * MATRIX_CELL + (MATRIX_CELL - 4) / 2}
                  y={MATRIX_Y + row * MATRIX_CELL + MATRIX_CELL / 2 + 3}
                  textAnchor="middle"
                  fontSize="13"
                  fontWeight={value ? '700' : '500'}
                  fill={value ? '#8A5A22' : '#C8BFB2'}
                >
                  {value}
                </text>
              </g>
            );
          })
        )}

        <text x="40" y="334" fontSize="13" fill="#645D57">
          无向图矩阵一定对称：A[i][j] = A[j][i]
        </text>
        <text x="40" y="356" fontSize="13" fill="#645D57">
          有向图：第 i 行之和 = 出度，第 i 列之和 = 入度
        </text>

        <text x="520" y="30" fontSize="15" fontWeight="700" fill="#2C2825">
          ② 邻接表（头结点数组 + 边表链表）
        </text>
        <text x="520" y="51" fontSize="13" fill="#78716C">
          空间 O(n + e) · 稀疏图首选 · 找某顶点的全部邻接点极快
        </text>

        {graph.vertices.map((label, row) => {
          const y = ROW_Y + row * ROW_H;
          return (
            <g key={`chain-${row}`}>
              <rect
                x={HEAD_X}
                y={y}
                width="56"
                height="30"
                rx="7"
                fill="#EFF5F1"
                stroke="#B8D0C1"
                strokeWidth="1.4"
              />
              <text
                x={HEAD_X + 28}
                y={y + 20}
                textAnchor="middle"
                fontSize="14"
                fontWeight="700"
                fill="#243B2E"
              >
                {label}
              </text>
              <line
                x1={HEAD_X + 56}
                y1={y + 15}
                x2={CHAIN_X - 8}
                y2={y + 15}
                stroke="#A89E92"
                strokeWidth="1.5"
                markerEnd="url(#struct-arrow)"
              />

              {graph.adjacency[row].map((neighbor, index) => {
                const x = CHAIN_X + index * 64;
                return (
                  <g key={neighbor}>
                    <rect
                      x={x}
                      y={y + 1}
                      width="48"
                      height="28"
                      rx="6"
                      fill="#FFFCF7"
                      stroke="#D8D0C5"
                      strokeWidth="1.2"
                    />
                    <text
                      x={x + 24}
                      y={y + 20}
                      textAnchor="middle"
                      fontSize="14"
                      fontWeight="700"
                      fill="#4A443F"
                    >
                      {graph.vertices[neighbor]}
                    </text>
                    <line
                      x1={x + 48}
                      y1={y + 15}
                      x2={x + 62}
                      y2={y + 15}
                      stroke="#B8AFA4"
                      strokeWidth="1.4"
                      markerEnd="url(#struct-arrow)"
                    />
                  </g>
                );
              })}

              <text
                x={CHAIN_X + graph.adjacency[row].length * 64 + 2}
                y={y + 20}
                fontSize="14"
                fontWeight="700"
                fill="#A89E92"
              >
                ∧
              </text>
            </g>
          );
        })}

        <text x="520" y="356" fontSize="13" fill="#645D57">
          无向图每条边会存两次；有向图只存出边，链长就是出度
        </text>
      </svg>
    </div>
  );
};

/* ── 三栏对比：同一张 4 顶点有向带权图 ── */
const NET_LABELS = ['A', 'B', 'C', 'D'];
const NET_POS = [
  { x: 178, y: 96 },
  { x: 74, y: 300 },
  { x: 282, y: 300 },
  { x: 178, y: 234 },
];
const NET_EDGES: Array<{ u: number; v: number; w: number }> = [
  { u: 0, v: 1, w: 2 },
  { u: 0, v: 2, w: 5 },
  { u: 1, v: 2, w: 3 },
  { u: 1, v: 3, w: 1 },
  { u: 2, v: 3, w: 4 },
  { u: 3, v: 0, w: 6 },
];
const NET_RADIUS = 24;

const WeightedStorageDiagram: React.FC = () => {
  const matrix = NET_LABELS.map((_, row) =>
    NET_LABELS.map((__, column) => {
      if (row === column) return '0';
      const edge = NET_EDGES.find((item) => item.u === row && item.v === column);
      return edge ? String(edge.w) : '∞';
    })
  );
  const outDegree = NET_LABELS.map((_, row) => NET_EDGES.filter((edge) => edge.u === row).length);
  const inDegree = NET_LABELS.map(
    (_, column) => NET_EDGES.filter((edge) => edge.v === column).length
  );

  const center = { x: 178, y: 234 };
  const labelPos = (u: number, v: number) => {
    const from = NET_POS[u];
    const to = NET_POS[v];
    const midX = (from.x + to.x) / 2;
    const midY = (from.y + to.y) / 2;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy) || 1;
    let px = -dy / length;
    let py = dx / length;
    if ((midX - center.x) * px + (midY - center.y) * py < 0) {
      px = -px;
      py = -py;
    }
    return { x: midX + px * 17, y: midY + py * 17 };
  };

  const cell = 36;
  const matrixX = 404;
  const matrixY = 156;
  const listX = 668;
  const chainX = 756;
  const arcW = 88;
  const rowY = (row: number) => 92 + row * 76;

  return (
    <div className="overflow-x-auto">
      <svg
        viewBox="0 0 1120 440"
        role="img"
        aria-label="有向带权图的拓扑、邻接矩阵与邻接表三栏对比"
        className="w-full min-w-[980px]"
      >
        <defs>
          <marker id="net-arrow" markerWidth="8" markerHeight="8" refX="6.5" refY="4" orient="auto">
            <path d="M 0 0 L 8 4 L 0 8 z" fill="#B77932" />
          </marker>
          <marker id="net-arrow-soft" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
            <path d="M 0 0 L 7 3.5 L 0 7 z" fill="#A89E92" />
          </marker>
        </defs>

        <text x="24" y="30" fontSize="15" fontWeight="700" fill="#2C2825">
          ① 有向带权图 G = (V, E)
        </text>
        <text x="24" y="50" fontSize="12.5" fill="#78716C">
          4 个顶点 · 6 条弧 · 权值标在箭头上
        </text>

        {NET_EDGES.map((edge) => {
          const from = NET_POS[edge.u];
          const to = NET_POS[edge.v];
          const dx = to.x - from.x;
          const dy = to.y - from.y;
          const length = Math.hypot(dx, dy) || 1;
          const ux = dx / length;
          const uy = dy / length;
          const label = labelPos(edge.u, edge.v);
          return (
            <g key={`net-edge-${edge.u}-${edge.v}`}>
              <line
                x1={from.x + ux * (NET_RADIUS + 2)}
                y1={from.y + uy * (NET_RADIUS + 2)}
                x2={to.x - ux * (NET_RADIUS + 9)}
                y2={to.y - uy * (NET_RADIUS + 9)}
                stroke="#C08A4A"
                strokeWidth="1.8"
                markerEnd="url(#net-arrow)"
              />
              <text
                x={label.x}
                y={label.y + 4}
                textAnchor="middle"
                fontSize="12"
                fontWeight="700"
                fill="#8A5A22"
              >
                {edge.w}
              </text>
            </g>
          );
        })}

        {NET_LABELS.map((label, index) => {
          const position = NET_POS[index];
          return (
            <g key={`net-node-${label}`}>
              <circle
                cx={position.x}
                cy={position.y}
                r={NET_RADIUS}
                fill="#FDFBF7"
                stroke="#B77932"
                strokeWidth="2"
              />
              <text
                x={position.x}
                y={position.y + 6}
                textAnchor="middle"
                fontSize="17"
                fontWeight="700"
                fill="#2C2825"
              >
                {label}
              </text>
            </g>
          );
        })}

        <text x="24" y="376" fontSize="12.5" fill="#645D57">
          弧 &lt;A,B&gt; 与 &lt;B,A&gt; 是两条不同的边
        </text>
        <text x="24" y="396" fontSize="12.5" fill="#645D57">
          出度 = 以该顶点为起点的弧数
        </text>

        <text x="340" y="30" fontSize="15" fontWeight="700" fill="#2C2825">
          ② 邻接矩阵：vexs[4] + edges[4][4]
        </text>
        <text x="340" y="50" fontSize="12.5" fill="#78716C">
          对角线 0 · 无边 ∞ · 空间 O(|V|²)
        </text>

        <text x="340" y="82" fontSize="12.5" fontWeight="700" fill="#57534E">
          vexs[]
        </text>
        {NET_LABELS.map((label, index) => (
          <g key={`vex-${label}`}>
            <rect
              x={matrixX + index * cell}
              y="62"
              width={cell - 4}
              height="26"
              rx="4"
              fill="#EFF5F1"
              stroke="#B8D0C1"
            />
            <text
              x={matrixX + index * cell + (cell - 4) / 2}
              y="80"
              textAnchor="middle"
              fontSize="12.5"
              fontWeight="700"
              fill="#3D5C4A"
            >
              {label}
            </text>
          </g>
        ))}

        {NET_LABELS.map((label, column) => (
          <text
            key={`col-${label}`}
            x={matrixX + column * cell + (cell - 4) / 2}
            y={matrixY - 10}
            textAnchor="middle"
            fontSize="12.5"
            fontWeight="700"
            fill="#57534E"
          >
            {label}
          </text>
        ))}
        <text x={matrixX - 16} y={matrixY - 10} textAnchor="middle" fontSize="11" fill="#A89E92">
          i\j
        </text>

        {NET_LABELS.map((label, row) => (
          <text
            key={`row-${label}`}
            x={matrixX - 16}
            y={matrixY + row * cell + (cell - 4) / 2 + 4}
            textAnchor="middle"
            fontSize="12.5"
            fontWeight="700"
            fill="#57534E"
          >
            {label}
          </text>
        ))}

        {matrix.map((rowValues, row) =>
          rowValues.map((value, column) => {
            const isDiagonal = row === column;
            const isInf = value === '∞';
            return (
              <g key={`cell-${row}-${column}`}>
                <rect
                  x={matrixX + column * cell}
                  y={matrixY + row * cell}
                  width={cell - 4}
                  height={cell - 4}
                  rx="4"
                  fill={isDiagonal ? '#EFF5F1' : isInf ? '#FFFFFF' : '#FAF1E6'}
                  stroke={isDiagonal ? '#B8D0C1' : isInf ? '#EFEAE1' : '#E3C6A4'}
                />
                <text
                  x={matrixX + column * cell + (cell - 4) / 2}
                  y={matrixY + row * cell + (cell - 4) / 2 + 4}
                  textAnchor="middle"
                  fontSize="12.5"
                  fontWeight={isInf || isDiagonal ? '500' : '700'}
                  fill={isDiagonal ? '#3D5C4A' : isInf ? '#C8BFB2' : '#8A5A22'}
                >
                  {value}
                </text>
              </g>
            );
          })
        )}

        <text
          x={matrixX + 4 * cell + 12}
          y={matrixY - 10}
          fontSize="11"
          fontWeight="700"
          fill="#3D5C4A"
        >
          出度
        </text>
        {NET_LABELS.map((label, row) => (
          <g key={`out-${label}`}>
            <rect
              x={matrixX + 4 * cell + 8}
              y={matrixY + row * cell}
              width="34"
              height={cell - 4}
              rx="4"
              fill="#F7FBF8"
              stroke="#D8E4DB"
            />
            <text
              x={matrixX + 4 * cell + 25}
              y={matrixY + row * cell + (cell - 4) / 2 + 4}
              textAnchor="middle"
              fontSize="12.5"
              fontWeight="700"
              fill="#3D5C4A"
            >
              {outDegree[row]}
            </text>
          </g>
        ))}

        <text
          x={matrixX - 16}
          y={matrixY + 4 * cell + 20}
          textAnchor="middle"
          fontSize="11"
          fontWeight="700"
          fill="#3D5C4A"
        >
          入度
        </text>
        {NET_LABELS.map((label, column) => (
          <g key={`in-${label}`}>
            <rect
              x={matrixX + column * cell}
              y={matrixY + 4 * cell + 8}
              width={cell - 4}
              height="26"
              rx="4"
              fill="#F7FBF8"
              stroke="#D8E4DB"
            />
            <text
              x={matrixX + column * cell + (cell - 4) / 2}
              y={matrixY + 4 * cell + 26}
              textAnchor="middle"
              fontSize="12.5"
              fontWeight="700"
              fill="#3D5C4A"
            >
              {inDegree[column]}
            </text>
          </g>
        ))}

        <text x="340" y="376" fontSize="12.5" fill="#645D57">
          行和 = 出度，列和 = 入度，Σ行 = Σ列 = e = 6
        </text>
        <text x="340" y="396" fontSize="12.5" fill="#645D57">
          G.edges[0][3] = ∞：A 没有直达 D 的弧
        </text>

        <text x="660" y="30" fontSize="15" fontWeight="700" fill="#2C2825">
          ③ 邻接表：VNode + ArcNode
        </text>
        <text x="660" y="50" fontSize="12.5" fill="#78716C">
          4 个头结点 + 6 个边结点 · 空间 O(|V| + |E|)
        </text>

        {NET_LABELS.map((label, row) => {
          const y = rowY(row);
          const chain = NET_EDGES.filter((edge) => edge.u === row);
          return (
            <g key={`list-${label}`}>
              <rect
                x={listX}
                y={y}
                width="62"
                height="40"
                rx="6"
                fill="#EFF5F1"
                stroke="#B8D0C1"
              />
              <line x1={listX + 30} y1={y} x2={listX + 30} y2={y + 40} stroke="#B8D0C1" />
              <text
                x={listX + 15}
                y={y + 25}
                textAnchor="middle"
                fontSize="14"
                fontWeight="700"
                fill="#243B2E"
              >
                {label}
              </text>
              <text x={listX + 46} y={y + 25} textAnchor="middle" fontSize="13" fill="#3D5C4A">
                ●
              </text>
              <line
                x1={listX + 62}
                y1={y + 20}
                x2={chainX - 6}
                y2={y + 20}
                stroke="#A89E92"
                strokeWidth="1.4"
                markerEnd="url(#net-arrow-soft)"
              />

              {chain.map((edge, index) => {
                const x = chainX + index * arcW;
                return (
                  <g key={`arc-${edge.u}-${edge.v}`}>
                    <rect
                      x={x}
                      y={y}
                      width={arcW - 6}
                      height="40"
                      rx="6"
                      fill="#FFFCF7"
                      stroke="#D8D0C5"
                    />
                    <line x1={x + 28} y1={y} x2={x + 28} y2={y + 40} stroke="#E8E2D9" />
                    <line x1={x + 56} y1={y} x2={x + 56} y2={y + 40} stroke="#E8E2D9" />
                    <text x={x + 14} y={y + 17} textAnchor="middle" fontSize="9" fill="#A89E92">
                      adjvex
                    </text>
                    <text
                      x={x + 14}
                      y={y + 32}
                      textAnchor="middle"
                      fontSize="13"
                      fontWeight="700"
                      fill="#8A5A22"
                    >
                      {NET_LABELS[edge.v]}
                    </text>
                    <text x={x + 42} y={y + 17} textAnchor="middle" fontSize="9" fill="#A89E92">
                      weight
                    </text>
                    <text
                      x={x + 42}
                      y={y + 32}
                      textAnchor="middle"
                      fontSize="12.5"
                      fontWeight="700"
                      fill="#4A443F"
                    >
                      {edge.w}
                    </text>
                    <text x={x + 69} y={y + 17} textAnchor="middle" fontSize="9" fill="#A89E92">
                      next
                    </text>
                    <text x={x + 69} y={y + 32} textAnchor="middle" fontSize="12" fill="#4A443F">
                      ●
                    </text>
                    <line
                      x1={x + arcW - 6}
                      y1={y + 20}
                      x2={x + arcW + 6}
                      y2={y + 20}
                      stroke="#B8AFA4"
                      strokeWidth="1.4"
                      markerEnd="url(#net-arrow-soft)"
                    />
                  </g>
                );
              })}

              <text
                x={chainX + chain.length * arcW + 6}
                y={y + 26}
                fontSize="15"
                fontWeight="700"
                fill="#A89E92"
              >
                ∧
              </text>
            </g>
          );
        })}

        <text x="660" y="400" fontSize="12.5" fill="#645D57">
          链长 = 出度；D 的入度要扫全表或另建逆邻接表
        </text>
      </svg>
    </div>
  );
};

export const GraphTraversalSimulator: React.FC = () => {
  const [graphType, setGraphType] = useState<GraphType>('undirected');
  const [algorithm, setAlgorithm] = useState<Algorithm>('dfs');
  const [storageView, setStorageView] = useState<StorageView>('matrix');
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const runRef = useRef(0);

  const graph = useMemo(() => buildGraph(graphType), [graphType]);
  const steps = useMemo(() => generateSteps(graph, algorithm), [graph, algorithm]);
  const step = steps[Math.min(currentStep, steps.length - 1)] ?? steps[0];

  const stopPlay = useCallback(() => {
    runRef.current += 1;
    setIsPlaying(false);
  }, []);

  const nextStep = useCallback(() => {
    stopPlay();
    setCurrentStep((previous) => Math.min(previous + 1, steps.length - 1));
  }, [stopPlay, steps.length]);

  const previousStep = useCallback(() => {
    stopPlay();
    setCurrentStep((previous) => Math.max(previous - 1, 0));
  }, [stopPlay]);

  const resetStep = useCallback(() => {
    stopPlay();
    setCurrentStep(0);
  }, [stopPlay]);

  const togglePlay = useCallback(() => {
    runRef.current += 1;
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (currentStep >= steps.length - 1) setCurrentStep(0);
    setIsPlaying(true);
  }, [currentStep, isPlaying, steps.length]);

  const switchGraph = (type: GraphType) => {
    runRef.current += 1;
    setIsPlaying(false);
    setGraphType(type);
    setCurrentStep(0);
  };

  const switchAlgorithm = (next: Algorithm) => {
    runRef.current += 1;
    setIsPlaying(false);
    setAlgorithm(next);
    setCurrentStep(0);
  };

  useEffect(() => {
    if (!isPlaying) return;
    const runId = runRef.current;
    const timer = window.setInterval(() => {
      if (runId !== runRef.current) return;
      setCurrentStep((previous) => Math.min(previous + 1, steps.length - 1));
    }, 820);
    return () => window.clearInterval(timer);
  }, [isPlaying, steps.length]);

  useEffect(() => {
    if (isPlaying && currentStep >= steps.length - 1) setIsPlaying(false);
  }, [currentStep, isPlaying, steps.length]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        nextStep();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        previousStep();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [nextStep, previousStep]);

  const currentLabel = step.current === null ? '—' : graph.vertices[step.current];
  const edgeLabel = step.edge
    ? `${graph.vertices[step.edge[0]]} ${graph.directed ? '→' : '—'} ${graph.vertices[step.edge[1]]}`
    : '—';

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-4 shadow-sm">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
          <div>
            <h3 className="text-base font-bold text-[#2C2825]">图存储与 DFS / BFS 遍历交互实验室</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-[#645D57]">
              同一张图，切换两种存储视角与两种遍历策略；左中右三栏同步高亮，看清“当前顶点、扫描行、栈 / 队列”如何一一对应。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-sm font-semibold text-[#57534E]">
              步骤 {currentStep} / {steps.length - 1}
            </span>
            <span className="rounded-md bg-amber-50 px-2.5 py-1 font-mono text-sm font-semibold text-amber-800">
              u = {currentLabel}
            </span>
            <span className="rounded-md bg-emerald-50 px-2.5 py-1 font-mono text-sm font-semibold text-emerald-800">
              边 = {edgeLabel}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <div className="rounded-xl border border-[#E6DFD3] bg-white p-3">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Network className="h-4 w-4" />
              图类型
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => switchGraph('undirected')}
                className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                  graphType === 'undirected'
                    ? 'border-[#6B8E78] bg-[#6B8E78] text-white shadow-sm'
                    : 'border-[#D8D0C5] bg-[#FDFBF7] text-[#4A443F] hover:bg-[#F3EFE8]'
                }`}
              >
                无向图示例
              </button>
              <button
                type="button"
                onClick={() => switchGraph('directed')}
                className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                  graphType === 'directed'
                    ? 'border-[#6B8E78] bg-[#6B8E78] text-white shadow-sm'
                    : 'border-[#D8D0C5] bg-[#FDFBF7] text-[#4A443F] hover:bg-[#F3EFE8]'
                }`}
              >
                有向图示例
              </button>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#78716C]">
              {graphType === 'undirected'
                ? '无向边没有箭头：A—B 与 B—A 是同一条边，矩阵对称，邻接表每条边存两次。'
                : '有向边带箭头：A→B 不代表 B→A，矩阵不一定对称，邻接表只保存出边。'}
            </p>
          </div>

          <div className="rounded-xl border border-[#E6DFD3] bg-white p-3">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <GitBranch className="h-4 w-4" />
              遍历算法
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => switchAlgorithm('dfs')}
                className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                  algorithm === 'dfs'
                    ? 'border-[#B77932] bg-[#B77932] text-white shadow-sm'
                    : 'border-[#D8D0C5] bg-[#FDFBF7] text-[#4A443F] hover:bg-[#F3EFE8]'
                }`}
              >
                DFS 深度优先遍历
              </button>
              <button
                type="button"
                onClick={() => switchAlgorithm('bfs')}
                className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                  algorithm === 'bfs'
                    ? 'border-[#B77932] bg-[#B77932] text-white shadow-sm'
                    : 'border-[#D8D0C5] bg-[#FDFBF7] text-[#4A443F] hover:bg-[#F3EFE8]'
                }`}
              >
                BFS 广度优先遍历
              </button>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#78716C]">
              {algorithm === 'dfs'
                ? 'DFS 沿一条路深入，撞墙后回溯；右侧追踪递归调用栈。'
                : 'BFS 按层向外扩散；右侧追踪先进先出队列。'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-[#EFEAE1] pt-3">
          <button
            type="button"
            onClick={previousStep}
            disabled={currentStep === 0}
            className="inline-flex items-center gap-1 rounded-lg bg-[#F3EFE8] px-3 py-1.5 text-sm font-semibold text-[#3F3A36] transition hover:bg-[#E7E0D5] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ChevronLeft className="h-4 w-4" />
            上一步
          </button>
          <button
            type="button"
            onClick={togglePlay}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {isPlaying ? '暂停' : '自动播放'}
          </button>
          <button
            type="button"
            onClick={nextStep}
            disabled={currentStep === steps.length - 1}
            className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-45"
          >
            下一步
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={resetStep}
            className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-[#3F3A36] transition hover:bg-[#F3EFE8]"
            title="重置到第 0 步"
          >
            <RotateCcw className="h-4 w-4" />
            重置
          </button>
          <span className="ml-auto hidden text-sm text-[#8C837A] sm:inline">
            支持键盘 ← / → 单步控制
          </span>
        </div>
      </div>

      <div
        className={`flex min-h-[54px] items-center gap-3 rounded-lg border-l-4 px-4 py-3 text-[15px] leading-relaxed text-[#2C2825] ${
          step.phase === 'done'
            ? 'border-emerald-700 bg-emerald-50/70'
            : step.phase === 'skip'
              ? 'border-[#B8AFA4] bg-[#F8F7F4]'
              : 'border-amber-600 bg-[#FDFBF7]'
        }`}
      >
        <span className="shrink-0 rounded-md bg-[#2C2825] px-2 py-0.5 text-sm font-semibold text-white">
          {PHASE_LABEL[step.phase]}
        </span>
        <span>{step.desc}</span>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-4 shadow-sm xl:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE1] pb-2">
            <div className="flex items-center gap-2 text-sm font-bold text-[#2C2825]">
              <Network className="h-4 w-4 text-amber-700" />
              交互式 SVG 拓扑图画布
            </div>
            <span className="rounded-md bg-[#F3EFE8] px-2 py-0.5 font-mono text-sm text-[#57534E]">
              {graph.directed ? '有向图' : '无向图'} · {graph.vertices.length} 顶点 / {graph.edges.length} 边
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#EFEAE1] bg-[#FAF8F5] p-2">
            <TopologyCanvas graph={graph} step={step} />
          </div>

          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DFD3] bg-[#FDFBF7] px-2.5 py-1 text-sm text-[#57534E]">
              <span className="h-2.5 w-2.5 rounded-full border border-[#CFC5B8] bg-[#F3EFE8]" />
              未访问
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-sm text-amber-900">
              <span className="h-2.5 w-2.5 rounded-full bg-[#F7E6C8]" />
              当前访问
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B8D0C1] bg-[#EFF5F1] px-2.5 py-1 text-sm text-[#3D5C4A]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#7FA38D]" />
              已访问
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DFD3] bg-white px-2.5 py-1 text-sm text-[#8A5A22]">
              <span className="h-0.5 w-4 rounded bg-[#B77932]" />
              当前探索边
            </span>
          </div>

          <div className="rounded-lg bg-[#F8F7F4] px-3 py-2.5 text-sm leading-relaxed text-[#57534E]">
            {graph.directed
              ? '箭头方向就是边的方向：扫描 u 时只沿着 u 的出边前进；因此同样的顶点集合，从 A 出发不一定能回到 A。'
              : '无向边可以双向通行：扫描 u 时，邻接表里会同时出现两个方向的邻居；回到来路时靠 visited 跳过。'}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-4 shadow-sm xl:col-span-3">
          <div className="flex flex-col gap-2 border-b border-[#EFEAE1] pb-2">
            <div className="flex items-center gap-2 text-sm font-bold text-[#2C2825]">
              <Table2 className="h-4 w-4 text-amber-700" />
              存储结构实时映射
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setStorageView('matrix')}
                className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-sm font-semibold transition ${
                  storageView === 'matrix'
                    ? 'border-[#B77932] bg-amber-50 text-amber-900'
                    : 'border-[#D8D0C5] bg-[#FDFBF7] text-[#57534E] hover:bg-[#F3EFE8]'
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                邻接矩阵二维表
              </button>
              <button
                type="button"
                onClick={() => setStorageView('list')}
                className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-sm font-semibold transition ${
                  storageView === 'list'
                    ? 'border-[#B77932] bg-amber-50 text-amber-900'
                    : 'border-[#D8D0C5] bg-[#FDFBF7] text-[#57534E] hover:bg-[#F3EFE8]'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                邻接表链表结构
              </button>
            </div>
          </div>

          {storageView === 'matrix' ? (
            <MatrixView graph={graph} step={step} />
          ) : (
            <AdjacencyListView graph={graph} step={step} />
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-3 xl:col-span-4">
          <div className="rounded-2xl border border-[#E6DFD3] bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-bold text-[#2C2825]">
              <Layers className="h-4 w-4 text-amber-700" />
              辅助数据结构实时追踪器
            </div>
            <div className="mt-3">
              <TrackerPanel graph={graph} step={step} algorithm={algorithm} />
            </div>
          </div>

          <CodePanel algorithm={algorithm} activeLine={step.line} />
        </div>
      </div>
    </div>
  );
};

/* ── 第二阶：单步建图实验室 ── */
const LAB_VERTICES = ['0', '1', '2', '3', '4'];
const LAB_EDGES: Array<[number, number]> = [
  [0, 1],
  [0, 3],
  [1, 2],
  [2, 3],
  [2, 4],
  [3, 4],
];
const LAB_POS = [
  { x: 58, y: 100 },
  { x: 166, y: 34 },
  { x: 296, y: 72 },
  { x: 330, y: 152 },
  { x: 168, y: 156 },
];
const LAB_RADIUS = 17;

const formatLabEdges = (edges: Array<[number, number]>) =>
  `edges = [${edges.map(([u, v]) => `(${u}, ${v})`).join(', ')}]`;

const buildLabListCode = (method: 'head' | 'tail', directed: boolean): string[] => [
  '# ===== 课堂结构：ArcNode / VNode / AdjGraph =====',
  'class ArcNode:',
  '    def __init__(self, adjvex, weight=1, nextarc=None):',
  '        self.adjvex = adjvex',
  '        self.weight = weight          # 不带权图统一为 1',
  '        self.nextarc = nextarc',
  '',
  'class VNode:',
  '    def __init__(self, data=""):',
  '        self.data = data',
  '        self.firstarc = None',
  '',
  'class AdjGraph:',
  '    def __init__(self, n=0):',
  '        self.n = n',
  '        self.e = 0',
  '        self.adjlist = [VNode() for _ in range(n)]',
  '',
  method === 'head'
    ? '# ===== 头插法：先挂旧链头，再改 firstarc，O(1) ====='
    : '# ===== 尾插法：沿链走到表尾，再改 p.nextarc，O(deg) =====',
  'def add_arc(G, u, v, weight=1):',
  '    node = ArcNode(adjvex=v, weight=weight)',
  ...(method === 'head'
    ? ['    node.nextarc = G.adjlist[u].firstarc', '    G.adjlist[u].firstarc = node']
    : [
        '    if G.adjlist[u].firstarc is None:',
        '        G.adjlist[u].firstarc = node',
        '    else:',
        '        p = G.adjlist[u].firstarc',
        '        while p.nextarc is not None:',
        '            p = p.nextarc',
        '        p.nextarc = node',
      ]),
  '',
  'n = 5',
  'G = AdjGraph(n)',
  'for i in range(n):',
  '    G.adjlist[i].data = str(i)',
  'edges = [(0, 1), (0, 3), (1, 2), (2, 3), (2, 4), (3, 4)]',
  'for u, v in edges:',
  '    add_arc(G, u, v)',
  directed ? '    # 有向图：只存 u → v 这一条出边' : '    add_arc(G, v, u)      # 无向图：反向再存一次',
];

const LAB_MATRIX_UNDIRECTED = [
  '# ===== 课堂结构：MatGraph / VType =====',
  '# 1. 初始化 MatGraph：顶点表 + 5×5 边矩阵清零',
  'MAXVEX = 100',
  'G = MatGraph()',
  'G.n = 5',
  'for i in range(G.n):',
  '    G.vexs[i] = VType(i, str(i))',
  '    for j in range(G.n):',
  '        G.edges[i][j] = 0',
  '',
  '# 2. 加边：直接按行列坐标写入，O(1)',
  'def add_edge(G, u, v, weight=1):',
  '    G.edges[u][v] = weight',
  '    G.edges[v][u] = weight   # 无向图：沿对角线对称',
  '',
  '# 3. 依次加入 6 条边',
  'edges = [(0, 1), (0, 3), (1, 2), (2, 3), (2, 4), (3, 4)]',
  'for u, v in edges:',
  '    add_edge(G, u, v)',
  '',
  '# 4. 判边：G.edges[0][4] == 0 → 不相邻',
];
const LAB_MATRIX_DIRECTED = LAB_MATRIX_UNDIRECTED.map((line) =>
  line.includes('G.edges[v][u]') ? '    # 有向图：只写 G.edges[u][v]，矩阵不一定对称' : line
);

const CodeBlock: React.FC<{ lines: string[]; lang?: string }> = ({ lines, lang }) => (
  <div className="w-full overflow-x-auto rounded-xl bg-[#0F172A] p-4 font-mono text-[15px] leading-relaxed text-slate-200">
    {lang && (
      <div className="mb-2 text-sm font-semibold text-slate-400 uppercase tracking-wider">{lang}</div>
    )}
    {lines.map((line, index) => (
      <div key={index} className="flex gap-3 whitespace-pre">
        <span className="w-6 shrink-0 select-none text-right text-sm text-slate-500">{index + 1}</span>
        <span className="min-w-0">{line || ' '}</span>
      </div>
    ))}
  </div>
);

const labGeometry = (u: number, v: number) => {
  const from = LAB_POS[u];
  const to = LAB_POS[v];
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  return {
    x1: from.x + (dx / length) * (LAB_RADIUS + 2),
    y1: from.y + (dy / length) * (LAB_RADIUS + 2),
    x2: to.x - (dx / length) * (LAB_RADIUS + 8),
    y2: to.y - (dy / length) * (LAB_RADIUS + 8),
  };
};

const PtrArrow: React.FC<{ active?: boolean }> = ({ active }) => (
  <svg width="16" height="10" viewBox="0 0 16 10" className="shrink-0" aria-hidden="true">
    <line
      x1="0"
      y1="5"
      x2="11"
      y2="5"
      stroke={active ? '#C2410C' : '#C8BFB2'}
      strokeWidth={active ? 2 : 1.5}
    />
    <path d="M11 2 L15 5 L11 8 Z" fill={active ? '#C2410C' : '#C8BFB2'} />
  </svg>
);

const BuildGraphLab: React.FC = () => {
  const [mode, setMode] = useState<'list' | 'matrix'>('list');
  const [directed, setDirected] = useState(false);
  const [method, setMethod] = useState<'head' | 'tail'>('head');
  const [edges, setEdges] = useState<Array<[number, number]>>(LAB_EDGES);
  const [added, setAdded] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [pendingFrom, setPendingFrom] = useState<number | null>(null);
  const [hoverVertex, setHoverVertex] = useState<number | null>(null);
  const runRef = useRef(0);

  const total = edges.length;
  const baseCode =
    mode === 'list'
      ? buildLabListCode(method, directed)
      : directed
        ? LAB_MATRIX_DIRECTED
        : LAB_MATRIX_UNDIRECTED;
  const code = baseCode.map((line) => (line.startsWith('edges = [') ? formatLabEdges(edges) : line));

  const highlightTokens =
    added === 0
      ? ['G = AdjGraph(n)', 'G = MatGraph()']
      : added >= total
        ? ['# 4.', '# 有向图：只存', '# 无向图：反向再存']
        : mode === 'list'
          ? method === 'head'
            ? [
                'node = ArcNode',
                'node.nextarc = G.adjlist[u].firstarc',
                'G.adjlist[u].firstarc = node',
              ]
            : ['node = ArcNode', 'firstarc is None', 'p.nextarc = node', 'firstarc = node']
          : ['G.edges[u][v] = weight', 'G.edges[v][u] = weight'];

  const activeLines = new Set<number>();
  code.forEach((line, index) => {
    if (highlightTokens.some((token) => line.includes(token))) activeLines.add(index + 1);
  });

  const focusEdge = added > 0 ? edges[added - 1] : null;

  const chains = useMemo(() => {
    const result: number[][] = LAB_VERTICES.map(() => []);
    for (const [u, v] of edges.slice(0, added)) {
      if (method === 'head') {
        result[u].unshift(v);
        if (!directed) result[v].unshift(u);
      } else {
        result[u].push(v);
        if (!directed) result[v].push(u);
      }
    }
    return result;
  }, [edges, added, directed, method]);

  const matrix = useMemo(() => {
    const n = LAB_VERTICES.length;
    const result = Array.from({ length: n }, () => Array<number>(n).fill(0));
    for (const [u, v] of edges.slice(0, added)) {
      result[u][v] = 1;
      if (!directed) result[v][u] = 1;
    }
    return result;
  }, [edges, added, directed]);

  const stop = useCallback(() => {
    runRef.current += 1;
    setIsPlaying(false);
  }, []);

  const togglePlay = useCallback(() => {
    runRef.current += 1;
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (added >= total) setAdded(0);
    setIsPlaying(true);
  }, [added, isPlaying, total]);

  useEffect(() => {
    if (!isPlaying) return;
    const runId = runRef.current;
    const timer = window.setInterval(() => {
      if (runId !== runRef.current) return;
      setAdded((previous) => Math.min(previous + 1, total));
    }, 700);
    return () => window.clearInterval(timer);
  }, [isPlaying, total]);

  useEffect(() => {
    if (isPlaying && added >= total) setIsPlaying(false);
  }, [added, isPlaying, total]);

  const switchDirected = (next: boolean) => {
    stop();
    setDirected(next);
    setAdded(0);
    setPendingFrom(null);
    setHoverVertex(null);
  };

  const switchMethod = (next: 'head' | 'tail') => {
    stop();
    setMethod(next);
    setPendingFrom(null);
  };

  const stepBack = () => {
    stop();
    setAdded((previous) => Math.max(previous - 1, 0));
    setPendingFrom(null);
  };

  const handleVertexClick = (index: number) => {
    if (pendingFrom === null) {
      setPendingFrom(index);
      return;
    }
    if (pendingFrom === index) {
      setPendingFrom(null);
      return;
    }
    stop();
    const next = [...edges.slice(0, added), [pendingFrom, index] as [number, number]];
    setEdges(next);
    setAdded(next.length);
    setPendingFrom(null);
  };

  const inDegree = (index: number) =>
    edges.slice(0, added).filter(([, v]) => v === index).length;

  const touched = new Set<number>();
  for (const [u, v] of edges.slice(0, added)) {
    touched.add(u);
    touched.add(v);
  }
  const focusVertices = focusEdge ? [focusEdge[0], focusEdge[1]] : [];

  const narration = (() => {
    if (added === 0) {
      return '还没有加边：adjlist[0..4] 的 firstarc 全是 None（^），拓扑图上所有边都是虚线。点击图上任意两个顶点，可以自己加一条边。';
    }
    if (added >= total) {
      return `本组 ${total} 条边全部加完：${directed ? '有向图每条弧只存 1 次。' : '无向图每条边存 2 次。'}${
        mode === 'list'
          ? method === 'head'
            ? '头插法链中顺序与加边顺序相反，这正是“邻接表表示不唯一”的来源。'
            : '尾插法链中顺序与加边顺序一致，代价是每次都要沿链走到表尾。'
          : ''
      }`;
    }
    const [u, v] = edges[added - 1];
    if (mode === 'matrix') {
      return directed
        ? `正在写有向边 <${u}, ${v}>：G.edges[${u}][${v}] = 1，只占一个格子。`
        : `正在写无向边 (${u}, ${v})：G.edges[${u}][${v}] 与 G.edges[${v}][${u}] 同时置 1，沿对角线对称。`;
    }
    const where = method === 'head' ? '最前面' : '末尾';
    if (directed) {
      return `正在加有向边 <${u}, ${v}>：新建 [${v} | 1]，${
        method === 'head'
          ? 'node.nextarc 先勾住旧链头，再让 firstarc 指向新结点'
          : '沿链走到表尾，让 p.nextarc 指向新结点'
      }，挂到 v${u} 链表${where}（只存出边）。`;
    }
    return `正在加无向边 (${u}, ${v})：新建 [${v} | 1] 挂到 v${u} 链表${where}，同时新建 [${u} | 1] 挂到 v${v} 链表${where}。`;
  })();

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <Code2 className="h-5 w-5 text-amber-700" />
        <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
          第二阶：单步建图实验室
        </h2>
      </div>
      <p className="text-[15px] leading-relaxed text-[#57534E]">
        把“代码怎么写”和“内存长什么样”绑在同一帧里：每点一次<strong>下一步</strong>，左侧高亮
        <code className="mx-1 rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">add_arc</code>
        的三行指针操作，右上拓扑图点亮这条边，右下邻接表同步生长。切换<strong>头插法 / 尾插法</strong>可实时对比链表顺序，
        也可以<strong>直接点图上两个顶点</strong>添加自定义边。
      </p>

      <div className="rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 border-b border-[#EFEAE1] pb-3">
          <div className="inline-flex rounded-lg border border-[#D8D0C5] bg-white p-0.5">
            <button
              type="button"
              onClick={() => setMode('list')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-sm font-semibold transition ${
                mode === 'list'
                  ? 'bg-[#B77932] text-white shadow-sm'
                  : 'text-[#57534E] hover:bg-[#F3EFE8]'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              邻接表
            </button>
            <button
              type="button"
              onClick={() => setMode('matrix')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-sm font-semibold transition ${
                mode === 'matrix'
                  ? 'bg-[#B77932] text-white shadow-sm'
                  : 'text-[#57534E] hover:bg-[#F3EFE8]'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              邻接矩阵
            </button>
          </div>
          <div className="inline-flex rounded-lg border border-[#D8D0C5] bg-white p-0.5">
            <button
              type="button"
              onClick={() => switchDirected(false)}
              className={`rounded-md px-2.5 py-1.5 text-sm font-semibold transition ${
                !directed ? 'bg-[#6B8E78] text-white shadow-sm' : 'text-[#57534E] hover:bg-[#F3EFE8]'
              }`}
            >
              无向图 G1
              <span className="ml-1 text-[10px] font-normal opacity-80">每边存 2 次</span>
            </button>
            <button
              type="button"
              onClick={() => switchDirected(true)}
              className={`rounded-md px-2.5 py-1.5 text-sm font-semibold transition ${
                directed ? 'bg-[#6B8E78] text-white shadow-sm' : 'text-[#57534E] hover:bg-[#F3EFE8]'
              }`}
            >
              有向图 G2
              <span className="ml-1 text-[10px] font-normal opacity-80">只存出边</span>
            </button>
          </div>
          {mode === 'list' && (
            <div className="inline-flex rounded-lg border border-[#D8D0C5] bg-white p-0.5">
              <button
                type="button"
                onClick={() => switchMethod('head')}
                className={`rounded-md px-2.5 py-1.5 text-sm font-semibold transition ${
                  method === 'head' ? 'bg-[#B77932] text-white shadow-sm' : 'text-[#57534E] hover:bg-[#F3EFE8]'
                }`}
              >
                头插法 O(1)
                <span className="ml-1 text-[10px] font-normal opacity-80">逆序</span>
              </button>
              <button
                type="button"
                onClick={() => switchMethod('tail')}
                className={`rounded-md px-2.5 py-1.5 text-sm font-semibold transition ${
                  method === 'tail' ? 'bg-[#B77932] text-white shadow-sm' : 'text-[#57534E] hover:bg-[#F3EFE8]'
                }`}
              >
                尾插法 O(deg)
                <span className="ml-1 text-[10px] font-normal opacity-80">顺序</span>
              </button>
            </div>
          )}
          <span className="ml-auto rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-sm font-semibold text-[#57534E]">
            已加入 {added} / {total} 条边
          </span>
        </div>

        <div className="mt-3 grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
          <div className="flex flex-col gap-3 lg:col-span-5">
            <div className="rounded-xl border border-[#E6DFD3] bg-white p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#2C2825]">
                  <Code2 className="h-4 w-4 text-amber-700" />
                  {mode === 'list' ? '邻接表建图代码' : '邻接矩阵建图代码'}
                </span>
                <span className="font-mono text-xs text-[#8C837A]">
                  {mode === 'list'
                    ? `${method === 'head' ? '头插法 · 逆序' : '尾插法 · 顺序'} · ${directed ? '只存出边' : '双向写入'}`
                    : directed
                      ? '有向图 · 只存出边'
                      : '无向图 · 双向写入'}
                </span>
              </div>
              <div className="w-full overflow-x-auto rounded-lg bg-[#0F172A] py-1.5 font-mono text-[10px] leading-4 text-slate-200">
                {code.map((line, index) => {
                  const lineNumber = index + 1;
                  const isActive = activeLines.has(lineNumber);
                  return (
                    <div
                      key={lineNumber}
                      className={`flex w-full gap-2 border-l-[3px] px-2.5 py-px whitespace-pre transition-colors ${
                        isActive
                          ? 'border-amber-400 bg-amber-500/20 text-white'
                          : 'border-transparent'
                      }`}
                    >
                      <span className="w-5 shrink-0 select-none text-right text-xs text-slate-500">
                        {lineNumber}
                      </span>
                      <span>{line || ' '}</span>
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-xs leading-5 text-[#7A4E1D]">
                <strong className="text-[#8A4B12]">人话解说：</strong>
                {narration}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E6DFD3] bg-[#FDFBF7] p-3">
              <button
                type="button"
                onClick={stepBack}
                disabled={added === 0}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-[#3F3A36] transition hover:bg-[#F3EFE8] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ChevronLeft className="h-4 w-4" />
                上一步
              </button>
              <button
                type="button"
                onClick={() => {
                  stop();
                  setAdded((previous) => Math.min(previous + 1, total));
                }}
                disabled={added >= total}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ChevronRight className="h-4 w-4" />
                下一步 · 单步加边
              </button>
              <button
                type="button"
                onClick={togglePlay}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {isPlaying ? '暂停' : '自动播放'}
              </button>
              <button
                type="button"
                onClick={() => {
                  stop();
                  setAdded(0);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-[#3F3A36] transition hover:bg-[#F3EFE8]"
              >
                <RotateCcw className="h-4 w-4" />
                重置
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-3 lg:col-span-7">
            <div className="rounded-xl border border-[#E6DFD3] bg-white p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#2C2825]">
                  <Network className="h-4 w-4 text-amber-700" />
                  拓扑图 · 已加入的边
                </span>
                <span className="font-mono text-xs text-[#8C837A]">
                  {pendingFrom === null
                    ? focusEdge
                      ? `当前 (${focusEdge[0]}, ${focusEdge[1]})`
                      : '点击两个顶点加自定义边'
                    : `已选 v${pendingFrom}，再点一个顶点`}
                </span>
              </div>
              <div className="overflow-x-auto rounded-lg border border-[#EFEAE1] bg-[#FAF8F5] p-1.5">
                <svg
                  viewBox="0 0 420 190"
                  role="img"
                  aria-label="建图过程拓扑图"
                  className="h-[190px] w-full min-w-[300px] select-none"
                >
                  <defs>
                    <marker
                      id="lab-arrow"
                      markerWidth="8"
                      markerHeight="8"
                      refX="6.5"
                      refY="4"
                      orient="auto"
                    >
                      <path d="M 0 0 L 8 4 L 0 8 z" fill="#6B8E78" />
                    </marker>
                  </defs>
                  {edges.map(([u, v], index) => {
                    const geometry = labGeometry(u, v);
                    const isAdded = index < added;
                    const isFocus =
                      focusEdge !== null && focusEdge[0] === u && focusEdge[1] === v;
                    const isHoverEdge =
                      isAdded && hoverVertex !== null && (u === hoverVertex || v === hoverVertex);
                    const color = isFocus
                      ? '#B77932'
                      : isHoverEdge
                        ? '#C2410C'
                        : isAdded
                          ? '#6B8E78'
                          : '#D8D0C5';
                    return (
                      <line
                        key={`lab-edge-${index}-${u}-${v}`}
                        x1={geometry.x1}
                        y1={geometry.y1}
                        x2={geometry.x2}
                        y2={geometry.y2}
                        stroke={color}
                        strokeWidth={isFocus ? 3.4 : isHoverEdge ? 3 : isAdded ? 2.6 : 1.6}
                        strokeDasharray={isAdded ? undefined : '5 4'}
                        strokeLinecap="round"
                        markerEnd={directed ? 'url(#lab-arrow)' : undefined}
                        opacity={isAdded ? 1 : 0.75}
                      />
                    );
                  })}
                  {LAB_VERTICES.map((label, index) => {
                    const position = LAB_POS[index];
                    const isFocus = focusVertices.includes(index);
                    const isTouched = touched.has(index);
                    const isPending = pendingFrom === index;
                    const isHovered = hoverVertex === index;
                    const badge = directed
                      ? `出${chains[index].length} 入${inDegree(index)}`
                      : `度${chains[index].length}`;
                    return (
                      <g
                        key={`lab-node-${label}`}
                        onClick={() => handleVertexClick(index)}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={position.x}
                          cy={position.y}
                          r={LAB_RADIUS}
                          fill={
                            isPending
                              ? '#FBE7C6'
                              : isFocus
                                ? '#F7E6C8'
                                : isHovered
                                  ? '#FDEBD8'
                                  : isTouched
                                    ? '#EFF5F1'
                                    : '#F3EFE8'
                          }
                          stroke={
                            isPending || isFocus
                              ? '#B77932'
                              : isHovered
                                ? '#C2410C'
                                : isTouched
                                  ? '#7FA38D'
                                  : '#CFC5B8'
                          }
                          strokeWidth={isPending || isFocus ? 3 : 2}
                          strokeDasharray={isPending ? '4 3' : undefined}
                        />
                        <text
                          x={position.x}
                          y={position.y + 5}
                          textAnchor="middle"
                          fontSize="14"
                          fontWeight="700"
                          fill="#2C2825"
                        >
                          {label}
                        </text>
                        <text
                          x={position.x}
                          y={position.y + LAB_RADIUS + 11}
                          textAnchor="middle"
                          fontSize="9"
                          fontWeight="600"
                          fill="#8C837A"
                        >
                          {badge}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
              <p className="mt-1.5 text-xs leading-5 text-[#78716C]">
                {pendingFrom !== null
                  ? `已选中顶点 v${pendingFrom}：再点任意另一个顶点，就会立刻添加一条自定义边并同步生长链表。`
                  : '直接点击图上两个顶点可添加自定义边；把鼠标移到下方某一行 adjlist[i]，这张图会同步点亮顶点 i 及其所有邻接边。'}
              </p>
            </div>

            <div className="rounded-xl border border-[#E6DFD3] bg-white p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#2C2825]">
                  {mode === 'list' ? (
                    <List className="h-4 w-4 text-amber-700" />
                  ) : (
                    <Table2 className="h-4 w-4 text-amber-700" />
                  )}
                  {mode === 'list' ? '邻接表 · 头结点与边结点' : '邻接矩阵 · 5 × 5'}
                </span>
                <span className="font-mono text-xs text-[#8C837A]">
                  {mode === 'list'
                    ? `边结点 ${directed ? added : added * 2} 个`
                    : `1 的个数 ${matrix.flat().filter(Boolean).length}`}
                </span>
              </div>
              {mode === 'list' ? (
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 px-1 text-[10px] text-[#8C837A]">
                    <span className="font-mono">头结点 [data | firstarc]</span>
                    <span className="font-mono">边结点 [adjvex | weight:1 | next]</span>
                    <span className="ml-auto font-mono">^ = None</span>
                  </div>
                  {LAB_VERTICES.map((label, index) => {
                    const chain = chains[index];
                    const isNewRow =
                      focusEdge !== null &&
                      added > 0 &&
                      (focusEdge[0] === index || (!directed && focusEdge[1] === index));
                    const newIndex = method === 'head' ? 0 : chain.length - 1;
                    return (
                      <div
                        key={`chain-${label}`}
                        onMouseEnter={() => setHoverVertex(index)}
                        onMouseLeave={() => setHoverVertex(null)}
                        className={`flex items-center gap-1 overflow-x-auto rounded-lg border px-2.5 py-1.5 transition-colors ${
                          hoverVertex === index
                            ? 'border-[#C2410C] bg-[#FDF3E7]'
                            : 'border-[#E8E2D9] bg-[#FDFBF7]'
                        }`}
                      >
                        <div className="inline-flex h-6 shrink-0 overflow-hidden rounded-md border border-[#B8D0C1] font-mono text-[11px]">
                          <span className="flex items-center bg-[#EFF5F1] px-1.5 font-bold text-[#3D5C4A]">
                            {label}
                          </span>
                          <span className="flex items-center border-l border-[#B8D0C1] bg-white px-1 text-[#8C837A]">
                            ●
                          </span>
                        </div>
                        <PtrArrow active={isNewRow && method === 'head' && chain.length > 0} />
                        {chain.length === 0 ? (
                          <span className="font-mono text-[11px] text-[#B8AFA4]">^ (None)</span>
                        ) : (
                          <>
                            {chain.map((neighbor, chainIndex) => {
                              const isNew = isNewRow && chainIndex === newIndex;
                              const arrowActive =
                                isNewRow &&
                                (method === 'head'
                                  ? chainIndex === 0
                                  : chainIndex >= chain.length - 2);
                              return (
                                <Fragment key={`chain-${label}-${chainIndex}-${neighbor}`}>
                                  <div
                                    className={`inline-flex h-6 shrink-0 overflow-hidden rounded-md border font-mono text-[11px] ${
                                      isNew
                                        ? 'border-orange-400 ring-1 ring-orange-300'
                                        : 'border-[#E6DFD3]'
                                    }`}
                                  >
                                    <span
                                      className={`flex items-center px-1.5 font-semibold ${
                                        isNew ? 'bg-orange-50 text-orange-800' : 'bg-white text-[#4A443F]'
                                      }`}
                                    >
                                      {neighbor}
                                    </span>
                                    <span className="flex items-center border-l border-[#EFEAE1] bg-white px-1 text-[#8C837A]">
                                      1
                                    </span>
                                    <span className="flex items-center border-l border-[#EFEAE1] bg-white px-1 text-[#8C837A]">
                                      ●
                                    </span>
                                  </div>
                                  {isNew && (
                                    <span className="rounded bg-orange-100 px-1 text-[9px] font-bold text-orange-700">
                                      NEW
                                    </span>
                                  )}
                                  <PtrArrow active={arrowActive} />
                                </Fragment>
                              );
                            })}
                            <span className="font-mono text-[11px] text-[#B8AFA4]">^ (None)</span>
                          </>
                        )}
                        <span className="ml-auto shrink-0 rounded bg-[#F3EFE8] px-1.5 py-0.5 font-mono text-[10px] text-[#78716C]">
                          {directed ? `出${chain.length} 入${inDegree(index)}` : `度 ${chain.length}`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="border-collapse text-center text-xs">
                    <thead>
                      <tr>
                        <th className="h-8 w-8 border border-[#EFEAE1] bg-[#F8F7F4] font-mono text-xs text-[#8C837A]">
                          i\j
                        </th>
                        {LAB_VERTICES.map((label) => (
                          <th
                            key={`lab-col-${label}`}
                            className="h-8 w-8 border border-[#EFEAE1] bg-[#F8F7F4] font-bold text-[#57534E]"
                          >
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {LAB_VERTICES.map((rowLabel, row) => (
                        <tr key={`lab-row-${rowLabel}`}>
                          <th className="h-8 w-8 border border-[#EFEAE1] bg-[#F8F7F4] font-bold text-[#57534E]">
                            {rowLabel}
                          </th>
                          {LAB_VERTICES.map((_, column) => {
                            const value = matrix[row][column];
                            const isFocus =
                              focusEdge !== null &&
                              ((focusEdge[0] === row && focusEdge[1] === column) ||
                                (!directed &&
                                  focusEdge[0] === column &&
                                  focusEdge[1] === row));
                            return (
                              <td
                                key={`lab-cell-${row}-${column}`}
                                className={`h-8 w-8 border border-[#EFEAE1] font-mono ${
                                  isFocus
                                    ? 'bg-amber-300 font-bold text-amber-950'
                                    : value
                                      ? 'bg-amber-50 font-bold text-amber-800'
                                      : 'text-[#C8BFB2]'
                                }`}
                              >
                                {value}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="mt-1.5 text-xs leading-5 text-[#78716C]">
                {mode === 'list'
                  ? '头结点存 data + firstarc；边结点存 adjvex + weight + nextarc。无向图每条边挂两次，所以边结点数是 2e。'
                  : '无向图沿对角线对称，1 的个数是 2e；有向图只写一个方向，1 的个数是 e。对角线始终为 0。'}
              </p>
            </div>

          </div>

        </div>
      </div>

    </section>
  );
};

const COMPARISON_ROWS = [
  {
    item: '存储空间',
    matrix: 'O(n²)：无论实际有多少条边，都要准备 n×n 个格子。',
    list: 'O(n + e)：只保存顶点表与真实存在的边结点。',
  },
  {
    item: '判断 (u, v) 是否有边',
    matrix: 'O(1)：直接读 A[u][v]。',
    list: 'O(deg(u))：沿 u 的边表链表逐个数。',
  },
  {
    item: '枚举 u 的所有邻接点',
    matrix: 'O(n)：必须扫完整行，即使只有少数 1。',
    list: 'O(deg(u))：链有多长就扫多长。',
  },
  {
    item: '遍历整张图',
    matrix: 'O(n²)：每个顶点都要扫一行。',
    list: 'O(n + e)：每条边只被检查常数次。',
  },
  {
    item: '适用图型',
    matrix: '稠密图（e 接近 n²），或需要频繁判边。',
    list: '稀疏图（e 远小于 n²），或需要频繁枚举邻居。',
  },
  {
    item: '无向图对称性',
    matrix: '一定对称：A[i][j] = A[j][i]。',
    list: '同一条边在两端各存一次。',
  },
  {
    item: '有向图度数',
    matrix: '第 i 行之和 = 出度；第 i 列之和 = 入度。',
    list: '第 i 条链的长度 = 出度；入度需额外统计。',
  },
  {
    item: '带权图（网）',
    matrix: '格子存权值；无边常用 ∞ 或 0 表示。',
    list: '边结点存 (邻接点, 权值) 二元组。',
  },
];

const PITFALLS = [
  {
    title: 'visited 标记时机放错',
    body: 'DFS 在“进入节点”时标记，BFS 必须在“入队时”标记。若 BFS 等到出队才标记，同一个顶点会被多个邻居重复入队，队列膨胀甚至死循环。',
  },
  {
    title: '有向图行和、列和混用',
    body: '邻接矩阵 A[i][j] 表示 i→j，所以第 i 行之和是出度，第 i 列之和才是入度。写反了会把“能出去多少条路”和“有多少条路进来”完全颠倒。',
  },
  {
    title: '以为无向图邻接表也只存一次',
    body: '无向图的 A—B 既可以从 A 走到 B，也可以从 B 走到 A，因此邻接表里 A 的链有 B、B 的链有 A，同一条边存两次；空间仍是 O(n + e)。',
  },
  {
    title: '非连通图只从一个起点跑',
    body: '一次 DFS / BFS 只能访问起点所在的连通分量。完整遍历必须在外层再套一层循环：对每个仍未访问的顶点重新启动一次遍历。',
  },
  {
    title: '带权矩阵把 ∞ 和 0 写混',
    body: 'edge[i][i] = 0 表示“自己到自己距离为 0”，∞（float("inf")）才表示“没有边”。若用 0 表示无边，就无法区分“权值为 0 的真边”；若对角线写 ∞，Floyd 初始化与最短路判定会直接算错。',
  },
  {
    title: '有向图数链长当入度',
    body: '邻接表只挂出边，顶点 u 的链长等于出度 OD(u) 而不是入度。要统计入度，必须扫全表累加（O(|V|+|E|)），或额外维护一张逆邻接表。',
  },
];

/* ── 第一阶：两种存储结构的硬核拆解 ── */
const MATRIX_CREATE_CODE = [
  '# ===== 1. 类型声明 =====',
  'MAXVEX = 100                          # 最大顶点数',
  'VertexType = str                      # 顶点类型别名',
  '',
  'class VType:                          # 顶点类',
  '    def __init__(self, adjvex=None, data=None):',
  '        self.adjvex = adjvex          # 顶点在顶点表中的下标',
  '        self.data = data              # 顶点信息（如 "A" / "v0"）',
  '',
  'class MatGraph:                       # 图的邻接矩阵类',
  '    def __init__(self):',
  '        self.n = 0                    # 实际顶点数',
  '        self.e = 0                    # 实际边数',
  '        self.vexs = [VType() for _ in range(MAXVEX)]                 # 一维顶点表',
  '        self.edges = [[0 for _ in range(MAXVEX)] for _ in range(MAXVEX)]  # 二维边矩阵',
  '',
  '# ===== 2. 建立邻接矩阵 CreateMatGraph(G) =====',
  'def CreateMatGraph(G):',
  '    G.n = int(input("顶点数 n: "))',
  '    G.e = int(input("边数 e: "))',
  '    for i in range(G.n):              # 读入顶点信息，建立顶点表',
  '        data = input(f"第{i}个顶点: ")',
  '        G.vexs[i] = VType(i, data)',
  '    for i in range(G.n):              # 邻接矩阵清零',
  '        for j in range(G.n):',
  '            G.edges[i][j] = 0         # 带权图（网）无边时初始化为 float("inf")',
  '    for k in range(G.e):              # 读入 e 条边，建立邻接矩阵',
  '        i, j = map(int, input("边(i,j): ").split())',
  '        G.edges[i][j] = 1             # 无权图：有边记 1；带权图改为 G.edges[i][j] = w',
  '        G.edges[j][i] = 1             # 无向图对称赋值；有向图去掉这一行',
];

const MATRIX_DEGREE_CODE = [
  '# ===== 3. 输出邻接矩阵 DispMatGraph(G) =====',
  'def DispMatGraph(G):',
  '    print("顶点集合: ", end="")',
  '    for i in range(G.n):',
  '        print(G.vexs[i].data, end=" ")',
  '    print()',
  '    for i in range(G.n):',
  '        for j in range(G.n):',
  '            print(f"{G.edges[i][j]:>4}", end="")',
  '        print()',
  '',
  '# ===== 4. 求顶点度 =====',
  '# 无向图：第 i 行元素之和就是顶点 i 的度',
  'def Degree_Undirected(G, i):',
  '    d = 0',
  '    for j in range(G.n):',
  '        d += G.edges[i][j]        # 无权图 0/1 累加即度数',
  '    return d',
  '',
  '# 有向图：第 i 行和 = 出度 od，第 i 列和 = 入度 id',
  'def Degree_Directed(G, i):',
  '    id = 0                        # 入度：统计第 i 列',
  '    od = 0                        # 出度：统计第 i 行',
  '    for j in range(G.n):',
  '        id += G.edges[j][i]       # 第 i 列：有弧指向 i',
  '        od += G.edges[i][j]       # 第 i 行：i 发出弧',
  '    return id, od, id + od        # 入度, 出度, 总度',
];

const LIST_CREATE_CODE = [
  '# ===== 1. 类型声明 =====',
  'MAXVEX = 100',
  '',
  'class ArcNode:                        # 边结点（三字段）',
  '    def __init__(self, adjvex, weight=1, nextarc=None):',
  '        self.adjvex = adjvex          # 邻接点在头结点数组中的下标',
  '        self.weight = weight          # 权值域（不带权图统一置为 1）',
  '        self.nextarc = nextarc        # 指向下一条边结点',
  '',
  'class VNode:                          # 头结点',
  '    def __init__(self, data=""):',
  '        self.data = data              # 顶点信息，如 "v0" / "A"',
  '        self.firstarc = None          # 指向第一条依附该顶点的边结点',
  '',
  'class AdjGraph:                       # 图的邻接表类',
  '    def __init__(self, n=0):',
  '        self.n = n                                    # 实际顶点数',
  '        self.e = 0                                    # 实际边数',
  '        self.adjlist = [VNode() for _ in range(MAXVEX)]   # 头结点数组',
  '',
  '# ===== 2. 建立邻接表 CreateAdjGraph =====',
  'def CreateAdjGraph(G, edges, directed=False):',
  '    G.n = int(input("顶点数 n: "))',
  '    for i in range(G.n):              # 读入顶点信息，建立头结点表',
  '        G.adjlist[i].data = input(f"第{i}个顶点: ")',
  '    G.e = len(edges)',
  '    for u, v in edges:                # 遍历边集，头插法建链，O(1)',
  '        node = ArcNode(adjvex=v, weight=1)',
  '        node.nextarc = G.adjlist[u].firstarc',
  '        G.adjlist[u].firstarc = node',
  '        if not directed:              # 无向图：反向再插入 <v, u>',
  '            node = ArcNode(adjvex=u, weight=1)',
  '            node.nextarc = G.adjlist[v].firstarc',
  '            G.adjlist[v].firstarc = node',
];

const LIST_OUTPUT_CODE = [
  '# ===== 3. 输出邻接表 DispAdjGraph =====',
  'def DispAdjGraph(G):',
  '    for i in range(G.n):',
  '        print(G.adjlist[i].data, end="")',
  '        p = G.adjlist[i].firstarc',
  '        while p is not None:',
  '            print(f" -> [{p.adjvex}|{p.weight}]", end="")',
  '            p = p.nextarc',
  '        print(" -> ^")',
  '',
  '# ===== 4. 求顶点度 Degree_Adj =====',
  'def Degree_Adj(G, i, directed=False):',
  '    if not directed:                  # 无向图：链长即度，O(deg(i))',
  '        d = 0',
  '        p = G.adjlist[i].firstarc',
  '        while p is not None:',
  '            d += 1',
  '            p = p.nextarc',
  '        return d',
  '    # 有向图：出度 od 顺着自己的链数，O(od)',
  '    od = 0',
  '    p = G.adjlist[i].firstarc',
  '    while p is not None:',
  '        od += 1',
  '        p = p.nextarc',
  '    # 入度 id 必须扫描所有顶点的单链表，O(n + e)',
  '    id = 0',
  '    for u in range(G.n):',
  '        p = G.adjlist[u].firstarc',
  '        while p is not None:',
  '            if p.adjvex == i:',
  '                id += 1',
  '            p = p.nextarc',
  '    return id, od, id + od            # 入度, 出度, 总度',
];

const MATRIX_METRICS = [
  { k: '空间', v: 'O(n²)', note: 'n×n 边矩阵' },
  { k: '判边', v: 'O(1)', note: '直接查 G.edges[i][j]' },
  { k: '查邻接点', v: 'O(n)', note: '扫描第 i 行' },
  { k: '适用', v: '稠密图', note: '边多、需频繁判边' },
];

const LIST_METRICS = [
  { k: '空间', v: 'O(n+e)', note: '有向 n+e，无向 n+2e' },
  { k: '判边', v: 'O(deg u)', note: '沿 u 的链逐个找' },
  { k: '枚举邻接点', v: 'O(deg u)', note: '顺链遍历，不扫全表' },
  { k: '表示唯一性', v: '不唯一', note: '头插/尾插顺序不同' },
];

const STORAGE_MIXUPS = [
  {
    q: '带权矩阵的对角线为什么是 0，不是 ∞？',
    a: '0 表示“自己到自己”的距离为 0；∞ 留给“没有边”。二者语义不同，混用会让最短路初始化出错。',
  },
  {
    q: '有向图的行和是出度还是入度？',
    a: 'G.edges[i][j] 表示 i→j，固定行 i 遍历列 j，数的是“从 i 出去”的弧：行和 = 出度，列和 = 入度。',
  },
  {
    q: '邻接表为什么说“不唯一”？',
    a: '同一个图，边结点的插入顺序（头插 / 尾插）不同，链中顺序就不同；矩阵只要顶点编号固定就唯一。',
  },
];

const MatrixStructurePanel: React.FC = () => {
  const [tab, setTab] = useState<'create' | 'degree'>('create');
  const code = tab === 'create' ? MATRIX_CREATE_CODE : MATRIX_DEGREE_CODE;

  return (
    <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Cpu className="h-4 w-4 text-amber-700" />
        <span className="text-sm font-bold tracking-wider text-amber-800 uppercase">
          ① 邻接矩阵：vexs[n] + edges[n][n]
        </span>
        <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
          <Zap className="h-3 w-3" />
          判边 O(1) · 空间 O(n²)
        </span>
      </div>

      <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="mb-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab('create')}
              className={`rounded-lg border px-3 py-1.5 text-sm font-semibold transition ${
                tab === 'create'
                  ? 'border-[#B77932] bg-amber-50 text-amber-900'
                  : 'border-[#D8D0C5] bg-[#FDFBF7] text-[#57534E] hover:bg-[#F3EFE8]'
              }`}
            >
              【1. 类型声明与建图】
            </button>
            <button
              type="button"
              onClick={() => setTab('degree')}
              className={`rounded-lg border px-3 py-1.5 text-sm font-semibold transition ${
                tab === 'degree'
                  ? 'border-[#B77932] bg-amber-50 text-amber-900'
                  : 'border-[#D8D0C5] bg-[#FDFBF7] text-[#57534E] hover:bg-[#F3EFE8]'
              }`}
            >
              【2. 输出与求顶点度】
            </button>
          </div>
          <CodeBlock lines={code} lang="PYTHON · MatGraph / VType（课堂 PPT）" />
          <p className="mt-3 text-sm leading-relaxed text-[#78716C]">
            {tab === 'create'
              ? 'CreateMatGraph 先建顶点表 G.vexs，再清零 G.edges，最后按边置 1。无向图要对称赋值；有向图只写 G.edges[i][j]；带权图无边位置初始化为 float("inf")。'
              : 'Degree_Undirected 把第 i 行元素累加得到度；Degree_Directed 把第 i 行和记为出度 od、第 i 列和记为入度 id，返回 (id, od, id + od)。这正是邻接矩阵的物理含义。'}
          </p>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-xl border border-[#E8E2D9] bg-[#FDFBF7] p-4">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              卡片 A · 存储字段映射
            </div>
            <div className="space-y-2.5 text-[15px] leading-relaxed text-[#4A443F]">
              <p>
                <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono text-[13px]">G.vexs[i].adjvex</code>
                {' '}记录顶点下标，
                <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono text-[13px]">G.vexs[i].data</code>
                {' '}记录顶点信息（A / v0）。
              </p>
              <p>
                <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono text-[13px]">G.edges[i][j]</code>
                {' '}是边矩阵：无权图用 <strong>0 / 1</strong>；带权网用 <strong>0</strong>（自身）、<strong>w</strong>（有边）、
                <strong>∞</strong>（无边）。
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[#E8E2D9] bg-[#FDFBF7] p-4">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              卡片 B · 度数计算规律
            </div>
            <div className="space-y-3 text-[15px] leading-relaxed text-[#4A443F]">
              <div>
                <div className="font-semibold text-[#2C2825]">无向图（Degree_Undirected）</div>
                <p className="mt-1">矩阵对称，第 i 行（或第 i 列）元素之和就是度：<span className="font-mono text-[13px]">d += G.edges[i][j]</span>，全图 Σ度 = 2e。</p>
              </div>
              <div className="border-t border-[#EFEAE1] pt-3">
                <div className="font-semibold text-[#2C2825]">有向图（Degree_Directed）</div>
                <p className="mt-1">第 i 行和 = 出度 <span className="font-mono text-[13px]">od</span>；第 i 列和 = 入度 <span className="font-mono text-[13px]">id</span>；总度 = id + od，Σ出度 = Σ入度 = e。</p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#E8E2D9] bg-[#FDFBF7] p-4">
            <div className="mb-3 text-sm font-bold tracking-wider text-amber-800 uppercase">
              卡片 C · 时空复杂度与适用场景
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {MATRIX_METRICS.map((item) => (
                <div key={item.k} className="rounded-lg border border-[#EFEAE1] bg-white px-3 py-2.5">
                  <div className="text-xs font-semibold text-[#8C837A]">{item.k}</div>
                  <div className="mt-0.5 font-mono text-base font-bold text-amber-800">{item.v}</div>
                  <div className="mt-0.5 text-xs leading-relaxed text-[#78716C]">{item.note}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 font-mono text-sm leading-relaxed text-[#7A4E1D]">
        无向图：G.edges[i][j] == G.edges[j][i]，Σ度 = 2e &nbsp;·&nbsp; 有向图：行和 = od，列和 = id，Σod = Σid = e &nbsp;·&nbsp; 无边可记 0（无权）或 float("inf")（带权）
      </div>
    </div>
  );
};

const ListStructurePanel: React.FC = () => {
  const [tab, setTab] = useState<'create' | 'output'>('create');
  const code = tab === 'create' ? LIST_CREATE_CODE : LIST_OUTPUT_CODE;

  return (
    <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <List className="h-4 w-4 text-amber-700" />
        <span className="text-sm font-bold tracking-wider text-amber-800 uppercase">
          ② 邻接表：adjlist 头结点数组 + ArcNode 链表
        </span>
        <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-[#EFF5F1] px-2.5 py-1 text-xs font-semibold text-[#3D5C4A]">
          <Zap className="h-3 w-3" />
          枚举邻居 O(deg u) · 空间 O(n+e)
        </span>
      </div>

      <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="mb-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab('create')}
              className={`rounded-lg border px-3 py-1.5 text-sm font-semibold transition ${
                tab === 'create'
                  ? 'border-[#5B7A66] bg-[#EFF5F1] text-[#2F4A3A]'
                  : 'border-[#D8D0C5] bg-[#FDFBF7] text-[#57534E] hover:bg-[#F3EFE8]'
              }`}
            >
              【1. 类定义与建图】
            </button>
            <button
              type="button"
              onClick={() => setTab('output')}
              className={`rounded-lg border px-3 py-1.5 text-sm font-semibold transition ${
                tab === 'output'
                  ? 'border-[#5B7A66] bg-[#EFF5F1] text-[#2F4A3A]'
                  : 'border-[#D8D0C5] bg-[#FDFBF7] text-[#57534E] hover:bg-[#F3EFE8]'
              }`}
            >
              【2. 输出与求顶点度】
            </button>
          </div>
          <CodeBlock lines={code} lang="PYTHON · ArcNode / VNode / AdjGraph（课堂 PPT）" />
          <p className="mt-3 text-sm leading-relaxed text-[#78716C]">
            {tab === 'create'
              ? 'CreateAdjGraph 遍历边集，用头插法把边结点挂到 adjlist[u] 的链首。无向图要对每条边正反各插一次；不带权图 weight 统一置 1。'
              : 'DispAdjGraph 顺链打印 [adjvex|weight] -> ^；Degree_Adj 无向图直接数链长，有向图求入度必须扫全部顶点的链，O(n+e)。'}
          </p>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-xl border border-[#E8E2D9] bg-[#FDFBF7] p-4">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              卡片 1 · 内存结构拆解
            </div>
            <ul className="space-y-2.5 text-[15px] leading-7 text-[#4A443F]">
              <li>
                <strong className="text-[#2C2825]">顶点表：</strong>
                <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono text-[13px]">adjlist[i]</code>
                {' '}是头结点 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono text-[13px]">VNode</code>，
                存 <strong>data</strong> 与 <strong>firstarc</strong>。
              </li>
              <li>
                <strong className="text-[#2C2825]">边结点：</strong>
                <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono text-[13px]">ArcNode(adjvex, weight, nextarc)</code>
                {' '}三字段，按链挂在头结点后。
              </li>
              <li>
                <strong className="text-[#2C2825]">weight 约定：</strong>
                不带权图统一置 <strong>1</strong>，带权图存真实权值。
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-[#E8E2D9] bg-[#FDFBF7] p-4">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              卡片 2 · 无向图 vs 有向图与求度
            </div>
            <div className="space-y-3 text-[15px] leading-7 text-[#4A443F]">
              <div>
                <div className="font-semibold text-[#2C2825]">无向图</div>
                <p className="mt-1">每条边正反各插一次，边结点共 <strong>2e</strong> 个；顶点 i 的链长就是度，直接数，O(deg i)。</p>
              </div>
              <div className="border-t border-[#EFEAE1] pt-3">
                <div className="font-semibold text-[#2C2825]">有向图</div>
                <p className="mt-1">只存出边，边结点共 <strong>e</strong> 个；链长 = 出度 od。求入度 id 必须扫全部顶点的链，<strong>O(n+e)</strong>。</p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#E8E2D9] bg-[#FDFBF7] p-4">
            <div className="mb-3 text-sm font-bold tracking-wider text-amber-800 uppercase">
              卡片 3 · 复杂度与唯一性速查
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {LIST_METRICS.map((item) => (
                <div key={item.k} className="rounded-lg border border-[#EFEAE1] bg-white px-3 py-2.5">
                  <div className="text-xs font-semibold text-[#8C837A]">{item.k}</div>
                  <div className="mt-0.5 font-mono text-base font-bold text-[#3D5C4A]">{item.v}</div>
                  <div className="mt-0.5 text-xs leading-relaxed text-[#78716C]">{item.note}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-[#B8D0C1] bg-[#EFF5F1] px-4 py-3 font-mono text-sm leading-relaxed text-[#3D5C4A]">
        无向图：n 个头结点 + 2e 个边结点 &nbsp;·&nbsp; 有向图：n + e &nbsp;·&nbsp;
        链长 = 出度，入度需扫全表 O(n+e)
      </div>
    </div>
  );
};

const GraphStorageBasics: React.FC = () => (
  <div className="space-y-6">
    <MatrixStructurePanel />

    <ListStructurePanel />

    <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5 shadow-sm sm:p-6">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Table2 className="h-4 w-4 text-amber-700" />
        <span className="text-sm font-bold tracking-wider text-amber-800 uppercase">
          ③ 三栏对照：同一张 4 顶点有向带权图
        </span>
      </div>
      <WeightedStorageDiagram />
      <p className="mt-2 text-[15px] leading-relaxed text-[#57534E]">
        左边是“关系”，中间把关系摊成二维表，右边把每一行压成一条链表。矩阵用{' '}
        <strong>O(|V|²)</strong> 的固定空间换 <strong>O(1) 判边</strong>；邻接表只存真实存在的{' '}
        <strong>|E| 条弧</strong>，换 <strong>O(deg u) 枚举邻居</strong>。
      </p>
    </div>

    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {STORAGE_MIXUPS.map((item) => (
        <div key={item.q} className="rounded-2xl border border-[#E8E2D9] bg-white p-5">
          <div className="mb-2 flex items-start gap-2">
            <Shield className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div className="text-sm font-bold leading-snug text-[#2C2825]">{item.q}</div>
          </div>
          <p className="text-[15px] leading-relaxed text-[#4A443F]">{item.a}</p>
        </div>
      ))}
    </div>

  </div>
);

const GraphWorkedExamples: React.FC = () => (
  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
    <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5 shadow-sm">
      <div className="mb-2 flex items-center gap-2">
        <Calculator className="h-4 w-4 text-amber-700" />
        <span className="text-sm font-bold tracking-wider text-amber-800 uppercase">
          例 1 · 度数、空间与结点数
        </span>
      </div>
      <p className="text-[15px] leading-relaxed text-[#4A443F]">
        有向图 G 有 <strong>|V| = 5</strong> 个顶点、<strong>|E| = 8</strong> 条弧。手算下面四个量。
      </p>
      <ol className="mt-3 space-y-2 text-[15px] leading-relaxed text-[#4A443F]">
        <li>
          <strong>① Σ出度与Σ入度：</strong>由握手定理 ΣOD = ΣID = |E| = 8。
        </li>
        <li>
          <strong>② 矩阵非零元：</strong>有向图每条弧只占一个格子 → 8 个；若按无向图补对称格 → 16 个。
        </li>
        <li>
          <strong>③ 邻接表边结点：</strong>有向图只存出边 → 8 个 ArcNode；无向图 → 2|E| = 16 个。
        </li>
        <li>
          <strong>④ 空间对比：</strong>矩阵 5×5 = 25 个格子；邻接表 5 个头结点 + 8 个边结点 = 13 个结点。
        </li>
      </ol>
      <div className="mt-3 rounded-lg border border-[#E6DFD3] bg-white px-4 py-2.5 font-mono text-sm text-[#57534E]">
        ΣOD = ΣID = 8 · 非零元 8 · 边结点 8 · 25 vs 13
      </div>
    </div>

    <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5 shadow-sm">
      <div className="mb-2 flex items-center gap-2">
        <GitBranch className="h-4 w-4 text-amber-700" />
        <span className="text-sm font-bold tracking-wider text-amber-800 uppercase">
          例 2 · DFS / BFS 访问序列
        </span>
      </div>
      <p className="text-[15px] leading-relaxed text-[#4A443F]">
        邻接表（邻居按编号升序）如下，从 A 出发分别写出 DFS 与 BFS 序列。
      </p>
      <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 rounded-lg bg-white px-4 py-2.5 font-mono text-sm text-[#57534E]">
        <span>A: B, C</span>
        <span>B: A, D, E</span>
        <span>C: A, F</span>
        <span>D: B</span>
        <span>E: B, F</span>
        <span>F: C, E</span>
      </div>
      <p className="mt-3 text-[15px] leading-relaxed text-[#4A443F]">
        <strong>DFS：</strong>A → B → D，退回 B 后走 E → F → C；回到 A 时 C 已访问，结束。
      </p>
      <div className="mt-1 rounded-lg bg-amber-50 px-3 py-1.5 font-mono text-sm font-semibold text-amber-900">
        A → B → D → E → F → C
      </div>
      <p className="mt-2 text-[15px] leading-relaxed text-[#4A443F]">
        <strong>BFS：</strong>第 1 层「A」；第 2 层「B, C」；第 3 层「D, E, F」。
      </p>
      <div className="mt-1 rounded-lg bg-[#EFF5F1] px-3 py-1.5 font-mono text-sm font-semibold text-[#3D5C4A]">
        A → B → C → D → E → F
      </div>
      <p className="mt-2 text-sm leading-relaxed text-[#78716C]">
        若把 B 的邻居写成 E, D，DFS 会先走 E，序列随之改变；但 BFS 的分层划分不变。序列依赖邻接表中的链序——
        这也再次说明“邻接表不唯一”。
      </p>
    </div>
  </div>
);

export const GraphTraversalNote: React.FC = () => {
  return (
    <article className="space-y-12">
      <header className="border-b border-[#E8E2D9] pb-8">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full bg-[#EFEAE1] px-3 py-1 font-medium text-[#57534E]">
            CH.08 · 图状结构
          </span>
          <span className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1 font-medium text-amber-800">
            数据结构与算法
          </span>
          <span className="text-[#8C837A]">交互式笔记 · 约 18 分钟阅读</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          图论基础：邻接矩阵、邻接表与 DFS / BFS 遍历
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#645D57]">
          图把“多对多”的关系装进 <strong>G = (V, E)</strong>：顶点是对象，边是联系。本笔记按三阶递进展开：
          <strong>① 图的两种存储结构（矩阵 / 邻接表）硬核拆解</strong> →
          <strong>② 单步建图实验室，代码与内存同步生长</strong> →
          <strong>③ DFS / BFS 遍历、手算例题与三栏联动实验室</strong>。
        </p>
      </header>

      {/* ── 第一阶：图的存储结构 ── */}
      <section className="space-y-8">
        <div className="flex items-center gap-2">
          <Lightbulb className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
            第一阶：图的存储结构——矩阵与邻接表硬核拆解
          </h2>
        </div>
        <p className="text-[15px] leading-relaxed text-[#57534E]">
          先问三个问题：什么是图？存一张图要花多少空间？该选哪种容器？先把 <strong>vexs + edges（MatGraph）</strong> 与
          <strong>adjlist + ArcNode（AdjGraph）</strong> 两套结构吃透，再谈建图与遍历。
        </p>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* 卡片 1 — 图的基本要素 */}
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6 md:p-7">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              01 · 图的基本要素
            </div>
            <ul className="space-y-3.5 text-[15px] leading-relaxed text-[#4A443F]">
              <li><strong>图 G = (V, E)</strong>：一组顶点 V + 一组边 E。边<strong>无方向</strong>叫<strong>无向图</strong>，带<strong>箭头</strong>叫<strong>有向图</strong>。</li>
              <li><strong>度（Degree）</strong>：与一个顶点相连的边数。有向图分<strong>入度</strong>与<strong>出度</strong>。</li>
              <li><strong>握手定理</strong>：无向图<strong>Σ deg(v) = 2e</strong>；有向图<strong>Σ 入度 = Σ 出度 = e</strong>。</li>
              <li><strong>连通分量</strong>：无向图中任意两点可互相到达的极大子图。有向图中叫<strong>强连通分量</strong>。</li>
              <li><strong>带权图（网）</strong>：边上有数值，表示距离、费用或容量。</li>
            </ul>
            <div className="mt-4 rounded-xl border border-[#E6DFD3] bg-white px-5 py-4 font-mono text-[15px] leading-relaxed text-[#57534E]">
              <div>G = (V, E)&nbsp;&nbsp;&nbsp;Σ deg(v) = 2e&nbsp;&nbsp;&nbsp;Σ 入度 = Σ 出度 = e</div>
            </div>
          </div>

          {/* 卡片 2 — 稠密 vs 稀疏 + 存储选型 */}
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6 md:p-7">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              02 · 稠密 vs 稀疏 — 选哪个容器？
            </div>
            <ul className="space-y-3.5 text-[15px] leading-relaxed text-[#4A443F]">
              <li><strong>邻接矩阵</strong>：n×n 二维数组，空间 <strong>O(n²)</strong>。判边 O(1)，适合<strong>稠密图</strong>（e ≈ n²）。</li>
              <li><strong>邻接表</strong>：每个顶点挂一条邻居列表，只存真实边，空间 <strong>O(n + e)</strong>。枚举邻居 O(deg(u))，适合<strong>稀疏图</strong>（e ≪ n²）。</li>
              <li>无向图的矩阵<strong>一定对称</strong>；有向图第 i 行之和 = <strong>出度</strong>，第 i 列之和 = <strong>入度</strong>。</li>
              <li>选型口诀：<strong>图有多稠密？常判边还是常枚举邻居？</strong></li>
            </ul>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-amber-200 bg-amber-50/80 px-4 py-3">
                <div className="text-sm font-bold text-amber-900">矩阵的强项</div>
                <div className="mt-1 text-sm leading-relaxed text-amber-900/90">判边 O(1)，Floyd 等需频繁查边的算法首选。</div>
              </div>
              <div className="rounded-lg border border-[#B8D0C1] bg-[#EFF5F1] px-4 py-3">
                <div className="text-sm font-bold text-[#3D5C4A]">邻接表的强项</div>
                <div className="mt-1 text-sm leading-relaxed text-[#3D5C4A]">只存真实边、遍历邻居快，DFS / BFS 与稀疏图默认选择。</div>
              </div>
            </div>
          </div>

          {/* 卡片 3 — DFS 与 BFS 速览预告 */}
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6 md:p-7">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              03 · 两种遍历思路速览
            </div>
            <ul className="space-y-3.5 text-[15px] leading-relaxed text-[#4A443F]">
              <li><strong>DFS（深度优先）</strong>像走迷宫：一条路走到底，撞墙再回溯。基于<strong>递归 / 栈</strong>。</li>
              <li><strong>BFS（广度优先）</strong>像水波纹：一圈一圈向外扩散，先到的先展开。基于<strong>队列 Queue</strong>。</li>
              <li>两者都需 <strong>visited[]</strong> 防止死循环：<strong>DFS 进入节点时标记</strong>，<strong>BFS 入队时立即标记</strong>。</li>
              <li>邻接表上二者时间均为 <strong>O(n + e)</strong>，辅助空间 <strong>O(n)</strong>。</li>
            </ul>
            <div className="mt-4 rounded-lg border border-[#E6DFD3] bg-white px-5 py-3 text-[15px] leading-relaxed text-[#57534E]">
              <strong>预告</strong>：具体代码在第三阶展开，先确保第二阶把“图怎么存”写好再说。
            </div>
          </div>

          {/* 卡片 4 — 非连通图与常见边界 */}
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6 md:p-7">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              04 · 边界与选型贴士
            </div>
            <ul className="space-y-3.5 text-[15px] leading-relaxed text-[#4A443F]">
              <li><strong>非连通图</strong>：一次 DFS / BFS 只能遍历起点所在的连通分量。完整遍历需在外层再套一个循环，检测仍有未访问顶点就重新启动。</li>
              <li><strong>自环与重边</strong>：邻接矩阵处理自环只需 A[i][i] = 1；邻接表则根据题目要求决定是否去重。</li>
              <li><strong>性能直觉</strong>：稠密图（e ≈ n²）选矩阵；稀疏图（e ≪ n²）必选邻接表，否则遍历矩阵每行都要扫 n 个格子，白白浪费。</li>
            </ul>
          </div>
        </div>

        <GraphStorageBasics />
      </section>

      {/* ── 第二阶：单步建图实验室 ── */}
      <BuildGraphLab />

      {/* ── 第三阶：走图——遍历、对比与手算 ── */}
      <section className="space-y-8">
        <div className="flex items-center gap-2">
          <GitBranch className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
            第三阶：走图——DFS / BFS、对比表与手算例题
          </h2>
        </div>
        <p className="text-[15px] leading-relaxed text-[#57534E]">
          图已经存好，接下来回答“怎么走”。先把无向图的两种存法回顾成一张结构图，再用对照表锁死选型准则，
          接着用两道手算例题把度数与访问序列跑一遍，最后进入三栏联动实验室，让 DFS 与 BFS 的每一步都在存储结构上同步高亮。
        </p>

        {/* 结构图解 SVG */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex items-center gap-2">
            <Table2 className="h-4 w-4 text-amber-700" />
            <span className="text-sm font-bold tracking-wider text-amber-800 uppercase">
              结构回顾：无向图（6 顶点）上的两种存法
            </span>
          </div>
          <StorageStructureDiagram />
          <p className="mt-2 text-[15px] leading-relaxed text-[#57534E]">
            左图把“谁和谁相邻”摊成二维表，右图把每一行压成一条链表。两者记录的是同一组关系，只是用
            <strong>空间换判边速度</strong>，或用<strong>链表省空间</strong>。
          </p>
        </div>

        {/* 对比表 */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-amber-700" />
            <span className="text-sm font-bold tracking-wider text-amber-800 uppercase">
              一张表看懂矩阵 vs 邻接表
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-[15px] leading-relaxed text-[#4A443F]">
              <thead>
                <tr className="border-b-2 border-[#E6DFD3] text-left">
                  <th className="py-2 pr-4 font-bold text-[#2C2825]">对比维度</th>
                  <th className="py-2 pr-4 font-bold text-[#2C2825]">邻接矩阵</th>
                  <th className="py-2 font-bold text-[#2C2825]">邻接表</th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.item} className="border-b border-[#EFEAE1] align-top">
                    <td className="py-2.5 pr-4 font-bold text-amber-800">{row.item}</td>
                    <td className="py-2.5 pr-4">{row.matrix}</td>
                    <td className="py-2.5">{row.list}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 手算例题 */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex items-center gap-2">
            <Calculator className="h-4 w-4 text-amber-700" />
            <span className="text-sm font-bold tracking-wider text-amber-800 uppercase">
              手算例题：把定义落到具体数字上
            </span>
          </div>
          <GraphWorkedExamples />
        </div>

        {/* DFS / BFS 交互实验室 */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-700" />
            <span className="text-sm font-bold tracking-wider text-amber-800 uppercase">
              DFS / BFS 遍历代码与三栏联动实验室
            </span>
          </div>
          <p className="mb-4 text-[15px] leading-relaxed text-[#57534E]">
            默认从顶点 <strong>A</strong> 出发。切换图类型或算法会重新生成步骤；单步时重点观察左图当前顶点、中间存储高亮位置、右侧栈 / 队列三者如何同步变化。
            注意右侧 Python 代码里的 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">for v in adj[u]</code> 正好对应第一阶邻接表的链式遍历。
          </p>
          <GraphTraversalSimulator />
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <AlertTriangle className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">六个常见误区</h2>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {PITFALLS.map((item) => (
            <div key={item.title} className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
              <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
                {item.title}
              </div>
              <p className="text-[15px] leading-relaxed text-[#4A443F]">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Check className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">一句口诀收尾</h2>
        </div>
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
          <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">图论速记</div>
          <p className="text-[15px] leading-relaxed text-[#4A443F]">
            <strong>矩阵看行列出入度，邻接表顺链找邻居；DFS 栈里走到黑，BFS 队列一圈圈。</strong>
            存储结构决定“查边快还是遍历邻居快”，遍历策略决定“先深入还是先铺开”；两者都离不开
            <strong>visited[]</strong> 这把防循环的锁。
          </p>
        </div>
      </section>
    </article>
  );
};

export default GraphTraversalNote;

