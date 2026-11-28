import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { NOTES } from '../data/notes';

type Branch = 'root' | 'structure' | 'algorithm';

interface Node {
  id: string;
  label: string;
  branch: Branch;
  idea: string;
  complexity: string;
  use: string;
  noteId?: string;
  children?: Node[];
}

const leaf = (
  id: string,
  label: string,
  branch: Branch,
  idea: string,
  complexity: string,
  use: string,
  noteId?: string
): Node => ({ id, label, branch, idea, complexity, use, noteId });

const branch = (
  id: string,
  label: string,
  b: Branch,
  children: Node[],
  idea: string,
  noteId?: string
): Node => ({
  id,
  label,
  branch: b,
  idea,
  complexity: '复杂度依具体实现与输入规模而定。',
  use: '按问题的数据关系与约束选择。',
  noteId,
  children,
});

const linear = branch(
  'linear',
  '线性结构',
  'structure',
  [
    leaf(
      'seq-list',
      '顺序表与链表',
      'structure',
      '顺序表连续存储，链表以指针连接节点。',
      '顺序表访问 O(1)、插入 O(n)；链表访问 O(n)、已知位置插入 O(1)。',
      '随机访问用顺序表，频繁插入可考虑链表。'
    ),
    leaf(
      'singly-linked',
      '单链表',
      'structure',
      '带头结点单链表用 L 统一首元与其他位置的边界；按位查找从 L.next、j = 1 出发，按位插入从 L、j = 0 找前驱。',
      '按位查找与寻址前驱均为 O(n)；已知前驱后插入结点为 O(1)。',
      '先 s.next = p.next 接住后继，再 p.next = s 完成插入；注意 while 的空指针保护。',
      'linked-list'
    ),
    leaf(
      'stack',
      '栈（Stack）',
      'structure',
      '后进先出（LIFO）的线性结构。',
      '入栈、出栈 O(1)，空间 O(n)。',
      '函数调用、括号匹配与表达式求值。',
      'stack-queue'
    ),
    leaf(
      'queue',
      '队列（Queue）',
      'structure',
      '先进先出（FIFO）的线性结构。',
      '入队、出队 O(1)（循环队列）。',
      '广度优先搜索与任务调度。',
      'stack-queue'
    ),
  ],
  '元素按线性次序排列。'
);

const trees = branch(
  'trees',
  '树形结构',
  'structure',
  [
    leaf(
      'binary',
      '二叉树结构',
      'structure',
      '每个节点最多有两个有序子节点。',
      '遍历 O(n)，递归栈 O(h)。',
      '层次组织、表达式与搜索。',
      'binary-tree-preorder'
    ),
    leaf(
      'traversal',
      '二叉树遍历与非递归实战',
      'structure',
      '显式栈拆解先序 / 中序 / 后序，FIFO 队列演练层序，逐层锁长求树高，栈存 (节点, 深度) 算深度。',
      '遍历 O(n)，额外空间 O(h) 或 O(w)。',
      '二叉树遍历序列、层级统计与深度标注。',
      'binary-tree-preorder'
    ),
    leaf(
      'huffman',
      '哈夫曼树与哈夫曼编码',
      'structure',
      '哈夫曼树最小化带权路径长度；并查集维护不相交集合。',
      '哈夫曼构造 O(n log n)；并查集摊还近 O(1)。',
      '压缩编码、连通性判定与集合合并。',
      'binary-tree-preorder'
    ),
  ],
  '节点形成父子层次关系。'
);

const graph = branch(
  'graphs',
  '图状结构',
  'structure',
  [
    leaf(
      'graph-store',
      '邻接矩阵与邻接表',
      'structure',
      '矩阵用二维表记录边，邻接表按顶点保存邻居。',
      '矩阵空间 O(V²)；邻接表 O(V+E)。',
      '稠密图偏向矩阵，稀疏图偏向邻接表。'
    ),
    leaf(
      'graph-traverse',
      'DFS 与 BFS 遍历',
      'structure',
      'DFS 深入后回溯；BFS 按层扩展。',
      '时间 O(V+E)，空间 O(V)。',
      '连通分量、层级访问与无权最短路。'
    ),
    leaf(
      'paths',
      '最短路径与最小生成树',
      'structure',
      '路径算法优化距离，生成树以最小权值连通所有顶点。',
      '依算法而异；常见 Dijkstra O((V+E)log V)。',
      '网络路由与低成本连通。'
    ),
  ],
  '顶点与边表达多对多关系。'
);

