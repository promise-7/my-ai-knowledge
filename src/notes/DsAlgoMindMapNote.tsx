import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Minus, Plus, RotateCcw, X } from 'lucide-react';
import { NOTES } from '../data/notes';

type Branch = 'root' | 'structure' | 'algorithm';

interface Node {
  id: string;
  label: string;
  branch: Branch;
  idea: string;
  complexity: string;
  use: string;
  mechanism: string;
  complexityDetail: string;
  traits: string;
  code: string;
  noteId?: string;
  children?: Node[];
}

const leaf = (
  id: string,
  label: string,
  branch: Branch,
  fields: {
    idea: string;
    complexity: string;
    use: string;
    mechanism: string;
    complexityDetail: string;
    traits: string;
    code: string;
    noteId?: string;
  }
): Node => ({ id, label, branch, ...fields });

const branchNode = (
  id: string,
  label: string,
  b: Branch,
  children: Node[],
  fields: {
    idea: string;
    complexity: string;
    use: string;
    mechanism: string;
    complexityDetail: string;
    traits: string;
    code: string;
    noteId?: string;
  }
): Node => ({ id, label, branch: b, children, ...fields });

const linear = branchNode(
  'linear',
  '线性结构',
  'structure',
  [
    leaf('seq-list', '顺序表与链表', 'structure', {
      idea: '顺序表连续存储，链表以指针连接节点。',
      complexity: '顺序表访问 O(1)、插入 O(n)；链表访问 O(n)、已知位置插入 O(1)。',
      use: '随机访问用顺序表，频繁插入可考虑链表。',
      mechanism: '顺序表把元素放在连续内存中，通过下标直接定位；链表把元素封装为节点，用 next 指针串联。顺序表“找得快、挪得慢”，链表“找得慢、改指针快”，本质是空间局部性与结构灵活性的权衡。',
      complexityDetail: '顺序表：访问 O(1)，尾插平均 O(1)，中间插入/删除平均与最坏 O(n)，空间 O(n)。链表：查找 O(n)，已知前驱后插入/删除 O(1)，额外指针空间 O(n)。',
      traits: '顺序表支持随机存取但扩容或搬移成本高；链表不支持随机存取，需关注头结点、空链表和尾指针边界。两者是存储结构，不涉及排序稳定性问题。',
      code: `# 顺序表中间插入需搬移\na.insert(i, x)      # O(n)\n# 链表已知前驱 p 后插入\ns.next = p.next\np.next = s          # O(1)`
    }),
    leaf('singly-linked', '顺序表与单链表建表/查找/插入', 'structure', {
      idea: '顺序表用连续内存 O(1) 随机访问；单链表尾插法保持顺序、头插法逆序；带头结点让空/非空表拥有统一入口。',
      complexity: '顺序表随机访问 O(1)；单链表查找/定位前驱 O(n)。',
      use: '顺序表适用频繁读下标场景；单链表适用频繁插入/删除场景。',
      mechanism: '顺序表 SqList 用定长数组 + length 跟踪有效长度；单链表 Node 通过 data/next 串联，尾插法用 tail 保持顺序，头插法每次都插在头结点之后。按位查找从 L.next, j=1 起步；按位插入从 L, j=0 找前驱，再按 s.next=p.next → p.next=s 的顺序改指针。',
      complexityDetail: '顺序表：随机访问 O(1)，插入删除平均 O(n)。单链表：按位查找最好 O(1)、平均/最坏 O(n)；定位前驱 O(n)，改指针 O(1)，辅助空间 O(1)。',
      traits: '高频边界：i<1、i 超出长度、p==NULL。插入顺序必须先 s.next=p.next 再 p.next=s，否则后继链丢失。头结点可减少首元特判。',
      code: `# 尾插法\nL = Node(); tail = L\nfor x in arr:\n    tail.next = Node(x)\n    tail = tail.next\n# 查找第 i 位\np, j = L.next, 1\nwhile j < i: p, j = p.next, j+1`,
      noteId: 'linked-list'
    }),
    leaf('doubly-circular', '双链表与循环链表', 'structure', {
      idea: '双链表结点带 prior/data/next 三域，可双向遍历；循环链表把表尾 next 折回头结点 L，形成闭环。',
      complexity: '已知结点找前驱 O(1)；按位查找 O(n)；循环表判尾条件为 p.next == L。',
      use: '需要反向遍历、频繁删除已知结点，或首尾相接轮转的场景（LRU、播放列表、约瑟夫环）。',
      mechanism: '双链表用 prior 和 next 双向串联，插入时先让新结点接住后继、后继回指新结点、新结点认前驱，最后才改 p.next；循环表让表尾 next 回到 L，双循环表还让 L.prior 指回表尾。',
      complexityDetail: '按位查找 O(n)；已知前驱或结点后的插入/删除 O(1)；双循环表取表尾 O(1)。每个结点多一个指针域，空间 O(n) 但常数更大。',
      traits: '插入四步顺序不可乱，④ p.next = s 必须最后，否则原后继地址丢失。非循环表尾 next 为 NULL，循环表永远非空，判尾要用 p.next == L。',
      code: `# 在 p 之后插入 s\ns.next = p.next\nif p.next: p.next.prior = s\ns.prior = p\np.next = s          # 最后一步\n# 循环表判尾\nwhile p.next != L: p = p.next`,
      noteId: 'doubly-circular-list'
    }),
    leaf('stack', '栈（Stack）', 'structure', {
      idea: '后进先出（LIFO）的线性结构。',
      complexity: '入栈、出栈 O(1)，空间 O(n)。',
      use: '函数调用、括号匹配与表达式求值。',
      mechanism: '栈只允许在栈顶插入和删除，最后进入的元素最先被取出。顺序栈用 top 标识栈顶，链栈用头插/头删模拟栈顶操作；每次操作前都要先检查空或满的边界。',
      complexityDetail: '入栈/出栈/取栈顶：最好、平均、最坏均 O(1)。遍历 O(n)。存储 n 个元素空间 O(n)，单次操作辅助空间 O(1)。',
      traits: 'LIFO 决定了回退类问题天然适合栈。边界条件是空栈出栈（underflow）和顺序栈满栈入栈（overflow）。函数递归本质依赖系统调用栈。',
      code: `stack.append(x)   # push\nx = stack.pop()   # pop\ntop = stack[-1]   # peek\nif not stack: ... # empty`,
      noteId: 'stack-queue'
    }),
    leaf('queue', '队列（Queue）', 'structure', {
      idea: '先进先出（FIFO）的线性结构。',
      complexity: '入队、出队 O(1)（循环队列）。',
      use: '广度优先搜索与任务调度。',
      mechanism: '队列在队尾插入、队头删除，保证先到先服务。普通顺序队列删除后前方空间浪费，会出现“假溢出”；循环队列通过 front/rear 取模回绕复用数组空间。',
      complexityDetail: '循环队列入队/出队/取队头：最好、平均、最坏 O(1)。遍历 O(n)。空间 O(n)，辅助空间 O(1)。若普通数组头删采用搬移，则为 O(n)。',
      traits: 'FIFO 适合按到达顺序处理任务。关键边界是判空与判满，常见方案有牺牲一个单元、维护 size 或 tag。BFS 依赖队列保证“先发现先扩展”。',
      code: `# 循环队列\nrear = (rear + 1) % m\nq[rear] = x\nfront = (front + 1) % m\nx = q[front]`,
      noteId: 'stack-queue'
    }),
  ],
  {
    idea: '元素按线性次序排列。',
    complexity: '复杂度依具体结构而定。',
    use: '按访问模式、插删频率与内存布局选择。',
    mechanism: '线性结构强调除首尾外，每个元素都有唯一前驱和后继。顺序存储擅长定位，链式存储擅长修改；栈和队列则在访问端点上加限制规则，分别形成 LIFO 与 FIFO。',
    complexityDetail: '代表操作从 O(1) 到 O(n)：顺序表随机访问 O(1)，链表查找 O(n)，栈队列端点操作 O(1)。整体存储空间通常为 O(n)。',
    traits: '选型看三点：是否需要随机访问、插删发生位置、是否要求 FIFO/LIFO。边界条件集中在空结构、满结构、首尾节点和下标越界。',
    code: `# 选型速记\nrandom_access -> 顺序表\nfrequent_insert -> 链表\nLIFO -> 栈\nFIFO -> 队列`
  }
);


