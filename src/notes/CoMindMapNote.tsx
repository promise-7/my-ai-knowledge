import { useMemo, useState } from 'react';
import type { FC } from 'react';
import { useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { NOTES } from '../data/notes';

type Branch = 'root' | 'green' | 'amber';

interface CoNode {
  id: string;
  label: string;
  branch: Branch;
  summary: string;
  detail: string;
  os: string;
  formula: string;
  noteId?: string;
  children?: CoNode[];
}

const leaf = (
  id: string,
  label: string,
  branch: Branch,
  fields: { summary: string; detail: string; os: string; formula: string; noteId?: string }
): CoNode => ({ id, label, branch, ...fields });

const branch = (
  id: string,
  label: string,
  b: Branch,
  children: CoNode[],
  fields: { summary: string; detail: string; os: string; formula: string; noteId?: string }
): CoNode => ({ id, label, branch: b, children, ...fields });

const TREE: CoNode = branch(
  'root',
  '计算机组成原理',
  'root',
  [
    branch(
      'overview',
      '① 计算机系统概述',
      'green',
      [
        leaf('von-neumann', '冯·诺依曼五大部件', 'green', {
          summary: '运算器、控制器、存储器、输入、输出，以“存储程序”为核心。',
          detail:
            '程序与数据一样以二进制形式存放在存储器中，CPU 按地址逐条取出指令并执行。五大部件通过总线连接：运算器负责算术逻辑运算，控制器负责取指译码与发号施令，存储器保存程序和数据，输入/输出设备完成人机与外界交互。',
          os: '操作系统管理的“资源”正是这五类硬件：CPU 时间、内存空间、磁盘与 I/O 设备。',
          formula: '存储程序 + 程序控制 = 冯·诺依曼机',
          noteId: 'cs-overview',
        }),
        leaf('performance', '字长 / 主频 / CPI / MIPS', 'green', {
          summary: '性能不是只看主频，要用“指令数 × CPI ÷ 主频”算执行时间。',
          detail:
            '字长是 CPU 一次能并行处理的二进制位数；主频 f 是时钟频率；CPI 是每条指令平均时钟周期数；MIPS = f ÷ (CPI × 10⁶)。执行时间 T = 指令数 × CPI ÷ f。主频高但 CPI 也高时，性能未必更好。',
          os: '进程调度的“时间片”最终换算成时钟周期；上下文切换开销也由寄存器数量与主频决定。',
          formula: 'T = IC × CPI ÷ f    MIPS = f ÷ (CPI × 10⁶)',
          noteId: 'cs-overview',
        }),
        leaf('hierarchy', '硬件层次与程序翻译', 'green', {
          summary: '高级语言 → 汇编 → 机器码，逐层落到硬件执行。',
          detail:
            '计算机系统是层次结构：应用程序、语言处理程序、操作系统、指令系统、微体系结构、数字逻辑、器件。上层通过下层提供的接口工作，越往下越接近物理实现。',
          os: 'OS 位于指令系统之上，用特权指令和中断机制屏蔽硬件细节。',
          formula: '应用 → OS → ISA → 微架构 → 门电路',
        }),
      ],
      {
        summary: '建立“程序如何变成电信号”的整机视角，并掌握性能度量。',
        detail:
          '从冯·诺依曼架构出发，理解 CPU、内存、I/O 如何协同完成“取指—译码—执行”。性能指标必须综合指令数、CPI 与主频，不能迷信单一数字。',
        os: '这是《操作系统》的前置地图：后面所有调度、内存、I/O 管理都建立在这套硬件模型上。',
        formula: '整机 = 五大部件 + 总线 + 存储程序',
        noteId: 'cs-overview',
      }
    ),
    branch(
      'data',
      '② 数据的表示与运算',
      'amber',
      [
        leaf('complement', '原码 / 反码 / 补码', 'amber', {
          summary: '补码把减法变成加法，是计算机统一运算的核心技巧。',
          detail:
            '正数三种码相同；负数反码为符号位不变、其余取反，补码为反码加一。n 位补码表示范围是 −2ⁿ⁻¹ ~ 2ⁿ⁻¹−1。用“钟表拨针”理解：减去 3 等于加上 9（模 12），补码就是同余意义下的“正数替身”。',
          os: 'OS 中的优先级、文件偏移、地址计算大量使用补码；理解溢出才能理解地址回绕与安全漏洞。',
          formula: '[−x]补 = 2ⁿ − x (mod 2ⁿ)',
          noteId: 'cs-number',
        }),
        leaf('overflow', '双符号位与溢出判断', 'amber', {
          summary: '两个符号位 01 为正溢、10 为负溢，11 只是正常负数。',
          detail:
            '补码加法中，符号位与最高数值位产生的进位不同即溢出。采用双符号位（变形补码）时，运算结果符号位为 01 表示正溢出，10 表示负溢出，00/11 表示正常。溢出是“结果超出表示范围”，与进位不是一回事。',
          os: '进程地址空间上界、引用计数、时间戳都依赖溢出边界；内核必须显式检查。',
          formula: 'OF = C符号位 ⊕ C最高数值位',
          noteId: 'cs-number',
        }),
        leaf('ieee754', 'IEEE 754 浮点数', 'amber', {
          summary: 'float 32 位 = 1 符号 + 8 阶码 + 23 尾数，隐含前导 1。',
          detail:
            '规格化数阶码采用移码（偏置 127），尾数只存小数部分，整数部分的 1 被隐含。真值 = (−1)^S × 1.M × 2^(E−127)。0.1 与 0.2 在二进制中都是无限循环小数，截断后相加自然不等于精确的 0.3。',
          os: '浮点异常、NaN 传播会影响数值程序；OS 保存浮点寄存器现场属于上下文的一部分。',
          formula: 'V = (−1)^S × 1.M × 2^(E−127)',
          noteId: 'cs-number',
        }),
      ],
      {
        summary: '机器里没有“负号”和“小数点”，只有 0/1 与约定。',
        detail:
          '整数用补码统一加减，浮点数用 IEEE 754 的符号、阶码、尾数三段式表示。掌握编码、溢出与精度损失，才能解释程序里的“诡异数字”。',
        os: 'OS 的地址、权限位、文件大小、时间戳全部是定长二进制；浮点精度影响调度统计与性能计数。',
        formula: '整数补码 + 浮点 IEEE 754 = 机器数字观',
        noteId: 'cs-number',
      }
    ),
    branch(
      'memory',
      '③ 存储系统',
      'green',
      [
        leaf('hierarchy-pyramid', '存储层次金字塔', 'green', {
          summary: '寄存器 → Cache → 主存 → 外存：越快越贵越小。',
          detail:
            'CPU 寄存器纳秒级、容量几百字节；Cache 几纳秒、几 MB；主存几十纳秒、几 GB；SSD/HDD 微秒到毫秒、TB 级。层次结构依靠“局部性原理”把热点数据搬到上层，用低价大容量逼近高价高速度。',
          os: '虚拟内存把主存当 Cache、把磁盘当后备存储，本质是同一套层次思想。',
          formula: '平均访问时间 = 命中率 × 快 + 缺失率 × 慢',
          noteId: 'cs-cache',
        }),
        leaf('main-memory', '主存译码与芯片扩容', 'green', {
          summary: '地址线定容量，数据线定字长，位扩展 + 字扩展拼出大内存。',
          detail:
            '存储芯片容量 = 2^地址线数 × 数据线位数。例如 2K×8 位芯片有 11 根地址线、8 根数据线。需要 8K×32 位时，用 4 片做位扩展成 32 位、再用 4 组做字扩展成 8K，共 16 片。',
          os: '物理内存按页框划分，OS 需要知道内存颗粒的真实容量与地址映射。',
          formula: '容量 = 2^A × D，芯片数 = 目标容量 ÷ 单片容量',
          noteId: 'cs-cache',
        }),
        leaf('cache-map', '直接映射 / 组相联 / 全相联', 'green', {
          summary: '地址切成 Tag | Index | Offset，用 Index 找组、Tag 比对命中。',
          detail:
            '直接映射：组号 = 块号 mod 组数，硬件简单但冲突多；全相联：任意块可放任意行，命中率高但比较器多；组相联折中：组间直接、组内全相联。替换常用 LRU，写策略分写直达与写回。',
          os: '页表项与 TLB 也是“索引 + 标签”结构，Cache 的命中/缺失思想直接迁移到虚拟内存。',
          formula: '地址位 = Tag + Index + Offset',
          noteId: 'cs-cache',
        }),
      ],
      {
        summary: '用“金字塔 + 局部性”解释为什么小 Cache 能撑起大内存的性能。',
        detail:
          '存储系统解决速度、容量、成本的矛盾。主存靠译码与扩容组成，Cache 靠映射与替换策略提高命中率。地址切分是理解一切缓存与页表的总钥匙。',
        os: '《操作系统》内存管理就是放大版 Cache：页表、TLB、缺页、置换算法一一对应。',
        formula: '局部性原理 = 时间局部性 + 空间局部性',
        noteId: 'cs-cache',
      }
    ),
    branch(
      'cpu-io',
      '④ CPU 与总线 I/O',
      'amber',
      [
        leaf('registers', 'PC / IR / MAR / MDR / PSW', 'amber', {
          summary: '五个寄存器记录“执行到哪、执行什么、访问谁、状态如何”。',
          detail:
            'PC 存下一条指令地址；IR 存当前指令；MAR 存要访问的存储单元地址；MDR 存读出或写入的数据；PSW 存标志位与特权状态。取指时 PC→MAR→主存→MDR→IR，PC 自增。',
          os: '进程上下文切换保存的正是这些寄存器 + 通用寄存器 + 页表基址。',
          formula: '取指：PC→MAR→M[MAR]→MDR→IR，PC+1',
          noteId: 'cs-cpu',
        }),
        leaf('pipeline', '指令周期与五级流水线', 'amber', {
          summary: '取指、译码、执行、访存、写回重叠进行，吞吐率接近 1 条/周期。',
          detail:
            '理想 k 级流水线执行 n 条指令需 (k + n − 1) 个周期，加速比 S = nk ÷ (k + n − 1)。结构冒险缺硬件、数据冒险靠转发或停顿、控制冒险靠预测或延迟槽。插入气泡会拉长总时间。',
          os: '流水线让“CPU 一直在忙”，OS 才能用时间片制造并发假象；中断会打断流水线并保存现场。',
          formula: 'T = (k + n − 1) × Δt，S ≈ k（n 很大时）',
          noteId: 'cs-cpu',
        }),
        leaf('bus', '三总线与总线仲裁', 'amber', {
          summary: '数据总线传内容、地址总线指位置、控制总线发命令。',
          detail:
            '总线是多个部件共享的通信干线。数据总线宽度决定一次传多少位，地址总线宽度决定寻址空间，控制总线传递读/写、中断、仲裁等信号。多主设备竞争时需仲裁器决定使用权。',
          os: '设备驱动的寄存器访问、DMA 传输都发生在总线上；总线带宽是 I/O 性能上限。',
          formula: '寻址空间 = 2^地址线数；带宽 = 宽度 × 频率',
          noteId: 'cs-busio',
        }),
        leaf('interrupt-dma', '中断隐指令与 DMA', 'amber', {
          summary: '中断让 CPU 处理零散事件，DMA 让硬件成批搬运数据。',
          detail:
            '中断响应由硬件“隐指令”完成：关中断、保存 PC/PSW、查中断向量表转处理程序。DMA 由 DMA 控制器接管总线，按块搬运数据，仅在开始和结束时打断 CPU，适合磁盘、网卡等高速成批 I/O。',
          os: '中断是 OS 从用户态进入内核态的唯一入口；DMA 完成中断是设备驱动的工作起点。',
          formula: '中断：保存 PC/PSW → 向量表 → ISR；DMA：预处理 → 数据传送 → 后处理',
          noteId: 'cs-busio',
        }),
      ],
      {
        summary: 'CPU 是大脑，总线是神经，I/O 是感官与手脚。',
        detail:
          '理解寄存器与数据通路，才能看懂指令如何一步步执行；理解流水线，才能理解吞吐率与冒险；理解总线与中断/DMA，才能理解外设如何与主机协作。',
        os: '进程上下文、中断处理、设备驱动、DMA 缓冲区，全部落在这四个知识点上。',
        formula: 'CPU 内部数据通路 + 系统总线 + 中断/DMA = 整机协作',
        noteId: 'cs-cpu',
      }
    ),
  ],
  {
    summary: '四大分支、五篇互动笔记，搭建《操作系统》所需的完整硬件地基。',
    detail:
      '先建立整机与性能视角，再理解 0/1 如何表示数字，接着用存储金字塔解释速度矛盾，最后深入 CPU 数据通路、流水线与总线 I/O。',
    os: '这张图就是硬件与操作系统之间的桥：每个节点都标注了它在 OS 中的对应概念。',
    formula: '概述 → 数据 → 存储 → CPU/IO',
  }
);

const COLORS: Record<Branch, { fill: string; stroke: string; text: string; line: string }> = {
  root: { fill: '#2F4A3C', stroke: '#243B30', text: '#FDFBF7', line: '#4F6F5A' },
  green: { fill: '#EFF5F1', stroke: '#B8D0C1', text: '#2F5D45', line: '#7FA38D' },
  amber: { fill: '#FAF1E6', stroke: '#E3C6A4', text: '#7A4A25', line: '#C4925A' },
};

const NODE_HEIGHT = 42;
const LAYER_GAP = 300;
const LEAF_GAP = 60;
const PADDING = 46;
const COLLAPSED_DEFAULT = new Set<string>();

interface Placed {
  node: CoNode;
  x: number;
  y: number;
  width: number;
  depth: number;
  collapsed: boolean;
}

function nodeWidth(label: string, depth: number): number {
  const charW = depth === 0 ? 18 : 16;
  const base = depth === 0 ? 168 : depth === 1 ? 168 : 148;
  return Math.max(base, label.length * charW + 34);
}

function layout(root: CoNode, collapsed: Set<string>) {
  const nodes: Placed[] = [];
  const links: { from: Placed; to: Placed }[] = [];
  let leafCursor = 0;

  const walk = (node: CoNode, depth: number): Placed => {
    const kids = collapsed.has(node.id) ? [] : (node.children ?? []).map((child) => walk(child, depth + 1));
    const y = kids.length ? (kids[0].y + kids[kids.length - 1].y) / 2 : 30 + leafCursor++ * LEAF_GAP;
    const placed: Placed = {
      node,
      x: depth * LAYER_GAP,
      y,
      width: nodeWidth(node.label, depth),
      depth,
      collapsed: collapsed.has(node.id),
    };
    nodes.push(placed);
    kids.forEach((kid) => links.push({ from: placed, to: kid }));
    return placed;
  };

  walk(root, 0);

  const minX = Math.min(...nodes.map((n) => n.x));
  const maxX = Math.max(...nodes.map((n) => n.x + n.width));
  const minY = Math.min(...nodes.map((n) => n.y - NODE_HEIGHT / 2));
  const maxY = Math.max(...nodes.map((n) => n.y + NODE_HEIGHT / 2));
  const width = maxX - minX + PADDING * 2;
  const height = maxY - minY + PADDING * 2;
  return {
    nodes,
    links,
    viewBox: `${minX - PADDING} ${minY - PADDING} ${width} ${height}`,
    contentHeight: height,
  };
}

function findNode(node: CoNode, id: string): CoNode | null {
  if (node.id === id) return node;
  for (const child of node.children ?? []) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
}

function findPath(node: CoNode, id: string, path: CoNode[] = []): CoNode[] | null {
  const next = [...path, node];
  if (node.id === id) return next;
  for (const child of node.children ?? []) {
    const found = findPath(child, id, next);
    if (found) return found;
  }
  return null;
}

export const CoMindMap: FC = () => {
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set(COLLAPSED_DEFAULT));
  const [selected, setSelected] = useState<string | null>(null);

  const map = useMemo(() => layout(TREE, collapsed), [collapsed]);
  const selectedNode = useMemo(() => (selected ? findNode(TREE, selected) : null), [selected]);
  const selectedPath = useMemo(() => (selected ? findPath(TREE, selected) : null), [selected]);
  const note = selectedNode?.noteId ? NOTES.find((item) => item.id === selectedNode.noteId) : undefined;

  const goToNote = (noteId?: string) => {
    if (!noteId || !NOTES.some((item) => item.id === noteId)) return;
    setSelected(null);
    navigate(`/note/${noteId}`);
  };

  const toggle = (id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const canvasHeight = Math.max(520, Math.min(900, Math.round(map.contentHeight * 0.9 + 30)));

  return (
    <section className="col-span-full overflow-hidden rounded-3xl border border-[#E6E0D6] bg-[#FDFBF7] shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E0D6] px-5 py-4">
        <div>
          <h2 className="font-serif-book text-2xl font-bold text-[#1F1D1A]">计算机组成原理全景思维导图</h2>
          <p className="mt-1 text-[15px] leading-relaxed text-[#645D57]">
            单击节点查看“硬件含义 + OS 衔接”速查，双击节点或点击右上角橙点直接进入对应互动实验室。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setCollapsed(new Set());
              setSelected(null);
            }}
            className="rounded-lg border border-[#D8D0C5] bg-white px-3 py-2 text-sm font-semibold text-[#4A443F] transition hover:bg-[#F3EFE8]"
          >
            全部展开
          </button>
          <button
            type="button"
            onClick={() => {
              setCollapsed(new Set(['overview', 'data', 'memory', 'cpu-io']));
              setSelected(null);
            }}
            className="rounded-lg border border-[#D8D0C5] bg-white px-3 py-2 text-sm font-semibold text-[#4A443F] transition hover:bg-[#F3EFE8]"
          >
            折叠到四大分支
          </button>
        </div>
      </div>

      <div className="p-4">
        <div
          className="w-full overflow-hidden rounded-2xl border border-[#E6E0D6] bg-[#FAF8F5]"
          style={{
            height: canvasHeight,
            backgroundImage: 'radial-gradient(#DDD6CB 0.65px, transparent 0.65px)',
            backgroundSize: '14px 14px',
          }}
          onClick={() => setSelected(null)}
        >
          <svg
            viewBox={map.viewBox}
            preserveAspectRatio="xMidYMid meet"
            className="h-full w-full select-none"
            role="img"
            aria-label="计算机组成原理思维导图"
          >
            <defs>
              <filter id="coPaperShadow" x="-20%" y="-20%" width="140%" height="150%">
                <feDropShadow dx="0" dy="2" stdDeviation="2.2" floodColor="#594B3D" floodOpacity=".12" />
              </filter>
            </defs>

            {map.links.map((link) => {
              const startX = link.from.x + link.from.width + 20;
              const endX = link.to.x;
              const midX = (startX + endX) / 2;
              return (
                <path
                  key={`${link.from.node.id}-${link.to.node.id}`}
                  d={`M ${startX} ${link.from.y} C ${midX} ${link.from.y}, ${midX} ${link.to.y}, ${endX} ${link.to.y}`}
                  fill="none"
                  stroke={COLORS[link.to.node.branch].line}
                  strokeWidth="2.2"
                />
              );
            })}

            {map.nodes.map((placed) => {
              const color = COLORS[placed.node.branch];
              const isSelected = selected === placed.node.id;
              const hasNote = Boolean(
                placed.node.noteId && NOTES.some((item) => item.id === placed.node.noteId)
              );
              const fontSize = placed.depth === 0 ? 17 : placed.depth === 1 ? 16 : 15;
              return (
                <g
                  key={placed.node.id}
                  onClick={(event) => {
                    event.stopPropagation();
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
                    rx="11"
                    fill={color.fill}
                    stroke={isSelected ? '#B77932' : color.stroke}
                    strokeWidth={isSelected ? 2.8 : 1.5}
                    filter="url(#coPaperShadow)"
                  />
                  <text
                    x={placed.x + 15}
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
                        goToNote(placed.node.noteId);
                      }}
                      onDoubleClick={(event) => event.stopPropagation()}
                      className="cursor-pointer"
                      role="button"
                      aria-label={`进入 ${placed.node.label} 互动笔记`}
                    >
                      <circle cx={placed.x + placed.width - 13} cy={placed.y - 11} r="5.5" fill="#C4925A" />
                      <circle cx={placed.x + placed.width - 13} cy={placed.y - 11} r="11" fill="transparent" />
                      <text x={placed.x + placed.width - 13} y={placed.y - 7.5} textAnchor="middle" fontSize="11" fill="#FFFFFF">
                        ↗
                      </text>
                    </g>
                  )}
                  {placed.node.children?.length ? (
                    <g
                      onClick={(event) => {
                        event.stopPropagation();
                        toggle(placed.node.id);
                      }}
                      onDoubleClick={(event) => event.stopPropagation()}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={placed.x + placed.width + 13}
                        cy={placed.y}
                        r="10"
                        fill="#FDFBF7"
                        stroke={color.stroke}
                      />
                      <text
                        x={placed.x + placed.width + 13}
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
                <p className="mt-1.5 text-[15px] leading-relaxed text-[#645D57]">{selectedNode.summary}</p>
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
                    概念节点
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
                  硬件层含义
                </div>
                <p className="mt-2.5 text-[15px] leading-relaxed text-[#4A443F]">{selectedNode.detail}</p>
              </div>
              <div className="rounded-xl border border-[#E8E1D6] bg-white p-4">
                <div className="flex items-center gap-2 text-[15px] font-bold text-[#8A6A45]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#C4925A]" />
                  与《操作系统》的衔接
                </div>
                <p className="mt-2.5 text-[15px] leading-relaxed text-[#4A443F]">{selectedNode.os}</p>
              </div>
              <div className="rounded-xl border border-[#E8E1D6] bg-white p-4 md:col-span-2">
                <div className="flex items-center gap-2 text-[15px] font-bold text-[#5F6F65]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#7FA38D]" />
                  核心公式 / 速记
                </div>
                <pre className="mt-2.5 overflow-x-auto whitespace-pre-wrap rounded-lg bg-[#FAF8F5] p-3 font-mono text-[15px] leading-relaxed text-[#4A443F]">
                  {selectedNode.formula}
                </pre>
              </div>
            </div>
          </div>
        )}

        <div className="mt-4 border-t border-[#EAE4D9] pt-4">
          <div className="flex items-center gap-2 text-[15px] font-bold text-[#6B6258]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#C4925A]" />
            知识点速查条
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {map.nodes
              .filter((n) => n.depth >= 1)
              .map((n) => {
                const color = COLORS[n.node.branch];
                const active = selected === n.node.id;
                return (
                  <button
                    key={n.node.id}
                    type="button"
                    onClick={() => {
                      setSelected(n.node.id);
                      if (n.node.children?.length) {
                        setCollapsed((prev) => {
                          const next = new Set(prev);
                          next.delete(n.node.id);
                          return next;
                        });
                      }
                    }}
                    className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${active ? 'ring-2 ring-amber-500/30' : 'hover:bg-white'}`}
                    style={{ backgroundColor: color.fill, borderColor: color.stroke, color: color.text }}
                  >
                    {n.node.label}
                  </button>
                );
              })}
          </div>
        </div>
      </div>
    </section>
  );
};

export const CoMindMapNote: FC = () => (
  <article className="mx-auto w-[94vw] max-w-[1440px] space-y-6">
    <header>
      <p className="text-sm text-amber-800">CO.00 · 全景导图</p>
      <h1 className="mt-2 font-serif-book text-3xl font-bold sm:text-4xl text-[#2C2825]">
        计算机组成原理全景思维导图（硬件底层地基）
      </h1>
      <p className="mt-3 text-[15px] leading-relaxed text-[#4A443F]">
        从整机概述到数据表示、存储层次、CPU 与总线 I/O，用一张可折叠导图串联硬件底层知识。
        单击节点查看“硬件含义 + OS 衔接”速查，点击橙点直接跳转到对应互动笔记，为下学期《操作系统》打好地基。
      </p>
    </header>
    <CoMindMap />
  </article>
);

export default CoMindMapNote;