const sorts = branch(
  'sorts',
  '排序算法',
  'algorithm',
  [
    branch(
      'insertion',
      '插入排序',
      'algorithm',
      [
        leaf(
          'insert-direct',
          '直接插入排序',
          'algorithm',
          '逐个将元素插入左侧有序区。',
          '最好 O(n)，平均/最坏 O(n²)，空间 O(1)，稳定。',
          '小规模或近乎有序数据。',
          'insertion-sort'
        ),
        leaf(
          'insert-binary',
          '折半插入排序',
          'algorithm',
          '二分定位插入点，再移动元素腾出位置。',
          '比较 O(n log n)，移动 O(n²)，稳定。',
          '减少比较次数但不减少移动量。'
        ),
        leaf(
          'shell',
          '希尔排序',
          'algorithm',
          '按递减间隔分组进行插入排序。',
          '依赖间隔序列；空间 O(1)，通常不稳定。',
          '中等规模的原地排序。',
          'shell-sort'
        ),
      ],
      '插入已有序区，逐步扩大有序范围。',
      'insertion-sort'
    ),
    branch(
      'exchange',
      '交换排序',
      'algorithm',
      [
        leaf(
          'bubble',
          '冒泡排序',
          'algorithm',
          '相邻逆序元素交换，每轮将极值推向边界。',
          '最好 O(n)，平均/最坏 O(n²)，空间 O(1)，稳定。',
          '教学、小规模数据。',
          'bubble-sort'
        ),
        leaf(
          'quick',
          '快速排序',
          'algorithm',
          '选择枢轴分区，再递归处理两侧。',
          '平均 O(n log n)，最坏 O(n²)，通常不稳定。',
          '通用内存排序，关注枢轴退化。',
          'quick-sort'
        ),
      ],
      '通过交换消除逆序。'
    ),
    branch(
      'selection',
      '选择排序',
      'algorithm',
      [
        leaf(
          'select-simple',
          '简单选择排序',
          'algorithm',
          '每轮选择无序区最小值放到边界。',
          'O(n²)，空间 O(1)，不稳定。',
          '写入成本高且规模较小的场景。',
          'select-sort'
        ),
        leaf(
          'heap',
          '堆排序',
          'algorithm',
          '建堆后反复取堆顶并调整。',
          'O(n log n)，空间 O(1)，不稳定。',
          '需要稳定的最坏时间上界且原地排序。'
        ),
      ],
      '反复选择当前最小或最大元素。'
    ),
    branch(
      'merge',
      '归并排序',
      'algorithm',
      [
        leaf(
          'merge-two',
          '二路归并排序',
          'algorithm',
          '递归拆分，再线性合并两个有序序列。',
          'O(n log n)，空间 O(n)，稳定。',
          '稳定排序与链表排序。'
        ),
      ],
      '把有序子序列逐步合并。'
    ),
    branch(
      'noncompare',
      '非比较排序',
      'algorithm',
      [
        leaf(
          'count',
          '计数排序',
          'algorithm',
          '按键值频次计数并还原顺序。',
          'O(n+k)，空间 O(k)，可稳定。',
          '整数范围 k 不大的数据。'
        ),
        leaf(
          'bucket',
          '桶排序',
          'algorithm',
          '将元素分桶，桶内排序后拼接。',
          '平均近 O(n)，空间 O(n)，取决于分布。',
          '数据分布均匀时。'
        ),
        leaf(
          'radix',
          '基数排序',
          'algorithm',
          '按位或关键字逐轮稳定分配。',
          'O(d(n+k))，空间 O(n+k)，稳定。',
          '位数 d 有界的整数或字符串。'
        ),
      ],
      '利用键值范围或位次分配，避免比较。'
    ),
  ],
  '排序算法按核心操作分为五类。'
);

const searching = branch(
  'searching',
  '查找算法',
  'algorithm',
  [
    leaf(
      'linear-search',
      '顺序查找',
      'algorithm',
      '逐个比较直到找到目标或遍历结束。',
      'O(n)，空间 O(1)。',
      '无序数据或小集合。'
    ),
    leaf(
      'binary-search',
      '二分查找（折半）',
      'algorithm',
      '在有序区间中比较中点并排除一半。',
      'O(log n)，迭代空间 O(1)。',
      '有序且支持随机访问的数据。'
    ),
    leaf(
      'bst',
      '二叉搜索树（BST）',
      'algorithm',
      '左子树键小于根，右子树键大于根。',
      '平均 O(log n)，退化最坏 O(n)。',
      '动态维护有序集合。'
    ),
    leaf(
      'hash',
      '哈希表（散列表）',
      'algorithm',
      '散列函数将键映射到桶，并处理冲突。',
      '平均 O(1)，最坏 O(n)。',
      '快速键值查找。'
    ),
  ],
  '利用顺序、有序性或散列缩小查找范围。'
);