const trees = branchNode(
  'trees',
  '树形结构',
  'structure',
  [
    leaf('binary', '二叉树基础', 'structure', {
      idea: '每个节点最多有两个有序子节点。',
      complexity: '遍历 O(n)，递归栈 O(h)。',
      use: '层次组织、表达式与搜索。',
      mechanism: '二叉树由根节点和左右子树递归定义，每个节点最多两个孩子且左右有序。它既能表达层次关系，也能作为 BST、堆、哈夫曼树等高级结构的基础；空树也是合法二叉树。',
      complexityDetail: '遍历整棵树：最好/平均/最坏时间 O(n)。递归深度决定辅助空间：平衡时 O(log n)，退化成链时最坏 O(n)。存储 n 个节点空间 O(n)。',
      traits: '关键特性是左右子树有序、度最大为 2。高频边界：空树、单节点树、退化链、满二叉树与完全二叉树的性质差异。树高 h 与节点数 n 的关系常被考查。',
      code: `class TreeNode:\n    def __init__(self, val, left=None, right=None):\n        self.val = val\n        self.left = left\n        self.right = right`,
      noteId: 'binary-tree-preorder'
    }),
    leaf('traversal', '二叉树四大遍历实战', 'structure', {
      idea: '显式栈拆解先序/中序/后序，FIFO 队列演练层序，代码行同步高亮。',
      complexity: '遍历 O(n)，DFS 空间 O(h)，BFS 空间 O(w)。',
      use: '掌握四大遍历的非递归实现与本质区别。',
      mechanism: '先序“根左右”入栈即访问并先右后左压栈；中序“左根右”沿左链入栈、出栈访问再转右；后序“左右根”需 last_visited 防止重复进入右子树；层序用队列 FIFO 逐层扩散。',
      complexityDetail: '四种遍历时间均为 O(n)。DFS 非递归辅助空间平均 O(h)，最坏 O(n)；BFS 层序辅助空间最坏 O(w)，w 为最大层宽。',
      traits: '先序压栈先右后左；中序出栈才访问；后序两次过栈顶；层序左侧队头出队、右侧队尾入队。空树与单节点树是高频边界。',
      code: `# 四大遍历口诀\npre:  root-left-right\nin:   left-root-right\npost: left-right-root\nlevel: queue FIFO`,
      noteId: 'binary-tree-preorder'
    }),
    leaf('huffman', '哈夫曼树与哈夫曼编码', 'structure', {
      idea: '哈夫曼树最小化带权路径长度；用于前缀编码压缩。',
      complexity: '构造 O(n log n)；编码遍历 O(n)。',
      use: '压缩编码、通信传输与权值优化。',
      mechanism: '哈夫曼算法每次从森林中选取权值最小的两棵树合并，新树权值为两者之和，重复直到只剩一棵树。左/右分支赋 0/1 得到前缀编码，高频字符路径更短，从而使总带权路径长度最小。',
      complexityDetail: '用最小堆维护候选：建堆 O(n)，每次合并取两次最小并插入一次共 n-1 轮，总时间 O(n log n)。存储树与编码表空间 O(n)。',
      traits: '哈夫曼编码是前缀码，不会出现歧义解码。权值相同时合并策略不同会得到不同树，但 WPL 相同。边界：单字符情况需特殊定义编码（如 "0"）。',
      code: `import heapq\nheap = [(w, c) for c,w in freq]\nheapq.heapify(heap)\nwhile len(heap) > 1:\n    a,b = heapq.heappop(heap), heapq.heappop(heap)\n    heapq.heappush(heap, (a[0]+b[0], (a,b)))`
    }),
  ],
  {
    idea: '节点形成父子层次关系。',
    complexity: '复杂度依具体树结构而定。',
    use: '表达层次、搜索、编码与优先级管理。',
    mechanism: '树形结构通过父子边组织数据，根到节点有唯一路径。不同约束产生不同树：二叉树限制度、BST 限制键序、堆限制偏序、哈夫曼树限制带权路径长度。',
    complexityDetail: '多数树操作与高度 h 相关：平衡结构常见 O(log n)，退化结构最坏 O(n)。遍历全树为 O(n)，空间 O(n)。',
    traits: '高频边界是空树、退化链和高度定义。树的问题常能用递归拆成“根 + 左子树 + 右子树”，但要注意递归深度与栈开销。',
    code: `# 递归框架\ndef dfs(node):\n    if not node: return\n    visit(node)\n    dfs(node.left)\n    dfs(node.right)`
  }
);


const graph = branchNode(
  'graphs',
  '图状结构',
  'structure',
  [
    leaf('graph-store', '邻接矩阵与邻接表', 'structure', {
      idea: '矩阵用二维表记录边，邻接表按顶点保存邻居。',
      complexity: '矩阵空间 O(V²)；邻接表 O(V+E)。',
      use: '稠密图偏矩阵，稀疏图偏邻接表。',
      mechanism: '邻接矩阵用 `A[i][j]` 表示 i 到 j 是否有边或边权，查边快但耗空间；邻接表为每个顶点维护邻接链表/数组，只存实际存在的边，节省稀疏图空间。',
      complexityDetail: '邻接矩阵：判断边 O(1)，遍历邻居 O(V)，空间 O(V²)。邻接表：判断边 O(deg(v))，遍历全图 O(V+E)，空间 O(V+E)。',
      traits: '无向图矩阵对称，有向图不一定。边界：自环、重边、带权图。矩阵适合稠密图和快速判边；邻接表适合稀疏图和 BFS/DFS 遍历。',
      code: `# 邻接矩阵\nA[u][v] = w\n# 邻接表\ng[u].append((v, w))\nfor v, w in g[u]: ...`,
      noteId: 'graph-traversal'
    }),
    leaf('graph-traverse', 'DFS 与 BFS 遍历', 'structure', {
      idea: 'DFS 深入后回溯；BFS 按层扩展。',
      complexity: '时间 O(V+E)，空间 O(V)。',
      use: '连通分量、层级访问与无权最短路。',
      mechanism: 'DFS 沿一条路径尽可能深入，走不通再回溯，常用栈或递归实现；BFS 从起点按距离层层扩展，使用队列保证先入先出。两者都需要 visited 防止重复访问。',
      complexityDetail: '邻接表下 DFS/BFS 时间均为 O(V+E)。辅助空间：DFS 递归栈最坏 O(V)，BFS 队列最坏 O(V)。邻接矩阵实现则为 O(V²)。',
      traits: 'BFS 在无权图中首次到达即最短层数；DFS 更适合拓扑、连通性、环检测等。边界：非连通图需对每个未访问顶点启动遍历；visited 必须及时标记。',
      code: `# BFS\nq = deque([s]); vis[s]=1\nwhile q:\n    u = q.popleft()\n    for v in g[u]:\n        if not vis[v]: vis[v]=1; q.append(v)`,
      noteId: 'graph-traversal'
    }),
    leaf('paths', '最短路径与最小生成树', 'structure', {
      idea: '路径算法优化距离，生成树以最小权值连通所有顶点。',
      complexity: 'Dijkstra O((V+E)log V)；Prim/Kruskal 常见 O(E log V)。',
      use: '网络路由与低成本连通。',
      mechanism: 'Dijkstra 用贪心策略不断确定当前离源点最近的未确定顶点，适合非负权；Floyd 用动态规划求全源最短路。Prim 从点扩展生成树，Kruskal 按边权从小到大选边并用并查集判环。',
      complexityDetail: 'Dijkstra（二叉堆）O((V+E)log V)，不适用负权边。Floyd O(V³)，空间 O(V²)。Kruskal 排序 O(E log E)，并查集近似 O(E α(V))；Prim 堆实现 O((V+E)log V)。',
      traits: 'Dijkstra 不能处理负权边；负权可考虑 Bellman-Ford。MST 针对无向连通带权图，边数为 V-1。边界：图不连通时不存在覆盖全图的 MST。',
      code: `# Dijkstra 核心\ndist[s]=0; heap=[(0,s)]\nwhile heap:\n    d,u = heappop(heap)\n    if d!=dist[u]: continue\n    for v,w in g[u]: relax(u,v,w)`
    }),
  ],
  {
    idea: '顶点与边表达多对多关系。',
    complexity: '复杂度依存储与算法而定。',
    use: '建模网络、依赖、路径与连通性问题。',
    mechanism: '图由顶点集 V 和边集 E 组成，可表示一对多、多对多关系。根据边是否有方向、是否有权，可分为无向/有向、无权/带权图；存储和遍历方式直接决定算法效率。',
    complexityDetail: '存储：邻接矩阵 O(V²)，邻接表 O(V+E)。遍历：邻接表 O(V+E)，矩阵 O(V²)。路径/MST 算法通常带 log 因子或立方级复杂度。',
    traits: '高频边界：自环、重边、连通/非连通、有向环、负权边。选算法前先确认图是稠密还是稀疏、有无负权、求单源还是全源。',
    code: `# 图建模速记\nif dense: use_matrix()\nif sparse: use_adj_list()\nif unweighted_shortest: BFS()`
  }
);