const ideas = branch(
  'ideas',
  '经典算法思想',
  'algorithm',
  [
    leaf(
      'divide',
      '分治与递归',
      'algorithm',
      '将问题拆为同类子问题，递归求解后合并。',
      '依递归树而定，常见 O(n log n)。',
      '归并、快速排序及结构化拆解。'
    ),
    leaf(
      'greedy',
      '贪心算法',
      'algorithm',
      '每步作局部最优选择，需证明其导向全局最优。',
      '问题相关，排序或堆常带来额外开销。',
      '具备贪心选择性质的问题。'
    ),
    leaf(
      'dp',
      '动态规划（DP）',
      'algorithm',
      '保存重叠子问题状态并通过转移求解。',
      '状态数 × 每状态转移数；空间随状态表变化。',
      '最优子结构与重叠子问题。'
    ),
    leaf(
      'backtrack',
      '回溯与剪枝',
      'algorithm',
      '在搜索树中试探，约束不满足时撤销选择。',
      '常指数级，剪枝减少实际搜索。',
      '组合、排列、约束满足问题。'
    ),
  ],
  '跨问题复用的求解策略。'
);

const TREE: Node = {
  id: 'root',
  label: '数据结构与算法',
  branch: 'root',
  idea: '数据结构组织数据，算法处理数据并解决问题。',
  complexity: '这是知识体系导航节点，不对应单一复杂度。',
  use: '从数据关系出发选择结构，再结合约束设计算法。',
  children: [
    branch(
      'structure',
      '数据结构',
      'structure',
      [linear, trees, graph],
      '研究数据的逻辑关系、存储方式与操作。'
    ),
    branch(
      'algorithm',
      '核心算法',
      'algorithm',
      [sorts, searching, ideas],
      '研究求解步骤及正确性、效率与资源开销。'
    ),
  ],
};

const colors = {
  root: { fill: '#1F1D1A', stroke: '#1F1D1A', text: '#FAF8F5', line: '#81796E' },
  structure: { fill: '#EFF5F1', stroke: '#B8D0C1', text: '#243B2E', line: '#7FA38D' },
  algorithm: { fill: '#FAF1E6', stroke: '#E3C6A4', text: '#4A3219', line: '#C4925A' },
};

const NODE_HEIGHT = 40;
const DRAG_THRESHOLD = 5;
const LAYER_GAP = 230;
const LEAF_GAP = 40;
const VIEW_PADDING = 48;
const COLLAPSED_DEFAULT = new Set(['sorts', 'searching', 'ideas', 'trees', 'graphs', 'insertion', 'exchange', 'selection', 'merge', 'noncompare']);

interface Placed {
  node: Node;
  x: number;
  y: number;
  width: number;
  depth: number;
  collapsed: boolean;
}

interface LayoutResult {
  nodes: Placed[];
  links: { from: Placed; to: Placed }[];
  viewBox: string;
  contentWidth: number;
  contentHeight: number;
}

function nodeWidth(label: string, depth: number): number {
  const base = depth === 0 ? 170 : depth === 1 ? 150 : depth === 2 ? 138 : 132;
  const charW = depth === 0 ? 17 : 15.5;
  return Math.max(base, label.length * charW + 28);
}