const sorts = branchNode(
  'sorts',
  '排序算法',
  'algorithm',
  [
    branchNode(
      'insertion',
      '插入排序',
      'algorithm',
      [
        leaf('insert-direct', '直接插入排序', 'algorithm', {
          idea: '逐个将元素插入左侧有序区。',
          complexity: '最好 O(n)，平均/最坏 O(n²)，空间 O(1)，稳定。',
          use: '小规模或近乎有序数据。',
          mechanism: '把数组看成“左侧有序、右侧未排序”。每轮取一个待插入元素，从有序区右端向左比较，边比较边把较大元素后移，直到找到正确位置再插入。',
          complexityDetail: '最好情况本就有序，仅比较 n-1 次，O(n)。平均/最坏需要大量比较和移动，为 O(n²)。原地排序，辅助空间 O(1)。',
          traits: '稳定；原地。适合小规模或基本有序数据。边界：空数组、单元素、已逆序。与折半插入相比，它移动次数相同但实现简单，对近乎有序数据很快。',
          code: `for i in range(1, n):\n    key = a[i]; j = i - 1\n    while j >= 0 and a[j] > key:\n        a[j+1] = a[j]; j -= 1\n    a[j+1] = key`,
          noteId: 'insertion-sort'
        }),
        leaf('insert-binary', '折半插入排序', 'algorithm', {
          idea: '二分定位插入点，再移动元素腾出位置。',
          complexity: '比较 O(n log n)，移动 O(n²)，稳定。',
          use: '减少比较次数但不减少移动量。',
          mechanism: '在直接插入的基础上，利用有序区的有序性，用二分查找快速定位插入位置；找到位置后仍需整体后移元素腾出空位，再把 key 写入。',
          complexityDetail: '比较次数约 O(n log n)，优于直接插入。元素移动次数在平均/最坏仍为 O(n²)。原地排序辅助空间 O(1)。',
          traits: '稳定；原地。它只优化“找位置”，不优化“挪元素”。边界：二分边界 low/high 更新、相等元素插入位置要保持稳定性。',
          code: `for i in range(1, n):\n    key = a[i]\n    lo, hi = 0, i\n    while lo < hi:  # 找插入点\n        mid=(lo+hi)//2\n        if a[mid] <= key: lo=mid+1\n        else: hi=mid\n    a[lo+1:i+1]=a[lo:i]; a[lo]=key`
        }),
        leaf('shell', '希尔排序', 'algorithm', {
          idea: '按递减间隔分组进行插入排序。',
          complexity: '依赖间隔序列；空间 O(1)，通常不稳定。',
          use: '中等规模的原地排序。',
          mechanism: '先设定较大 gap，把相距 gap 的元素视为一组做插入排序，让元素“大跨步”接近目标位置；随后逐步缩小 gap，直到 gap=1 退化为普通插入排序，此时序列已基本有序。',
          complexityDetail: '时间复杂度与增量序列有关，常见序列下平均优于 O(n²)，最坏可达 O(n²) 或更好但不固定；最好接近 O(n log n)。原地排序辅助空间 O(1)。',
          traits: '通常不稳定，因为跨 gap 交换会打乱相同元素相对顺序；原地。边界：gap 序列选择、最后必须归到 1。适合中等规模数组。',
          code: `gap = n // 2\nwhile gap > 0:\n    for i in range(gap, n):\n        # 对 gap 子序列插入排序\n        ...\n    gap //= 2`,
          noteId: 'shell-sort'
        }),
      ],
      {
        idea: '插入已有序区，逐步扩大有序范围。',
        complexity: '多为 O(n²)，直接插入最好 O(n)。',
        use: '小规模、局部有序或作为高级排序子过程。',
        mechanism: '插入类排序的核心是维护一个有序区，把未排序元素逐个放到正确位置。直接插入朴素移动，折半插入优化比较，希尔排序通过分组预排序减少后期移动成本。',
        complexityDetail: '直接/折半插入平均最坏 O(n²)，最好 O(n)；希尔排序依赖增量序列。空间通常 O(1)。比较与移动的比例是理解它们差异的关键。',
        traits: '直接插入和折半插入稳定，希尔排序通常不稳定。边界：空数组、重复元素、近乎有序输入。插入类排序常作为快排/归并的小区间优化。',
        code: `# 插入类共性\nfor x in unsorted:\n    insert x into sorted_region\n# 小规模/近乎有序时很实用`
      }
    ),

    branchNode(
      'exchange',
      '交换排序',
      'algorithm',
      [
        leaf('bubble', '冒泡排序', 'algorithm', {
          idea: '相邻逆序元素交换，每轮将极值推向边界。',
          complexity: '最好 O(n)，平均/最坏 O(n²)，空间 O(1)，稳定。',
          use: '教学、小规模数据。',
          mechanism: '重复扫描序列，比较相邻元素，若逆序则交换。每一轮会把当前未排序区的最大值“冒泡”到右端；若某轮没有发生交换，说明整体已有序，可提前结束。',
          complexityDetail: '最好情况已有序且使用交换标志，O(n)。平均/最坏需要多轮相邻交换，为 O(n²)。原地排序辅助空间 O(1)。',
          traits: '稳定；原地。优化点有 `flag` 提前终止和记录最后交换位置缩小边界。边界：空数组、全部相等、已逆序。交换次数多，不适合大数据量。',
          code: `for end in range(n-1, 0, -1):\n    swapped = False\n    for j in range(end):\n        if a[j] > a[j+1]:\n            a[j],a[j+1]=a[j+1],a[j]; swapped=True\n    if not swapped: break`,
          noteId: 'bubble-sort'
        }),
        leaf('quick', '快速排序', 'algorithm', {
          idea: '选择枢轴分区，再递归处理两侧。',
          complexity: '平均 O(n log n)，最坏 O(n²)，通常不稳定。',
          use: '通用内存排序，关注枢轴退化。',
          mechanism: '选一个 pivot，把小于 pivot 的元素放左边、大于的放右边（分区），pivot 落到最终位置；再对左右子区间递归同样操作。分区可用挖坑填数、左右指针或 Lomuto 方案。',
          complexityDetail: '平均时间 O(n log n)，最好分区均衡时 O(n log n)。最坏在已序/逆序且 pivot 选取差时退化为 O(n²)。递归栈平均 O(log n)，最坏 O(n)。',
          traits: '通常不稳定；原地分区版本辅助空间小。高频边界：pivot 选择、递归终止、重复元素处理、最坏退化。工程上常用随机化 pivot 或三数取中。',
          code: `def quick(a, l, r):\n    if l >= r: return\n    p = partition(a, l, r)\n    quick(a, l, p-1)\n    quick(a, p+1, r)\n# partition: pivot 归位`,
          noteId: 'quick-sort'
        }),
      ],
      {
        idea: '通过交换消除逆序。',
        complexity: '冒泡 O(n²)，快排平均 O(n log n)。',
        use: '根据数据规模与有序性选择。',
        mechanism: '交换类排序通过交换逆序对来减少无序程度。冒泡是相邻交换、过程稳定但慢；快排是分区交换、跳跃大且平均快，但依赖 pivot 质量。',
        complexityDetail: '冒泡最好 O(n)、平均最坏 O(n²)、空间 O(1)。快排平均/最好 O(n log n)、最坏 O(n²)、栈空间平均 O(log n)。',
        traits: '冒泡稳定、快排通常不稳定。快排最怕有序数组配合差 pivot；冒泡最怕大规模逆序。边界都要考虑空数组与重复元素。',
        code: `# 交换类取舍\nsmall_or_teaching -> bubble\nlarge_general -> quicksort\n# quicksort: random pivot 防退化`
      }
    ),

    branchNode(
      'selection',
      '选择排序',
      'algorithm',
      [
        leaf('select-simple', '简单选择排序', 'algorithm', {
          idea: '每轮选择无序区最小值放到边界。',
          complexity: 'O(n²)，空间 O(1)，不稳定。',
          use: '写入成本高且规模较小的场景。',
          mechanism: '把数组分为已排序区和未排序区。第 i 轮在未排序区扫描找到最小元素下标 minIdx，若不是当前位置则与 i 交换；重复 n-1 轮后整体有序。',
          complexityDetail: '无论最好/平均/最坏，比较次数都约 n(n-1)/2，时间 O(n²)。交换次数少，最多 n-1 次。原地排序辅助空间 O(1)。',
          traits: '不稳定；原地。典型反例：`[5, 5, 2]` 第一轮把 2 与第一个 5 交换，相同元素相对顺序改变。边界：空数组、重复值多时稳定性丢失。',
          code: `for i in range(n-1):\n    m = i\n    for j in range(i+1, n):\n        if a[j] < a[m]: m = j\n    if m != i: a[i], a[m] = a[m], a[i]`,
          noteId: 'select-sort'
        }),
        leaf('heap', '堆排序', 'algorithm', {
          idea: '建堆后反复取堆顶并调整。',
          complexity: 'O(n log n)，空间 O(1)，不稳定。',
          use: '需要稳定的最坏时间上界且原地排序。',
          mechanism: '先把数组建成大顶堆，堆顶即最大值；将堆顶与末尾交换，堆规模减一后对新堆顶下滤（heapify）恢复堆性质。重复直到堆为空，即得到升序序列。',
          complexityDetail: '建堆 O(n)，每次调整 O(log n) 共 n-1 次，总时间 O(n log n)，最好/平均/最坏同阶。原地排序辅助空间 O(1)。',
          traits: '不稳定；原地。优点是最坏时间有保证，缺点是缓存不友好、常数较大。边界：1 基编号下 `left=2i`、`right=2i+1`，建堆从 `⌊n/2⌋` 开始下滤；0 基数组则左孩子为 `2i+1`。',
          code: `# 大顶堆升序\nbuild_max_heap(a)\nfor end in range(n-1, 0, -1):\n    a[0], a[end] = a[end], a[0]\n    sift_down(a, 0, end)`,
          noteId: 'heap-sort'
        }),
      ],
      {
        idea: '反复选择当前最小或最大元素。',
        complexity: '简单选择 O(n²)，堆排序 O(n log n)。',
        use: '看重交换次数或最坏时间上界时考虑。',
        mechanism: '选择类排序每轮从未排序区“挑出”极值放到最终位置。简单选择靠线性扫描找极值；堆排序用堆结构高效维护极值，代价是结构调整。',
        complexityDetail: '简单选择：最好/平均/最坏均 O(n²)，空间 O(1)。堆排序：最好/平均/最坏均 O(n log n)，空间 O(1)。',
        traits: '两者通常都不稳定、都原地。简单选择交换少但比较多；堆排序最坏时间稳，但不稳定且对局部有序不敏感。边界：重复值稳定性、堆下标。',
        code: `# 选择类共性\nfor i in range(n):\n    pick extremum from unsorted\n    place it at boundary`
      }
    ),

    branchNode(
      'merge',
      '归并排序',
      'algorithm',
      [
        leaf('merge-two', '二路归并排序', 'algorithm', {
          idea: '递归拆分，再线性合并两个有序序列。',
          complexity: 'O(n log n)，空间 O(n)，稳定。',
          use: '稳定排序与链表排序。',
          mechanism: '采用分治思想：把序列从中间不断拆成两半，直到子序列长度为 1；再两两合并，在合并时按大小顺序把两个有序表归并成一个更大的有序表。',
          complexityDetail: '拆分层数 log n，每层合并总量 O(n)，因此最好/平均/最坏时间都是 O(n log n)。需要额外数组或链表指针辅助，空间 O(n)（数组版）；递归栈 O(log n)。',
          traits: '稳定；非原地（数组实现）。特别适合链表排序和外部排序。边界：合并时相等元素先取左侧以保持稳定；临时数组拷贝回原数组。',
          code: `def merge_sort(a):\n    if len(a) <= 1: return a\n    mid = len(a)//2\n    L = merge_sort(a[:mid])\n    R = merge_sort(a[mid:])\n    return merge(L, R)  # 线性合并`,
          noteId: 'merge-radix-sort'
        }),
      ],
      {
        idea: '把有序子序列逐步合并。',
        complexity: '时间 O(n log n)，空间通常 O(n)。',
        use: '追求稳定性和最坏时间保证时使用。',
        mechanism: '归并类排序的关键不在“找位置”，而在“合并两个已有序序列”。分解保证子问题规模缩小，合并保证结果有序，分治结构使时间复杂度稳定。',
        complexityDetail: '最好/平均/最坏均为 O(n log n)。主要代价是额外存储空间 O(n)，这也是它与快排、堆排的重要区别。',
        traits: '稳定，适合大数据外排序、链表排序。边界：递归深度、临时空间分配；数组归并不是原地算法。',
        code: `# 合并两个有序数组\nwhile i < len(L) and j < len(R):\n    if L[i] <= R[j]: out.append(L[i]); i+=1\n    else: out.append(R[j]); j+=1`
      }
    ),
    branchNode(
      'noncompare',
      '非比较排序',
      'algorithm',
      [
        leaf('count', '计数排序', 'algorithm', {
          idea: '按键值频次计数并还原顺序。',
          complexity: 'O(n+k)，空间 O(k)，可稳定。',
          use: '整数范围 k 不大的数据。',
          mechanism: '统计每个键值出现次数，做前缀和得到每个元素在输出中的位置，再反向扫描原数组把元素放入输出数组，从而避免元素之间的直接比较。',
          complexityDetail: '计数、前缀和、输出各为 O(n) 或 O(k)，总时间 O(n+k)。需要计数数组和输出数组，空间 O(n+k)。',
          traits: '可稳定（反向填充时）；非原地。不适合键值范围很大或浮点数。边界：要先确定 min/max 或 k 范围，k 过大时空间浪费严重。',
          code: `count = [0]*k\nfor x in a: count[x-minv]+=1\n# 前缀和后反向填充\nfor x in reversed(a):\n    out[count[x-minv]-1]=x; count[x-minv]-=1`
        }),
        leaf('bucket', '桶排序', 'algorithm', {
          idea: '将元素分桶，桶内排序后拼接。',
          complexity: '平均 O(n)，最坏 O(n²)，空间 O(n)。',
          use: '数据分布均匀时。',
          mechanism: '把数据按取值区间映射到多个桶中，每个桶内部再单独排序（常用插入排序或其他排序），最后按桶顺序拼接。若分布均匀，每个桶元素很少，整体接近线性。',
          complexityDetail: '平均情况下分桶 O(n)、桶内总排序接近 O(n)，总 O(n)。最坏情况所有元素落入同一桶，退化为桶内排序复杂度，如 O(n²)。空间 O(n+k)。',
          traits: '稳定性取决于桶内排序是否稳定。适合均匀分布的浮点数或区间数据。边界：桶数量/映射函数选择不当会严重退化。',
          code: `buckets = [[] for _ in range(k)]\nfor x in a:\n    buckets[index(x)].append(x)\nfor b in buckets: b.sort()\nres = sum(buckets, [])`
        }),
        leaf('radix', '基数排序', 'algorithm', {
          idea: '按位或关键字逐轮稳定分配。',
          complexity: 'O(d(n+k))，空间 O(n+k)，稳定。',
          use: '位数 d 有界的整数或字符串。',
          mechanism: '从低位到高位（LSD）或高位到低位（MSD）逐位进行稳定排序，每一轮只看一个关键字位。因为每轮稳定，低位排序结果会被高位排序保留，最终整体有序。',
          complexityDetail: 'd 轮分配与收集，每轮 O(n+k)，总时间 O(d(n+k))。空间 O(n+k)。当 d 很小且固定时，接近线性时间。',
          traits: '稳定；非原地。适合位数有限的整数、定长字符串、日期等。边界：负数需要偏移或单独处理；每轮使用的子排序必须稳定。',
          code: `exp = 1\nwhile maxv // exp > 0:\n    counting_sort_by_digit(a, exp)  # 稳定\n    exp *= 10`,
          noteId: 'merge-radix-sort'
        }),
      ],
      {
        idea: '利用键值范围或位次分配，避免比较。',
        complexity: '常见为 O(n+k) 或 O(d(n+k))。',
        use: '键值范围有限、分布可控的数据。',
        mechanism: '非比较排序不依赖“两个元素谁大谁小”的比较判定，而是利用计数、分桶、按位分配等信息直接确定位置。它们能突破比较排序平均 O(n log n) 下界，但有适用前提。',
        complexityDetail: '计数 O(n+k)、桶平均 O(n)、基数 O(d(n+k))。空间通常高于原地比较排序。性能高度依赖 k、d 和数据分布。',
        traits: '通常需要额外空间；计数/基数可稳定。边界：键范围过大、分布极不均匀、浮点/负数处理不当都会导致性能或正确性问题。',
        code: `# 非比较排序前提\nsmall_range -> counting\nuniform_dist -> bucket\nfixed_digits -> radix`
      }
    ),
  ],
  {
    idea: '排序算法按核心操作分为五类。',
    complexity: '比较类平均下界 O(n log n)。',
    use: '根据规模、有序性、稳定性和空间选择。',
    mechanism: '排序的本质是重排元素使其满足有序关系。插入/交换/选择/归并体现不同操作策略，非比较排序则利用键值结构信息。没有“万能最好”排序，只有匹配场景的排序。',
    complexityDetail: '常见复杂度：插入/冒泡/选择平均 O(n²)，快排平均 O(n log n) 最坏 O(n²)，归并/堆 O(n log n)，非比较类可达线性但有前提。空间从 O(1) 到 O(n+k)。',
    traits: '选型要看：数据规模、初始有序性、稳定性要求、内存限制、最坏时间容忍度。边界：重复键稳定性、递归深度、额外空间、特殊数据分布。',
    code: `# 排序选型速记\nsmall/nearly_sorted -> insertion\nstable+worst_nlogn -> merge\nin_place+worst_nlogn -> heap\ngeneral_fast -> quick`
  }
);


const searching = branchNode(
  'searching',
  '查找算法',
  'algorithm',
  [
    leaf('linear-search', '顺序查找', 'algorithm', {
      idea: '逐个比较直到找到目标或遍历结束。',
      complexity: 'O(n)，空间 O(1)。',
      use: '无序数据或小集合。',
      mechanism: '从序列一端开始，逐个将元素与目标 key 比较，相等则返回位置；若扫描完整个序列仍未找到，则查找失败。可加“哨兵”减少边界判断。',
      complexityDetail: '最好情况第一个命中 O(1)，平均 O(n/2) 即 O(n)，最坏未找到或在末尾 O(n)。辅助空间 O(1)。',
      traits: '对数据是否有序无要求，适配性强但效率低。边界：空表、重复键（返回第一个还是全部）、哨兵位置设置。链表也可顺序查找。',
      code: `for i, x in enumerate(a):\n    if x == key:\n        return i\nreturn -1`
    }),
    leaf('binary-search', '二分查找（折半）', 'algorithm', {
      idea: '在有序区间中比较中点并排除一半。',
      complexity: 'O(log n)，迭代空间 O(1)。',
      use: '有序且支持随机访问的数据。',
      mechanism: '维护 [lo, hi] 查找区间，取 mid 与 key 比较：相等返回；key 更小则到左半区；更大则到右半区。每次比较都排除一半候选，直到找到或区间为空。',
      complexityDetail: '最好 O(1)，平均/最坏 O(log n)。迭代实现辅助空间 O(1)，递归实现为 O(log n) 栈空间。前提是数据有序且能 O(1) 随机访问。',
      traits: '不稳定性概念不适用；核心边界是循环条件 `<`/`<=`、mid 计算、左右边界更新。对链表不友好，因为取 mid 需要遍历。重复元素需明确返回左/右边界。',
      code: `lo, hi = 0, n - 1\nwhile lo <= hi:\n    mid = (lo + hi) // 2\n    if a[mid] == key: return mid\n    if a[mid] < key: lo = mid + 1\n    else: hi = mid - 1`
    }),
    leaf('bst', '二叉搜索树（BST）', 'algorithm', {
      idea: '左子树键小于根，右子树键大于根。',
      complexity: '平均 O(log n)，退化最坏 O(n)。',
      use: '动态维护有序集合。',
      mechanism: 'BST 利用键序性质组织数据：查找时与根比较，小则走左、大则走右；插入也按同样路径落到空位。中序遍历 BST 可得到升序序列。',
      complexityDetail: '查找/插入/删除平均 O(log n)，树平衡时最好 O(log n)，插入有序序列退化成链时最坏 O(n)。空间 O(n)，递归操作栈平均 O(log n)。',
      traits: '动态性强，支持有序遍历和范围查询。边界：删除节点有三种情况（叶子、单子树、双子树）；重复键策略需约定。普通 BST 不自平衡，极端输入会退化。',
      code: `def search(node, key):\n    if not node or node.val == key: return node\n    if key < node.val: return search(node.left, key)\n    return search(node.right, key)`
    }),
    leaf('hash', '哈希表（散列表）', 'algorithm', {
      idea: '散列函数将键映射到桶，并处理冲突。',
      complexity: '平均 O(1)，最坏 O(n)。',
      use: '快速键值查找。',
      mechanism: '通过哈希函数把 key 映射到数组下标，实现近似直接寻址。不同 key 可能映射到同一位置（冲突），需用链地址法或开放定址法解决；装载因子过高时要扩容重哈希。',
      complexityDetail: '查找/插入/删除平均 O(1)。最坏在大量冲突或极端哈希下退化为 O(n)。空间 O(n)，装载因子和冲突策略影响常数与最坏性能。',
      traits: '擅长精确查找，不擅长范围查询和有序遍历。边界：哈希函数质量、冲突处理、扩容阈值、可变键不可哈希。最坏情况在安全场景需关注哈希攻击。',
      code: `# 理想情况\nidx = hash(key) % m\nbucket = table[idx]\n# 冲突：链地址法 / 开放定址法\nreturn bucket.find(key)`
    }),
  ],
  {
    idea: '利用顺序、有序性或散列缩小查找范围。',
    complexity: '从 O(n) 到平均 O(1)。',
    use: '根据数据是否有序、是否动态、是否需要范围查询选择。',
    mechanism: '查找算法的核心是减少无效比较。顺序查找不做假设，二分利用有序性折半，BST 利用树形有序动态维护，哈希利用映射直接定位。',
    complexityDetail: '顺序 O(n)；二分 O(log n)；BST 平均 O(log n) 最坏 O(n)；哈希平均 O(1) 最坏 O(n)。空间多为 O(1) 或 O(n)。',
    traits: '有序+静态数组选二分；动态有序集合选 BST/平衡树；只做精确键查找选哈希。边界：数据有序性、重复键、冲突、退化与随机访问能力。',
    code: `# 查找选型\nunordered_small -> linear\nsorted_array -> binary\nordered_dynamic -> BST\nkey_lookup -> hash`
  }
);