function layout(root: Node, collapsed: Set<string>, filter: 'all' | 'structure' | 'algorithm'): LayoutResult {
  const nodes: Placed[] = [];
  const links: { from: Placed; to: Placed }[] = [];
  let leafCursor = 0;

  const walk = (n: Node, depth: number): Placed | null => {
    if (depth === 1 && filter !== 'all' && n.branch !== filter) return null;
    const kids = collapsed.has(n.id)
      ? []
      : (n.children ?? [])
          .map((child) => walk(child, depth + 1))
          .filter((item): item is Placed => item !== null);
    const y = kids.length
      ? (kids[0].y + kids[kids.length - 1].y) / 2
      : 24 + leafCursor++ * LEAF_GAP;
    const placed: Placed = {
      node: n,
      x: depth * LAYER_GAP,
      y,
      width: nodeWidth(n.label, depth),
      depth,
      collapsed: collapsed.has(n.id),
    };
    nodes.push(placed);
    kids.forEach((kid) => links.push({ from: placed, to: kid }));
    return placed;
  };

  walk(root, 0);

  const minX = Math.min(...nodes.map((n) => n.x));
  const maxX = Math.max(...nodes.map((n) => n.x + n.width + (n.node.children?.length ? 24 : 0)));
  const minY = Math.min(...nodes.map((n) => n.y - NODE_HEIGHT / 2));
  const maxY = Math.max(...nodes.map((n) => n.y + NODE_HEIGHT / 2));
  const contentWidth = maxX - minX + VIEW_PADDING * 2;
  const contentHeight = maxY - minY + VIEW_PADDING * 2;
  const viewBox = `${minX - VIEW_PADDING} ${minY - VIEW_PADDING} ${contentWidth} ${contentHeight}`;

  return { nodes, links, viewBox, contentWidth, contentHeight };
}

function findNode(node: Node, id: string): Node | null {
  if (node.id === id) return node;
  for (const child of node.children ?? []) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
}

export const DsAlgoMindMap: React.FC = () => {
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set(COLLAPSED_DEFAULT));
  const [filter, setFilter] = useState<'all' | 'structure' | 'algorithm'>('all');
  const [selected, setSelected] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [zoomActive, setZoomActive] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const draggingRef = useRef(false);
  const suppressClickRef = useRef(false);
  const canvasRef = useRef<HTMLDivElement>(null);

  const map = useMemo(() => layout(TREE, collapsed, filter), [collapsed, filter]);
  const selectedNode = useMemo(() => (selected ? findNode(TREE, selected) : null), [selected]);
  const note = selectedNode?.noteId ? NOTES.find((item) => item.id === selectedNode.noteId) : undefined;

  const goToNote = (noteId?: string) => {
    if (!noteId || !NOTES.some((item) => item.id === noteId)) return;
    setSelected(null);
    navigate(`/note/${noteId}`);
  };

  const canvasHeight = useMemo(() => {
    const target = map.contentHeight * 0.82 + 40;
    return Math.max(460, Math.min(920, Math.round(target)));
  }, [map.contentHeight]);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const handler = (e: WheelEvent) => {
      if (!zoomActive) return;
      e.preventDefault();
      const delta = -e.deltaY * 0.0012;
      setZoom((z) => Math.max(0.5, Math.min(2.5, Number((z + delta * z).toFixed(3)))));
    };
    el.addEventListener('wheel', handler, { passive: false });
    return () => el.removeEventListener('wheel', handler);
  }, [zoomActive]);

  useEffect(() => {
    if (!zoomActive) return;
    const onDown = (e: MouseEvent) => {
      if (canvasRef.current && !canvasRef.current.contains(e.target as globalThis.Node)) {
        setZoomActive(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomActive(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [zoomActive]);

  const setDepth = (depth: number) => {
    const ids = new Set<string>();
    const walk = (node: Node, d: number) => {
      if (node.children?.length && d >= depth) ids.add(node.id);
      node.children?.forEach((child) => walk(child, d + 1));
    };
    walk(TREE, 0);
    setCollapsed(ids);
    setSelected(null);
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const toggle = (id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const onPointerDown: React.PointerEventHandler<HTMLDivElement> = (e) => {
    setZoomActive(true);
    if ((e.target as HTMLElement).closest('button')) return;
    dragStartRef.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
  };
  const onPointerMove: React.PointerEventHandler<HTMLDivElement> = (e) => {
    const start = dragStartRef.current;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (!draggingRef.current && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    if (!draggingRef.current) {
      draggingRef.current = true;
      suppressClickRef.current = true;
      setDragging(true);
      (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    }
    setPan({ x: start.px + dx, y: start.py + dy });
  };
  const endDrag: React.PointerEventHandler<HTMLDivElement> = (e) => {
    if ((e.currentTarget as HTMLDivElement).hasPointerCapture(e.pointerId)) {
      (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
    }
    draggingRef.current = false;
    dragStartRef.current = null;
    setDragging(false);
  };

  const controls: { id: string; label: string }[] = [
    { id: 'expand', label: '全部展开' },
    { id: 'depth', label: '折叠至二级分支' },
    { id: 'structure', label: '仅看数据结构' },
    { id: 'algorithm', label: '仅看算法' },
  ];

  return (
    <section className="col-span-full overflow-hidden rounded-3xl border border-[#E6E0D6] bg-[#FDFBF7] shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E0D6] px-5 py-4">
        <div>
          <h2 className="font-serif-book text-2xl font-bold text-[#1F1D1A]">数据结构与算法全景导图</h2>
          <p className="mt-1 text-[15px] leading-relaxed text-[#645D57]">
            单击节点查看速查，双击或点橙色圆点直达笔记；点击画布后可滚轮缩放、拖拽平移。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {controls.map((control) => (
            <button
              key={control.id}
              type="button"
              onClick={() => {
                setSelected(null);
                resetView();
                if (control.id === 'expand') {
                  setCollapsed(new Set());
                  setFilter('all');
                } else if (control.id === 'depth') {
                  setDepth(2);
                } else {
                  setFilter(control.id as 'structure' | 'algorithm');
                  setCollapsed(new Set());
                }
              }}
              className="rounded-lg border border-[#D8D0C5] bg-white px-3 py-2 text-sm font-semibold text-[#4A443F] transition hover:bg-[#F3EFE8]"
            >
              {control.label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-4">
        <div className="relative">
          <div className="absolute right-3 top-3 z-10 flex flex-wrap items-center justify-end gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-[#E6DFD3] bg-[#FDFBF7]/95 p-1 shadow-sm backdrop-blur">
              <button type="button" aria-label="缩小" onClick={() => { setZoomActive(true); setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2)))); }} className="rounded-lg p-2 text-[#57534E] hover:bg-[#EFEAE1]">
                <Minus className="h-4 w-4" />
              </button>
              <button type="button" aria-label="复位" onClick={() => { setZoomActive(true); resetView(); }} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-sm font-semibold text-[#57534E] hover:bg-[#EFEAE1]">
                <RotateCcw className="h-4 w-4" />
                {Math.round(zoom * 100)}%
              </button>
              <button type="button" aria-label="放大" onClick={() => { setZoomActive(true); setZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2)))); }} className="rounded-lg p-2 text-[#57534E] hover:bg-[#EFEAE1]">
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            ref={canvasRef}
            tabIndex={0}
            className={`w-full overflow-hidden rounded-2xl border bg-[#FAF8F5] outline-none transition ${
              zoomActive
                ? 'border-[#7FA38D] ring-2 ring-[#7FA38D]/25'
                : 'border-[#E6E0D6]'
            }`}
            style={{
              height: canvasHeight,
              backgroundImage: 'radial-gradient(#DDD6CB 0.65px, transparent 0.65px)',
              backgroundSize: '14px 14px',
              cursor: dragging ? 'grabbing' : 'grab',
              touchAction: 'none',
            }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onPointerLeave={endDrag}
            onClick={(event) => {
              if (suppressClickRef.current) {
                suppressClickRef.current = false;
                event.stopPropagation();
                return;
              }
              setSelected(null);
            }}
          >
            <svg
              viewBox={map.viewBox}
              preserveAspectRatio="xMidYMid meet"
              className="h-full w-full select-none"
              style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: 'center center' }}
              role="img"
              aria-label="数据结构与算法思维导图"
            >
              <defs>
                <filter id="paperShadow" x="-20%" y="-20%" width="140%" height="150%">
                  <feDropShadow dx="0" dy="2" stdDeviation="2.2" floodColor="#594B3D" floodOpacity=".12" />
                </filter>
              </defs>

              {map.links.map((link) => {
                const startX = link.from.x + link.from.width + 22;
                const endX = link.to.x;
                const midX = (startX + endX) / 2;
                const color = colors[link.to.node.branch];
                return (
                  <path
                    key={`${link.from.node.id}-${link.to.node.id}`}
                    d={`M ${startX} ${link.from.y} C ${midX} ${link.from.y}, ${midX} ${link.to.y}, ${endX} ${link.to.y}`}
                    fill="none"
                    stroke={color.line}
                    strokeWidth="2.2"
                  />
                );
              })}

              {map.nodes.map((placed) => {
                const color = colors[placed.node.branch];
                const isSelected = selected === placed.node.id;
                const hasNote = Boolean(placed.node.noteId && NOTES.some((item) => item.id === placed.node.noteId));
                const fontSize = placed.depth === 0 ? 17 : placed.depth <= 2 ? 15.5 : 15;
                return (
                  <g
                    key={placed.node.id}
                    onClick={(event) => {
                      event.stopPropagation();
                      if (suppressClickRef.current) {
                        suppressClickRef.current = false;
                        return;
                      }
                      setSelected(placed.node.id);
                    }}
                    onDoubleClick={(event) => {
                      event.stopPropagation();
                      goToNote(placed.node.noteId);
                    }}
                    className="cursor-pointer"
                    role="button"
                    aria-label={`查看 ${placed.node.label}`}
                  >
                    <rect
                      x={placed.x}
                      y={placed.y - NODE_HEIGHT / 2}
                      width={placed.width}
                      height={NODE_HEIGHT}
                      rx="10"
                      fill={color.fill}
                      stroke={isSelected ? '#B77932' : color.stroke}
                      strokeWidth={isSelected ? 2.6 : 1.5}
                      filter="url(#paperShadow)"
                    />
                    <text
                      x={placed.x + 12}
                      y={placed.y + 5.5}
                      fontSize={fontSize}
                      fontWeight="600"
                      fill={color.text}
                    >
                      {placed.node.label}
                    </text>
                    {hasNote && (
                      <g
                        onClick={(event) => {
                          event.stopPropagation();
                          if (suppressClickRef.current) {
                            suppressClickRef.current = false;
                            return;
                          }
                          goToNote(placed.node.noteId);
                        }}
                        onDoubleClick={(event) => event.stopPropagation()}
                        className="cursor-pointer"
                        role="button"
                        aria-label={`直接进入 ${placed.node.label} 的互动笔记`}
                      >
                        <circle cx={placed.x + placed.width - 11} cy={placed.y - 10} r="5" fill="#C4925A" />
                        <circle cx={placed.x + placed.width - 11} cy={placed.y - 10} r="10" fill="transparent" />
                      </g>
                    )}
                    {placed.node.children?.length ? (
                      <g
                        onClick={(event) => {
                          event.stopPropagation();
                          toggle(placed.node.id);
                        }}
                        onDoubleClick={(event) => event.stopPropagation()}
                      >
                        <circle
                          cx={placed.x + placed.width + 12}
                          cy={placed.y}
                          r="10"
                          fill="#FDFBF7"
                          stroke={color.stroke}
                        />
                        <text
                          x={placed.x + placed.width + 12}
                          y={placed.y + 4.5}
                          textAnchor="middle"
                          fontSize="14"
                          fill={color.text}
                        >
                          {placed.collapsed ? '+' : '−'}
                        </text>
                      </g>
                    ) : null}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {selectedNode && (
          <div className="mt-4 rounded-2xl border border-[#E6E0D6] bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-sm font-bold tracking-wider text-amber-800">知识点速查条</div>
                <h3 className="mt-1 font-serif-book text-xl font-bold text-[#1F1D1A]">
                  {note?.title ?? selectedNode.label}
                </h3>
                {note && (
                  <p className="mt-1 text-[15px] leading-relaxed text-[#57534E]">{note.summary}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => note && goToNote(note.id)}
                disabled={!note}
                className="rounded-xl bg-[#7FA38D] px-4 py-2.5 text-[15px] font-bold text-white transition hover:bg-[#6F947D] disabled:cursor-not-allowed disabled:bg-[#D8D0C5] disabled:text-[#78716C]"
              >
                {note ? '进入互动实验室 →' : '暂无互动实验室'}
              </button>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <div className="text-sm font-bold text-amber-800">核心定义 / 思想</div>
                <p className="mt-1 text-[15px] leading-relaxed text-[#4A443F]">{selectedNode.idea}</p>
              </div>
              <div>
                <div className="text-sm font-bold text-amber-800">时间与空间复杂度</div>
                <p className="mt-1 text-[15px] leading-relaxed text-[#4A443F]">{selectedNode.complexity}</p>
              </div>
              <div>
                <div className="text-sm font-bold text-amber-800">稳定性 / 适用场景</div>
                <p className="mt-1 text-[15px] leading-relaxed text-[#4A443F]">{selectedNode.use}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export const DsAlgoMindMapNote: React.FC = () => (
  <article className="mx-auto w-[94vw] max-w-[1440px] space-y-6">
    <header>
      <p className="text-sm text-amber-800">CH.00 · 全景导图</p>
      <h1 className="mt-2 font-serif-book text-3xl font-bold sm:text-4xl">数据结构与算法知识体系</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-[#4A443F]">
        以结构组织数据，以算法解决问题。点击导图节点查看精简速查条，并直达已收录互动实验室。
      </p>
    </header>
    <DsAlgoMindMap />
  </article>
);