const ideas = branchNode(
  'ideas',
  '经典算法思想',
  'algorithm',
  [
    leaf('divide', '分治与递归', 'algorithm', {
      idea: '将问题拆为同类子问题，递归求解后合并。',
      complexity: '依递归树而定，常见 O(n log n)。',
      use: '归并、快速排序及结构化拆解。',
      mechanism: '分治包含三步：Divide 分解子问题、Conquer 递归求解、Combine 合并结果。子问题通常相互独立且与原问题同构，递归终止条件保证问题最终落到可直接求解的基例。',
      complexityDetail: '常用主定理分析。归并排序 T(n)=2T(n/2)+O(n)=O(n log n)。二分查找 T(n)=T(n/2)+O(1)=O(log n)。空间包括递归栈与合并辅助空间。',
      traits: '适合可拆分、可合并的问题。边界：递归终止条件、子问题重叠（重叠时应考虑 DP）、栈溢出。分治不等于动态规划，关键看子问题是否重叠。',
      code: `def solve(p):\n    if small(p): return base(p)\n    parts = divide(p)\n    res = [solve(x) for x in parts]\n    return combine(res)`
    }),
    leaf('greedy', '贪心算法', 'algorithm', {
      idea: '每步作局部最优选择，需证明其导向全局最优。',
      complexity: '问题相关，排序/堆常带来额外开销。',
      use: '具备贪心选择性质的问题。',
      mechanism: '贪心在每个决策阶段选择当前看起来最优的局部方案，不回头、不枚举所有可能。它能成立的前提是问题具备贪心选择性质和最优子结构，并通常需要交换论证或归纳证明。',
      complexityDetail: '复杂度取决于选择策略：如活动选择先排序 O(n log n)，Dijkstra 用堆 O((V+E)log V)，哈夫曼建树 O(n log n)。空间通常 O(1) 到 O(n)。',
      traits: '快但易错，局部最优不一定全局最优。边界：必须证明正确性；反例常见于 0/1 背包。适用场景包括区间调度、最小生成树、哈夫曼编码等。',
      code: `candidates.sort(key=rule)\nans = init\nfor x in candidates:\n    if feasible(ans, x):\n        ans = apply(ans, x)`
    }),
    leaf('dp', '动态规划（DP）', 'algorithm', {
      idea: '保存重叠子问题状态并通过转移求解。',
      complexity: '状态数 × 每状态转移数；空间随状态表变化。',
      use: '最优子结构与重叠子问题。',
      mechanism: 'DP 把原问题分解为重叠子问题，定义状态表示子问题答案，写出状态转移方程，并按合理顺序填表或记忆化搜索。核心是“记住已算过的结果”，避免指数级重复计算。',
      complexityDetail: '时间通常为 `O(状态数 × 转移代价)`，空间为 `O(状态数)`，可用滚动数组优化。比如 0/1 背包 O(nW) 时间、O(W) 空间优化。',
      traits: '适用于最优子结构+重叠子问题。边界：状态定义不清、转移遗漏、初始化错误、遍历顺序错误。与分治区别是子问题重叠；与贪心区别是需要考虑多种选择。',
      code: `# 自底向上\nfor i in range(1, n+1):\n    for j in range(1, m+1):\n        dp[i][j] = best(dp[i-1][j], dp[i][j-1], ...)`
    }),
    leaf('backtrack', '回溯与剪枝', 'algorithm', {
      idea: '在搜索树中试探，约束不满足时撤销选择。',
      complexity: '常指数级，剪枝减少实际搜索。',
      use: '组合、排列、约束满足问题。',
      mechanism: '回溯把解空间看成一棵决策树，沿路径做选择、递归深入；若发现当前路径不满足约束或不可能优于已知解，就撤销最近选择（回退）并尝试其他分支。剪枝是提升效率的关键。',
      complexityDetail: '最坏时间常为指数级，如排列 O(n!)、子集 O(2^n)。空间主要是递归栈和当前路径，通常 O(n) 或 O(depth)。剪枝不改变最坏上界，但能大幅降低实际运行。',
      traits: '适合需要“找所有解/可行解”的问题。边界：状态恢复必须完整、去重条件要正确、剪枝条件不能误删合法解。常见题：全排列、N 皇后、组合总和。',
      code: `def dfs(path, choices):\n    if done(path): ans.append(path[:]); return\n    for c in choices:\n        if not ok(c): continue  # 剪枝\n        path.append(c); dfs(path, next_choices)\n        path.pop()              # 回溯`
    }),
  ],
  {
    idea: '跨问题复用的求解策略。',
    complexity: '从对数级到指数级不等。',
    use: '先识别问题结构，再匹配思想模板。',
    mechanism: '算法思想是比具体算法更高一层的“解题范式”。分治拆解合并、贪心局部决策、DP 记忆重叠子问题、回溯试探撤销。识别问题特征比背代码更重要。',
    complexityDetail: '分治常见 O(n log n)，贪心依策略而定，DP 通常多项式但受状态规模限制，回溯常指数级。空间从 O(1) 到 O(状态表)/O(depth)。',
    traits: '选型关键：子问题是否独立（分治）、局部最优能否证明（贪心）、是否有重叠子问题（DP）、是否需要穷举搜索（回溯）。边界在于证明正确性和控制复杂度。',
    code: `# 思想选型\nindependent_subproblems -> divide\nprovable_local_best -> greedy\noverlap_subproblems -> dp\nsearch_all_feasible -> backtrack`
  }
);


const TREE: Node = {
  id: 'root',
  label: '数据结构与算法',
  branch: 'root',
  idea: '数据结构组织数据，算法处理数据并解决问题。',
  complexity: '这是知识体系导航节点，不对应单一复杂度。',
  use: '从数据关系出发选择结构，再结合约束设计算法。',
  mechanism: '沃斯提出“程序 = 数据结构 + 算法”。数据结构决定数据如何组织、存储和访问，算法决定如何在这些结构上完成计算。两者相互制约：选错结构会放大算法代价，选错算法也会浪费结构优势。',
  complexityDetail: '整体复杂度无法用单一公式概括：线性结构操作常为 O(1)~O(n)，树图遍历常为 O(n)/O(V+E)，排序与查找覆盖 O(log n) 到 O(n²) 甚至指数级。学习时应同时关注时间与空间。',
  traits: '学习边界：先看数据关系（线性/层次/网状），再看操作需求（查找、插入、排序、路径），最后权衡最坏情况、稳定性、空间和实现成本。没有绝对最优，只有场景最优。',
  code: `# 选型思路\ndef choose(problem):\n    ds = model_data(problem)\n    algo = match_goal(problem)\n    return evaluate(ds, algo)`,
  children: [
    leaf(
      'complexity',
      '复杂度分析',
      'algorithm',
      {
        idea: '用大 O 描述输入规模 n 增长时，基本操作次数与额外空间如何增长。',
        complexity: '分析工具本身不对应单一复杂度；常见 O(1)、O(log n)、O(n)、O(n²)。',
        use: '比较算法效率、估算可承受的数据规模，并在时间与空间之间做权衡。',
        mechanism: '复杂度分析不拿秒表测单次数值，而是数基本操作 T(n) 随 n 的增长趋势；大 O 去掉常数、低次项与系数，只保留最高次项。空间复杂度 S(n) 统计算法运行时额外借用的临时内存。',
        complexityDetail: '时间侧常见 O(1)、O(log n)、O(n)、O(n log n)、O(n²) 与 O(2ⁿ)；空间侧常见 O(1)、O(n) 与递归栈 O(log n)/O(n)。分析时区分最好、平均与最坏，工程与考研默认看最坏情况。',
        traits: '核心边界：输入规模 n 是否足够大、是否关注最坏情况、有无额外内存预算。增长率口诀 O(1) < O(log n) < O(n) < O(n log n) < O(n²) < O(2ⁿ)。',
        code: `# 复杂度分析\ndef count_ops(n):\n    return 3*n*n + 5*n + 10  # O(n²)`,
        noteId: 'algorithm-intro',
      }
    ),
    branchNode(
      'structure',
      '数据结构',
      'structure',
      [linear, trees, graph],
      {
        idea: '研究数据的逻辑关系、存储方式与操作。',
        complexity: '复杂度依具体结构而定。',
        use: '先建模数据关系，再选择存储与操作方案。',
        mechanism: '数据结构关注三件事：逻辑结构（数据之间是什么关系）、存储结构（在内存里怎么放）、运算实现（如何高效增删改查）。线性、树形、图状分别对应一对一、层次和多对多关系。',
        complexityDetail: '访问、插入、删除、遍历的复杂度差异很大。顺序表访问 O(1) 但插入 O(n)，链表反之；树平衡时常 O(log n)，退化时 O(n)；图遍历常为 O(V+E)。',
        traits: '核心边界是数据规模、操作频率、是否随机访问、是否有序、内存限制。设计时先问“数据长什么样、最常做什么操作”，再决定结构。',
        code: `# 数据结构选型\nif relation == 'linear': ...\nelif relation == 'hierarchical': ...\nelif relation == 'network': ...`
      }
    ),
    branchNode(
      'algorithm',
      '核心算法',
      'algorithm',
      [sorts, searching, ideas],
      {
        idea: '研究求解步骤及正确性、效率与资源开销。',
        complexity: '从 O(1) 到指数级，视问题而定。',
        use: '在正确性前提下权衡时间、空间与实现复杂度。',
        mechanism: '算法是解决问题的明确步骤序列。评价算法不仅看能否得到正确结果，还要看时间复杂度、空间复杂度、稳定性/适用性以及工程实现成本。好的算法通常建立在合适的数据结构之上。',
        complexityDetail: '查找可达 O(1)~O(n)，排序比较类平均下界 O(n log n)，图算法常见 O(V+E) 或带 log，回溯/暴力搜索可能到指数级。分析时要看最好/平均/最坏。',
        traits: '高频边界：输入规模、最坏情况、重复数据、数据分布、是否要求稳定/原地。先保证正确性，再优化效率；不要脱离数据结构谈算法。',
        code: `# 算法评估\ncorrectness()\ntime_complexity()\nspace_complexity()\nedge_cases()`
      }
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

function findPath(node: Node, id: string, path: Node[] = []): Node[] | null {
  const next = [...path, node];
  if (node.id === id) return next;
  for (const child of node.children ?? []) {
    const found = findPath(child, id, next);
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
  const selectedPath = useMemo(() => (selected ? findPath(TREE, selected) : null), [selected]);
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
    { id: 'depth', label: '折叠至二级分类' },
    { id: 'structure', label: '仅看数据结构' },
    { id: 'algorithm', label: '仅看算法' },
  ];

  return (
    <section className="col-span-full overflow-hidden rounded-3xl border border-[#E6E0D6] bg-[#FDFBF7] shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E0D6] px-5 py-4">
        <div>
          <h2 className="font-serif-book text-2xl font-bold text-[#1F1D1A]">数据结构与算法全景导图</h2>
          <p className="mt-1 text-[15px] leading-relaxed text-[#645D57]">
            单击节点查看精讲速查，双击或点橙色圆点直达笔记；点击画布空白处切换滚轮缩放（再点一次取消）。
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
          <div className="absolute right-3 top-3 z-10">
            <div className="flex items-center gap-1 rounded-xl border border-[#E6DFD3] bg-[#FDFBF7]/95 p-1 shadow-sm backdrop-blur">
              <span
                className={`mx-1.5 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-sm font-medium ${
                  zoomActive ? 'text-[#4F6F5A]' : 'text-[#8C837A]'
                }`}
                aria-label={zoomActive ? '滚轮缩放已开启' : '滚轮缩放未开启'}
                title={zoomActive ? '滚轮缩放已开启' : '滚轮缩放未开启'}
              >
                <span className={`h-2 w-2 rounded-full ${zoomActive ? 'bg-[#6B8E78] animate-pulse' : 'bg-[#CFC5B8]'}`} />
                <span className="hidden sm:inline">{zoomActive ? '缩放开启' : '缩放关闭'}</span>
              </span>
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
                ? 'border-[#6B8E78] ring-2 ring-[#6B8E78]/20'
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
              setZoomActive((v) => !v);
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
          <div className="mt-4 rounded-2xl border border-[#E6E0D6] bg-[#FFFCF7] p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#ECE4D8] pb-4">
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-medium tracking-wide text-[#8A7D6B]">
                  {(selectedPath ?? [selectedNode]).map((n) => n.label).join(' / ')}
                </div>
                <h3 className="mt-1.5 font-sans text-xl font-bold tracking-tight text-[#2C3531]">
                  {selectedNode.label}
                </h3>
                {note && (
                  <p className="mt-1.5 text-[15px] leading-relaxed text-[#645D57]">{note.summary}</p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {note ? (
                  <button
                    type="button"
                    onClick={() => goToNote(note.id)}
                    className="inline-flex items-center rounded-xl bg-[#6B8E78] px-4 py-2.5 text-[15px] font-semibold text-white shadow-sm transition hover:bg-[#5F816C]"
                  >
                    进入互动实验室 →
                  </button>
                ) : (
                  <span className="inline-flex items-center rounded-xl border border-[#DDD4C6] bg-[#F7F3EC] px-3.5 py-2 text-[15px] font-medium text-[#7A7268]">
                    待补充互动实验
                  </span>
                )}
                <button
                  type="button"
                  aria-label="关闭速查卡片"
                  onClick={() => setSelected(null)}
                  className="rounded-xl border border-[#DDD4C6] bg-white p-2.5 text-[#78716C] transition hover:bg-[#F7F3EC] hover:text-[#3F3A36]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-[#E8E1D6] bg-white p-4">
                <div className="flex items-center gap-2 text-[15px] font-bold text-[#5F6F65]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#7FA38D]" />
                  核心思想与运行机制
                </div>
                <p className="mt-2.5 text-[15px] leading-relaxed text-[#4A443F]">{selectedNode.mechanism}</p>
              </div>

              <div className="rounded-xl border border-[#E8E1D6] bg-white p-4">
                <div className="flex items-center gap-2 text-[15px] font-bold text-[#8A6A45]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#C4925A]" />
                  时间与空间复杂度分析
                </div>
                <p className="mt-2.5 text-[15px] leading-relaxed text-[#4A443F]">{selectedNode.complexityDetail}</p>
              </div>

              <div className="rounded-xl border border-[#E8E1D6] bg-white p-4">
                <div className="flex items-center gap-2 text-[15px] font-bold text-[#5F6F65]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#7FA38D]" />
                  稳定性 / 核心特性与边界条件
                </div>
                <p className="mt-2.5 text-[15px] leading-relaxed text-[#4A443F]">{selectedNode.traits}</p>
              </div>

              <div className="rounded-xl border border-[#E8E1D6] bg-white p-4">
                <div className="flex items-center gap-2 text-[15px] font-bold text-[#8A6A45]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#C4925A]" />
                  典型应用与核心代码骨架
                </div>
                <pre className="mt-2.5 overflow-x-auto whitespace-pre-wrap rounded-lg bg-[#FAF8F5] p-3 font-mono text-[15px] leading-relaxed text-[#4A443F]">{selectedNode.code}</pre>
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
        以结构组织数据，以算法解决问题。单击节点查看精讲速查，双击节点或橙色圆点直达已收录互动实验室。
      </p>
    </header>
    <DsAlgoMindMap />
  </article>
);
