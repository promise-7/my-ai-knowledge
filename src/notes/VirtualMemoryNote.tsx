import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Binary,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Gamepad2,
  Gauge,
  HardDrive,
  Layers,
  Lightbulb,
  ListOrdered,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Zap,
} from 'lucide-react';

type Algo = 'OPT' | 'FIFO' | 'LRU' | 'CLOCK';

interface Step {
  index: number;
  page: number;
  frames: Array<number | null>;
  hit: boolean;
  fault: boolean;
  evicted: number | null;
  reason: string;
  pointer: number;
  refBits: number[];
  replacedSlot: number | null;
}

interface PageTone {
  bg: string;
  border: string;
  text: string;
}

const DEFAULT_SEQ = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2];
const BELADY_SEQ = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5];

const SEQUENCES = [
  { id: 'classic', label: '经典序列', seq: DEFAULT_SEQ },
  { id: 'belady', label: 'Belady 示例', seq: BELADY_SEQ },
];

const ALGOS: { id: Algo; label: string; desc: string }[] = [
  { id: 'OPT', label: 'OPT 最佳置换', desc: '淘汰未来最长时间内不再访问的页面。它是理论下界，无法在真实系统中提前预知未来，常用于评估其他算法。' },
  { id: 'FIFO', label: 'FIFO 先进先出', desc: '淘汰最早进入内存的页面。实现最简单，但可能出现 Belady 异常：增加物理帧反而缺页更多。' },
  { id: 'LRU', label: 'LRU 最近最久未使用', desc: '淘汰最近最久没有被访问的页面，贴近局部性原理，效果通常接近 OPT，但精确实现需要额外维护访问历史。' },
  { id: 'CLOCK', label: 'Clock 时钟置换', desc: '用访问位 R 近似 LRU：指针环形扫描，遇到 R=1 就清 0 给第二次机会，遇到 R=0 就淘汰并装入新页。' },
];

const PALETTE: PageTone[] = [
  { bg: '#EFF5F1', border: '#8FB59D', text: '#2F5A43' },
  { bg: '#FAF1E6', border: '#D3A46F', text: '#7A4A1C' },
  { bg: '#EEF2FA', border: '#9AAED4', text: '#3B527E' },
  { bg: '#F8EFEF', border: '#D3A3A3', text: '#7A3B3B' },
  { bg: '#F4F0E6', border: '#C9B98A', text: '#6B5A22' },
  { bg: '#EDF4F4', border: '#8FB9B9', text: '#2F5E5E' },
  { bg: '#F3EEF8', border: '#B7A3D3', text: '#553B7A' },
  { bg: '#FBF0E9', border: '#DDA98C', text: '#7A4A32' },
];

function pageTone(page: number | null): PageTone {
  if (page === null) return { bg: '#FAF8F5', border: '#E8E2D9', text: '#8C837A' };
  return PALETTE[Math.abs(page) % PALETTE.length];
}

function simulate(seq: number[], frameCount: number, algo: Algo): Step[] {
  const frames: Array<number | null> = Array(frameCount).fill(null);
  const refBits: number[] = Array(frameCount).fill(0);
  const fifoQueue: number[] = [];
  const lastUsed: number[] = Array(frameCount).fill(-1);
  let pointer = 0;
  const steps: Step[] = [];

  for (let i = 0; i < seq.length; i++) {
    const page = seq[i];
    const pos = frames.findIndex((x) => x === page);

    if (pos !== -1) {
      refBits[pos] = 1;
      lastUsed[pos] = i;
      steps.push({
        index: i,
        page,
        frames: [...frames],
        hit: true,
        fault: false,
        evicted: null,
        reason: `访问页面 ${page}：已经在帧 ${pos + 1} 中，命中（Hit）${algo === 'CLOCK' ? '，访问位 R 置为 1。' : '。'}`,
        pointer,
        refBits: [...refBits],
        replacedSlot: null,
      });
      continue;
    }

    const empty = frames.findIndex((x) => x === null);
    if (empty !== -1) {
      frames[empty] = page;
      refBits[empty] = 1;
      lastUsed[empty] = i;
      if (algo === 'FIFO') fifoQueue.push(empty);
      steps.push({
        index: i,
        page,
        frames: [...frames],
        hit: false,
        fault: true,
        evicted: null,
        reason: `访问页面 ${page}：不在内存，发生缺页。帧 ${empty + 1} 当前空闲，直接装入${algo === 'CLOCK' ? '并把 R 置为 1' : ''}。`,
        pointer,
        refBits: [...refBits],
        replacedSlot: empty,
      });
      continue;
    }

    let victimSlot = 0;
    let evicted: number | null = null;
    let reason = '';

    if (algo === 'OPT') {
      let farthest = -1;
      for (let s = 0; s < frameCount; s++) {
        const p = frames[s]!;
        let nextUse = Infinity;
        for (let j = i + 1; j < seq.length; j++) {
          if (seq[j] === p) {
            nextUse = j;
            break;
          }
        }
        if (nextUse > farthest) {
          farthest = nextUse;
          victimSlot = s;
        }
      }
      evicted = frames[victimSlot]!;
      reason = `访问页面 ${page}：缺页且物理帧已满。OPT 淘汰未来最晚再次访问（或不再访问）的页面 ${evicted}（帧 ${victimSlot + 1}）。`;
    } else if (algo === 'FIFO') {
      victimSlot = fifoQueue.shift()!;
      fifoQueue.push(victimSlot);
      evicted = frames[victimSlot]!;
      reason = `访问页面 ${page}：缺页且物理帧已满。FIFO 淘汰最早进入内存的页面 ${evicted}（帧 ${victimSlot + 1}）。`;
    } else if (algo === 'LRU') {
      let lru = 0;
      for (let s = 1; s < frameCount; s++) {
        if (lastUsed[s] < lastUsed[lru]) lru = s;
      }
      victimSlot = lru;
      evicted = frames[victimSlot]!;
      reason = `访问页面 ${page}：缺页且物理帧已满。LRU 淘汰最近最久未使用的页面 ${evicted}（帧 ${victimSlot + 1}）。`;
    } else {
      const cleared: number[] = [];
      let guard = 0;
      while (guard <= frameCount * 2) {
        if (refBits[pointer] === 0) {
          victimSlot = pointer;
          evicted = frames[victimSlot]!;
          break;
        }
        cleared.push(pointer + 1);
        refBits[pointer] = 0;
        pointer = (pointer + 1) % frameCount;
        guard++;
      }
      if (evicted === null) {
        victimSlot = pointer;
        evicted = frames[victimSlot]!;
      }
      const clearedText = cleared.length > 0
        ? `扫描途中把帧 ${cleared.join('、')} 的 R 清 0 给第二次机会；`
        : '指针当前帧 R=0，无需清零；';
      reason = `访问页面 ${page}：缺页且物理帧已满。Clock ${clearedText}在帧 ${victimSlot + 1} 淘汰页面 ${evicted}，新页装入并置 R=1，指针移到下一帧。`;
      pointer = (victimSlot + 1) % frameCount;
    }

    frames[victimSlot] = page;
    refBits[victimSlot] = 1;
    lastUsed[victimSlot] = i;

    steps.push({
      index: i,
      page,
      frames: [...frames],
      hit: false,
      fault: true,
      evicted,
      reason,
      pointer,
      refBits: [...refBits],
      replacedSlot: victimSlot,
    });
  }

  return steps;
}

function summarize(steps: Step[]) {
  const faults = steps.filter((s) => s.fault).length;
  return {
    faults,
    rate: steps.length > 0 ? ((faults / steps.length) * 100).toFixed(1) : '0.0',
  };
}

const SectionLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">{children}</div>
);

const FormulaLine: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="mt-3 rounded-xl border border-[#EFEAE1] bg-white px-4 py-3 font-mono text-[15px] leading-relaxed text-[#2C2825]">
    {children}
  </div>
);

const CALLOUT_STYLES = {
  amber: { box: 'border-amber-200 bg-amber-50/70', title: 'text-amber-900', body: 'text-[#5A4A36]' },
  rose: { box: 'border-rose-200 bg-rose-50/70', title: 'text-rose-900', body: 'text-[#6B4A4A]' },
  emerald: { box: 'border-emerald-200 bg-emerald-50/70', title: 'text-emerald-900', body: 'text-[#3F5B4A]' },
  sky: { box: 'border-sky-200 bg-sky-50/70', title: 'text-sky-900', body: 'text-[#3F506B]' },
} as const;

const Callout: React.FC<{
  tone?: keyof typeof CALLOUT_STYLES;
  title: React.ReactNode;
  children: React.ReactNode;
}> = ({ tone = 'amber', title, children }) => {
  const style = CALLOUT_STYLES[tone];
  return (
    <div className={`rounded-2xl border p-5 ${style.box}`}>
      <div className={`text-sm font-bold tracking-wider uppercase ${style.title}`}>{title}</div>
      <div className={`mt-2 space-y-2 text-[15px] leading-relaxed ${style.body}`}>{children}</div>
    </div>
  );
};

const StepCard: React.FC<{ step: string; title: string; children: React.ReactNode }> = ({ step, title, children }) => (
  <div className="rounded-xl border border-[#EFEAE1] bg-white p-4">
    <div className="flex items-center gap-2">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-100 text-sm font-bold text-amber-800">
        {step}
      </span>
      <div className="text-[15px] font-bold text-[#2C2825]">{title}</div>
    </div>
    <div className="mt-2 space-y-2 text-[15px] leading-relaxed text-[#57534E]">{children}</div>
  </div>
);

const MemoryDeskSvg: React.FC = () => {
  const deskPages = [2, 0, 5, 1];
  const onDesk = new Set(deskPages);

  return (
    <svg viewBox="0 0 960 430" className="w-full" role="img" aria-label="物理内存书桌与虚拟地址空间书架类比">
      <rect x="0" y="0" width="960" height="430" rx="18" fill="#FDFBF7" stroke="#E8E2D9" />
      <text x="480" y="28" textAnchor="middle" fontSize="16" fontWeight="700" fill="#2C2825">
        8 GB 物理内存（书桌） vs 30 GB 虚拟地址空间（书架）
      </text>
      <text x="480" y="50" textAnchor="middle" fontSize="12" fill="#78716C">
        程序以为自己拥有整个书架；CPU 同一时刻只能直接访问桌上的几个页框
      </text>

      {/* 左：物理内存 */}
      <rect x="30" y="72" width="410" height="280" rx="16" fill="#FAF1E6" stroke="#E3C6A4" />
      <text x="235" y="100" textAnchor="middle" fontSize="14" fontWeight="700" fill="#7A5A38">
        物理内存 · 小书桌
      </text>
      <text x="235" y="120" textAnchor="middle" fontSize="12" fill="#8A6A48">
        8 GB，只有有限的页框
      </text>
      <rect x="52" y="136" width="366" height="128" rx="12" fill="#FDFBF7" stroke="#D8D0C5" />
      {deskPages.map((page, i) => {
        const tone = pageTone(page);
        const x = 68 + i * 88;
        return (
          <g key={`frame-${i}`}>
            <rect x={x} y="152" width="72" height="82" rx="8" fill={tone.bg} stroke={tone.border} strokeWidth="1.5" />
            <text x={x + 36} y="184" textAnchor="middle" fontSize="12" fill={tone.text}>
              页面 {page}
            </text>
            <text x={x + 36} y="212" textAnchor="middle" fontSize="22" fontWeight="700" fill={tone.text}>
              {page}
            </text>
            <text x={x + 36} y="228" textAnchor="middle" fontSize="12" fill="#8C837A">
              帧 {i + 1}
            </text>
          </g>
        );
      })}
      <text x="235" y="292" textAnchor="middle" fontSize="12" fill="#645D57">
        同一时刻只能摊开 4 页
      </text>
      <text x="235" y="314" textAnchor="middle" fontSize="12" fill="#A65E35">
        桌子满了，就按算法换出一页
      </text>
      <text x="235" y="336" textAnchor="middle" fontSize="12" fill="#645D57">
        页框 = 真实物理内存位置
      </text>

      {/* 中间：按需调页 */}
      <text x="480" y="162" textAnchor="middle" fontSize="12" fontWeight="600" fill="#A65E35">
        按需调页
      </text>
      <rect x="448" y="176" width="64" height="104" rx="10" fill="#FFFFFF" stroke="#E3C6A4" strokeWidth="1.5" />
      <text x="480" y="202" textAnchor="middle" fontSize="12" fontWeight="600" fill="#7A5A38">
        缺页
      </text>
      <text x="480" y="228" textAnchor="middle" fontSize="18" fontWeight="700" fill="#C47A45">
        ⇅
      </text>
      <text x="480" y="256" textAnchor="middle" fontSize="12" fontWeight="600" fill="#7A5A38">
        换出
      </text>

      {/* 右：虚拟地址空间 */}
      <rect x="520" y="72" width="410" height="280" rx="16" fill="#F4F0E6" stroke="#C9B98A" />
      <text x="725" y="100" textAnchor="middle" fontSize="14" fontWeight="700" fill="#6B5A22">
        虚拟地址空间 · 大书架
      </text>
      <text x="725" y="120" textAnchor="middle" fontSize="12" fill="#8A7A4A">
        30 GB，程序以为自己全都能直接访问
      </text>
      {[0, 1, 2].map((row) => (
        <g key={`shelf-${row}`}>
          <rect x="540" y={136 + row * 48} width="370" height="40" rx="4" fill="#E8E2D9" opacity="0.35" />
          {Array.from({ length: 6 }, (_, col) => {
            const page = row * 6 + col;
            const isOnDesk = onDesk.has(page);
            const tone = pageTone(page);
            const x = 550 + col * 60;
            const y = 138 + row * 48;
            return (
              <g key={`book-${page}`}>
                <rect
                  x={x}
                  y={y}
                  width="46"
                  height="36"
                  rx="5"
                  fill={isOnDesk ? tone.bg : '#FDFBF7'}
                  stroke={isOnDesk ? tone.border : '#D8D0C5'}
                  strokeWidth={isOnDesk ? 2 : 1}
                />
                <text x={x + 23} y={y + 23} textAnchor="middle" fontSize="12" fontWeight={isOnDesk ? 700 : 400} fill={isOnDesk ? tone.text : '#8C837A'}>
                  {page}
                </text>
              </g>
            );
          })}
        </g>
      ))}
      <text x="725" y="292" textAnchor="middle" fontSize="12" fill="#645D57">
        程序以为自己拥有整个书架
      </text>
      <text x="725" y="314" textAnchor="middle" fontSize="12" fill="#A65E35">
        只有被用到的页才搬到桌上
      </text>
      <text x="725" y="336" textAnchor="middle" fontSize="12" fill="#645D57">
        其余页留在磁盘 / 交换区
      </text>

      <text x="480" y="382" textAnchor="middle" fontSize="13" fill="#57534E">
        程序看到的是完整书架；CPU 只认书桌上的页框。缺页 = 想看的书不在桌上。
      </text>
      <text x="480" y="404" textAnchor="middle" fontSize="13" fill="#57534E">
        所以 8 GB 内存能跑 30 GB 游戏：不是全部装下，而是用到哪页才调哪页。
      </text>
    </svg>
  );
};

const AddressTranslationDiagram: React.FC = () => (
  <svg viewBox="0 0 1000 630" className="w-full" role="img" aria-label="虚拟内存地址变换硬件路线图">
    <defs>
      <marker id="vmArrow" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">
        <path d="M0,0 L10,5 L0,10 z" fill="#8C837A" />
      </marker>
      <marker id="vmArrowGreen" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">
        <path d="M0,0 L10,5 L0,10 z" fill="#6B8E78" />
      </marker>
      <marker id="vmArrowBlue" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">
        <path d="M0,0 L10,5 L0,10 z" fill="#8B9FC7" />
      </marker>
      <marker id="vmArrowAmber" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">
        <path d="M0,0 L10,5 L0,10 z" fill="#C47A45" />
      </marker>
    </defs>

    <rect x="0" y="0" width="1000" height="630" rx="18" fill="#FDFBF7" stroke="#E8E2D9" />
    <text x="500" y="34" textAnchor="middle" fontSize="16" fontWeight="700" fill="#2C2825">
      一次访存的全过程：逻辑地址 0x2345 → 物理地址 0x5345
    </text>
    <text x="500" y="58" textAnchor="middle" fontSize="12" fill="#78716C">
      页大小 4 KB = 2^12 → 低 12 位是页内偏移 W，高位是页号 P
    </text>

    {/* ① 逻辑地址 */}
    <text x="40" y="100" fontSize="13" fontWeight="700" fill="#2C2825">① CPU 发出逻辑地址</text>
    <rect x="24" y="110" width="448" height="132" rx="14" fill="#FFFFFF" stroke="#E8E2D9" />
    <rect x="40" y="124" width="110" height="64" rx="8" fill="#EFF5F1" stroke="#B8D0C1" />
    <text x="95" y="146" textAnchor="middle" fontSize="12" fill="#2F5A43">页号 P</text>
    <text x="95" y="174" textAnchor="middle" fontSize="16" fontWeight="700" fill="#2F5A43">0x2 = 2</text>
    <rect x="150" y="124" width="300" height="64" rx="8" fill="#EEF2FA" stroke="#C7D3E6" />
    <text x="300" y="146" textAnchor="middle" fontSize="12" fill="#3B527E">页内偏移 W（低 12 位）</text>
    <text x="300" y="174" textAnchor="middle" fontSize="16" fontWeight="700" fill="#3B527E">0x345 = 837</text>
    <text x="40" y="206" fontSize="12" fill="#645D57" fontFamily="monospace">0x2345 = 0010 | 0011 0100 0101</text>
    <text x="40" y="226" fontSize="12" fill="#645D57" fontFamily="monospace">P = 0010 = 2    W = 0011 0100 0101 = 0x345</text>

    {/* ② TLB */}
    <text x="620" y="100" fontSize="13" fontWeight="700" fill="#2C2825">② 按页号 P 查 TLB 快表</text>
    <rect x="620" y="110" width="340" height="100" rx="14" fill="#EFF5F1" stroke="#8FB59D" strokeWidth="1.5" />
    <text x="790" y="138" textAnchor="middle" fontSize="14" fontWeight="700" fill="#2F5A43">TLB 快表（相联存储器）</text>
    <text x="790" y="166" textAnchor="middle" fontSize="16" fontWeight="700" fill="#2F5A43" fontFamily="monospace">P = 2  →  f = 5</text>
    <text x="790" y="192" textAnchor="middle" fontSize="12" fill="#4F7A63">命中：直接得到块号，不再查内存页表</text>

    <path d="M 150 156 C 300 156, 470 156, 618 156" fill="none" stroke="#6B8E78" strokeWidth="2" markerEnd="url(#vmArrowGreen)" />
    <text x="390" y="146" textAnchor="middle" fontSize="12" fontWeight="600" fill="#4F7A63">用 P 查 TLB</text>

    <path d="M 620 186 C 570 220, 530 260, 470 300" fill="none" stroke="#6B8E78" strokeWidth="2.2" markerEnd="url(#vmArrowGreen)" />
    <text x="600" y="236" fontSize="12" fontWeight="600" fill="#4F7A63">命中：</text>
    <text x="600" y="254" fontSize="12" fontWeight="600" fill="#4F7A63">直接得到 f = 5</text>

    <path d="M 870 210 L 870 276" fill="none" stroke="#8B9FC7" strokeWidth="2" strokeDasharray="5 4" markerEnd="url(#vmArrowBlue)" />
    <text x="882" y="240" fontSize="12" fontWeight="600" fill="#3B527E">未命中：</text>
    <text x="882" y="256" fontSize="12" fontWeight="600" fill="#3B527E">查页表</text>

    {/* ③ 页表 */}
    <rect x="620" y="278" width="340" height="182" rx="14" fill="#EEF2FA" stroke="#C7D3E6" strokeWidth="1.5" />
    <text x="636" y="302" fontSize="12" fontWeight="700" fill="#3B527E">③ TLB 未命中：查内存页表（多 1 次访存）</text>
    <text x="790" y="326" textAnchor="middle" fontSize="14" fontWeight="700" fill="#3B527E">页表 Page Table</text>
    <text x="650" y="350" fontSize="12" fontWeight="600" fill="#6C7FA6">页号</text>
    <text x="755" y="350" fontSize="12" fontWeight="600" fill="#6C7FA6">物理块号</text>
    <text x="875" y="350" fontSize="12" fontWeight="600" fill="#6C7FA6">有效位</text>
    <rect x="636" y="402" width="308" height="24" rx="5" fill="#FAF1E6" stroke="#E3C6A4" />
    <text x="655" y="374" textAnchor="middle" fontSize="12" fill="#4E648F">0</text>
    <text x="775" y="374" textAnchor="middle" fontSize="12" fill="#4E648F">3</text>
    <text x="890" y="374" textAnchor="middle" fontSize="12" fill="#4E648F">1</text>
    <text x="655" y="396" textAnchor="middle" fontSize="12" fill="#4E648F">1</text>
    <text x="775" y="396" textAnchor="middle" fontSize="12" fill="#4E648F">0</text>
    <text x="890" y="396" textAnchor="middle" fontSize="12" fill="#4E648F">1</text>
    <text x="655" y="418" textAnchor="middle" fontSize="13" fontWeight="700" fill="#7A4A1C">2</text>
    <text x="775" y="418" textAnchor="middle" fontSize="13" fontWeight="700" fill="#7A4A1C">5</text>
    <text x="890" y="418" textAnchor="middle" fontSize="13" fontWeight="700" fill="#7A4A1C">1</text>
    <text x="655" y="440" textAnchor="middle" fontSize="12" fill="#4E648F">3</text>
    <text x="775" y="440" textAnchor="middle" fontSize="12" fill="#4E648F">—</text>
    <text x="890" y="440" textAnchor="middle" fontSize="12" fill="#A65E35">0</text>

    <path d="M 620 418 L 476 418" fill="none" stroke="#6B8E78" strokeWidth="2.2" markerEnd="url(#vmArrowGreen)" />
    <text x="548" y="408" textAnchor="middle" fontSize="12" fontWeight="600" fill="#4F7A63">有效位 = 1，取出 f = 5</text>

    {/* ④ 物理地址 */}
    <text x="40" y="310" fontSize="13" fontWeight="700" fill="#2C2825">④ 拼接物理地址</text>
    <rect x="24" y="322" width="448" height="124" rx="14" fill="#FFFFFF" stroke="#E8E2D9" />
    <rect x="40" y="336" width="120" height="64" rx="8" fill="#FAF1E6" stroke="#E3C6A4" />
    <text x="100" y="358" textAnchor="middle" fontSize="12" fill="#7A5A38">物理块号 f</text>
    <text x="100" y="386" textAnchor="middle" fontSize="16" fontWeight="700" fill="#7A5A38">5 = 0101</text>
    <rect x="160" y="336" width="296" height="64" rx="8" fill="#EEF2FA" stroke="#C7D3E6" />
    <text x="308" y="358" textAnchor="middle" fontSize="12" fill="#3B527E">页内偏移 W（原样保留）</text>
    <text x="308" y="386" textAnchor="middle" fontSize="16" fontWeight="700" fill="#3B527E">0x345 = 0011 0100 0101</text>
    <text x="40" y="424" fontSize="14" fontWeight="700" fill="#A65E35">物理地址 = 5 × 4096 + 837 = 21317 = 0x5345</text>
    <text x="40" y="444" fontSize="12" fill="#645D57" fontFamily="monospace">0101 | 0011 0100 0101  →  0x5345</text>

    {/* 物理内存与磁盘 */}
    <rect x="24" y="470" width="448" height="120" rx="14" fill="#FAF1E6" stroke="#E3C6A4" strokeWidth="1.5" />
    <text x="40" y="496" fontSize="13" fontWeight="700" fill="#7A5A38">物理内存（按块号 f 访问）</text>
    {[3, 4, 5, 6].map((block, i) => {
      const isTarget = block === 5;
      const x = 40 + i * 108;
      return (
        <g key={`block-${block}`}>
          <rect x={x} y="510" width="96" height="56" rx="8" fill={isTarget ? '#FAF1E6' : '#FDFBF7'} stroke={isTarget ? '#C47A45' : '#D8D0C5'} strokeWidth={isTarget ? 2 : 1} />
          <text x={x + 48} y="534" textAnchor="middle" fontSize="12" fontWeight={isTarget ? 700 : 400} fill={isTarget ? '#7A4A1C' : '#8C837A'}>
            块 {block}{isTarget ? '（目标）' : ''}
          </text>
          <text x={x + 48} y="554" textAnchor="middle" fontSize="11" fill="#8C837A">
            {isTarget ? '页面 2' : '其他页面'}
          </text>
        </g>
      );
    })}

    <rect x="620" y="500" width="340" height="100" rx="14" fill="#F8EFEF" stroke="#DCC3C3" strokeWidth="1.5" />
    <text x="790" y="530" textAnchor="middle" fontSize="15" fontWeight="700" fill="#7A3B3B">磁盘 / Swap</text>
    <text x="790" y="554" textAnchor="middle" fontSize="12" fill="#9A5A5A">目标页面不在内存 → 读入空闲帧</text>
    <text x="790" y="576" textAnchor="middle" fontSize="12" fill="#9A5A5A">没有空帧：按算法淘汰；脏页先写回</text>

    <path d="M 790 460 L 790 498" fill="none" stroke="#C47A45" strokeWidth="2" markerEnd="url(#vmArrowAmber)" />
    <text x="802" y="482" fontSize="12" fontWeight="600" fill="#A65E35">有效位 = 0：缺页中断</text>
    <path d="M 620 548 L 476 548" fill="none" stroke="#C47A45" strokeWidth="2" markerEnd="url(#vmArrowAmber)" />
    <text x="548" y="536" textAnchor="middle" fontSize="12" fontWeight="600" fill="#A65E35">缺页时调入页面</text>

    <text x="500" y="616" textAnchor="middle" fontSize="12" fill="#78716C">
      TLB 命中 ≈ 1 次访存；TLB 未命中 ≈ 2 次；缺页还要磁盘 I/O，是代价最高的路径。
    </text>
  </svg>
);

const ClockRing: React.FC<{ frames: Array<number | null>; refBits: number[]; pointer: number }> = ({ frames, refBits, pointer }) => {
  const n = frames.length;
  const cx = 170;
  const cy = 170;
  const radius = 108;
  return (
    <svg viewBox="0 0 340 380" className="w-full max-w-[340px]" role="img" aria-label="Clock 时钟置换环形指针">
      <defs>
        <marker id="clockArrow" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
          <path d="M0,0 L10,5 L0,10 z" fill="#C47A45" />
        </marker>
      </defs>
      <circle cx={cx} cy={cy} r={132} fill="#FDFBF7" stroke="#E8E2D9" />
      <circle cx={cx} cy={cy} r={radius} fill="none" stroke="#E8E2D9" strokeDasharray="4 6" />
      {frames.map((page, idx) => {
        const angle = (idx / n) * Math.PI * 2 - Math.PI / 2;
        const x = cx + radius * Math.cos(angle);
        const y = cy + radius * Math.sin(angle);
        const tone = pageTone(page);
        const isPointer = idx === pointer;
        return (
          <g key={idx}>
            <circle
              cx={x}
              cy={y}
              r="30"
              fill={tone.bg}
              stroke={isPointer ? '#C47A45' : tone.border}
              strokeWidth={isPointer ? 3 : 1.5}
            />
            <text x={x} y={y - 2} textAnchor="middle" fontSize="17" fontWeight="700" fill={tone.text}>
              {page ?? '空'}
            </text>
            <text x={x} y={y + 16} textAnchor="middle" fontSize="12" fill={tone.text}>
              R={refBits[idx] ?? 0}
            </text>
            <text x={x} y={y + 48} textAnchor="middle" fontSize="11" fill="#78716C">
              帧 {idx + 1}
            </text>
          </g>
        );
      })}
      <circle cx={cx} cy={cy} r="6" fill="#C47A45" />
      <line
        x1={cx}
        y1={cy}
        x2={cx + 70 * Math.cos((pointer / n) * Math.PI * 2 - Math.PI / 2)}
        y2={cy + 70 * Math.sin((pointer / n) * Math.PI * 2 - Math.PI / 2)}
        stroke="#C47A45"
        strokeWidth="2.5"
        markerEnd="url(#clockArrow)"
      />
      <text x="170" y="366" textAnchor="middle" fontSize="12" fill="#A65E35" fontWeight="600">
        琥珀色箭头 = Clock 指针当前位置
      </text>
    </svg>
  );
};

const StatTile: React.FC<{ label: string; value: string; note?: string }> = ({ label, value, note }) => (
  <div className="rounded-xl border border-[#EFEAE1] bg-[#FAF8F5] p-4">
    <div className="text-sm font-semibold text-[#78716C]">{label}</div>
    <div className="mt-2 font-mono text-2xl font-bold text-[#2C2825]">{value}</div>
    {note ? <div className="mt-1 text-sm text-[#8C837A]">{note}</div> : null}
  </div>
);

const PageReplacementLab: React.FC = () => {
  const [algo, setAlgo] = useState<Algo>('FIFO');
  const [frameCount, setFrameCount] = useState(3);
  const [seqId, setSeqId] = useState('classic');
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const timerRef = useRef<number | null>(null);

  const seq = SEQUENCES.find((s) => s.id === seqId)?.seq ?? DEFAULT_SEQ;
  const steps = useMemo(() => simulate(seq, frameCount, algo), [seq, frameCount, algo]);
  const maxStep = Math.max(0, steps.length - 1);
  const safeIndex = Math.min(stepIndex, maxStep);
  const step = steps[safeIndex] ?? steps[0];

  const fullThree = useMemo(() => summarize(simulate(seq, 3, algo)), [seq, algo]);
  const fullFour = useMemo(() => summarize(simulate(seq, 4, algo)), [seq, algo]);

  const faultMatrix = useMemo(
    () =>
      ALGOS.map((a) => {
        const three = summarize(simulate(seq, 3, a.id)).faults;
        const four = summarize(simulate(seq, 4, a.id)).faults;
        return { id: a.id, label: a.label, three, four, belady: four > three };
      }),
    [seq],
  );

  const accesses = Math.min(safeIndex + 1, seq.length);
  const faults = steps.slice(0, accesses).filter((s) => s.fault).length;
  const hits = accesses - faults;
  const faultRate = accesses > 0 ? ((faults / accesses) * 100).toFixed(1) : '0.0';
  const hitRate = accesses > 0 ? ((hits / accesses) * 100).toFixed(1) : '0.0';

  const stop = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setPlaying(false);
  }, []);

  const reset = useCallback(() => {
    stop();
    setStepIndex(0);
  }, [stop]);

  const next = useCallback(() => {
    setStepIndex((i) => Math.min(i + 1, maxStep));
  }, [maxStep]);

  const prev = useCallback(() => {
    setStepIndex((i) => Math.max(0, i - 1));
  }, []);

  const play = useCallback(() => {
    if (playing) {
      stop();
      return;
    }
    if (safeIndex >= maxStep) setStepIndex(0);
    setPlaying(true);
  }, [playing, stop, safeIndex, maxStep]);

  useEffect(() => {
    if (!playing) return;
    timerRef.current = window.setInterval(() => {
      setStepIndex((i) => {
        if (i >= maxStep) {
          if (timerRef.current !== null) {
            window.clearInterval(timerRef.current);
            timerRef.current = null;
          }
          setPlaying(false);
          return i;
        }
        return i + 1;
      });
    }, 900);
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [playing, maxStep]);

  useEffect(() => {
    setStepIndex(0);
    stop();
  }, [algo, frameCount, seqId, stop]);

  const beladyNote = algo === 'FIFO'
    ? fullFour.faults > fullThree.faults
      ? '出现 Belady 异常：增加物理帧后缺页次数反而更多。'
      : '本次 4 帧缺页不多于 3 帧；可切换到“Belady 示例”序列观察异常。'
    : 'Belady 异常主要出现在 FIFO；OPT / LRU / Clock 通常不会因为增加帧数而变差。';

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5">
        <div className="flex items-center gap-2 text-[#2C2825]">
          <SlidersHorizontal className="h-5 w-5 text-amber-700" />
          <span className="text-[15px] font-bold">实验设置</span>
        </div>

        <div className="mt-4">
          <div className="text-sm font-semibold text-[#78716C]">置换算法</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {ALGOS.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setAlgo(a.id)}
                className={`rounded-full px-4 py-2 text-[15px] font-medium transition ${
                  algo === a.id
                    ? 'bg-[#2C2825] text-[#FAF8F5]'
                    : 'border border-[#E6DFD3] bg-white text-[#645D57] hover:border-[#D5CCC0] hover:text-[#2C2825]'
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <div className="text-sm font-semibold text-[#78716C]">物理内存块数</div>
            <div className="mt-2 flex gap-2">
              {[3, 4].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setFrameCount(n)}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                    frameCount === n
                      ? 'bg-amber-600 text-white'
                      : 'border border-[#D8D0C5] bg-white text-[#645D57] hover:bg-[#FAF8F5]'
                  }`}
                >
                  {n} 帧
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="text-sm font-semibold text-[#78716C]">访问序列</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {SEQUENCES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSeqId(s.id)}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                    seqId === s.id
                      ? 'bg-[#2C2825] text-[#FAF8F5]'
                      : 'border border-[#D8D0C5] bg-white text-[#645D57] hover:bg-[#FAF8F5]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="mt-4 text-[15px] leading-relaxed text-[#57534E]">
          {ALGOS.find((a) => a.id === algo)?.desc}
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-[#E6DFD3] bg-[#FAF8F5] px-3 py-1.5 text-sm font-semibold text-[#57534E]">
              第 {safeIndex + 1} / {steps.length} 次访问
            </span>
            <span className="inline-flex items-center rounded-full border border-[#E6DFD3] bg-white px-3 py-1.5 text-sm font-semibold text-[#2C2825]">
              访问页面 {step.page}
            </span>
            {step.hit ? (
              <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-bold text-emerald-800">
                命中 Hit
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm font-bold text-amber-800">
                缺页 Page Fault
              </span>
            )}
            {step.fault && step.evicted !== null ? (
              <span className="inline-flex items-center rounded-full border border-[#E6DFD3] bg-[#FDFBF7] px-3 py-1.5 text-sm font-semibold text-[#A65E35]">
                淘汰页面 {step.evicted}
              </span>
            ) : null}
          </div>

          <div className={`mt-4 grid gap-3 ${frameCount === 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
            {step.frames.map((page, idx) => {
              const tone = pageTone(page);
              const justLoaded = step.fault && step.replacedSlot === idx;
              const hitFrame = step.hit && page === step.page;
              return (
                <div
                  key={idx}
                  className={`rounded-2xl border-2 p-4 text-center transition ${
                    justLoaded || hitFrame ? 'shadow-md' : ''
                  }`}
                  style={{
                    backgroundColor: tone.bg,
                    borderColor: justLoaded ? '#C47A45' : hitFrame ? '#6B8E78' : tone.border,
                  }}
                >
                  <div className="text-sm font-semibold text-[#78716C]">帧 {idx + 1}</div>
                  <div className="mt-2 text-3xl font-bold" style={{ color: tone.text }}>
                    {page ?? '—'}
                  </div>
                  <div className="mt-1 text-sm" style={{ color: tone.text }}>
                    {page === null ? '空闲' : `页面 ${page}`}
                  </div>
                  <div className="mt-2 flex min-h-[28px] items-center justify-center">
                    {justLoaded ? (
                      <span className="rounded-full bg-amber-100 px-2.5 py-1 text-sm font-bold text-amber-800">
                        {step.evicted !== null ? `刚淘汰 ${step.evicted}` : '刚装入'}
                      </span>
                    ) : hitFrame ? (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-sm font-bold text-emerald-800">
                        命中帧
                      </span>
                    ) : null}
                  </div>
                  {algo === 'CLOCK' ? (
                    <div className="mt-1 text-sm font-semibold" style={{ color: tone.text }}>
                      R = {step.refBits[idx] ?? 0}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          {algo === 'CLOCK' ? (
            <div className="mt-5 rounded-xl border border-[#EFEAE1] bg-[#FAF8F5] p-4">
              <div className="text-sm font-bold text-[#2C2825]">Clock 环形指针与 R 位</div>
              <div className="mt-2 flex justify-center">
                <ClockRing frames={step.frames} refBits={step.refBits} pointer={step.pointer} />
              </div>
            </div>
          ) : null}

          <div className="mt-5">
            <div className="text-sm font-semibold text-[#78716C]">访问序列（点击任意位置可跳转）</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {seq.map((page, idx) => {
                const s = steps[idx];
                const isCurrent = idx === safeIndex;
                const visited = idx <= safeIndex;
                const tone = pageTone(page);
                return (
                  <button
                    key={`${page}-${idx}`}
                    type="button"
                    onClick={() => {
                      stop();
                      setStepIndex(idx);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition ${
                      isCurrent ? 'ring-2 ring-[#2C2825] ring-offset-1' : ''
                    }`}
                    style={{
                      backgroundColor: isCurrent ? '#2C2825' : visited ? (s.hit ? '#EFF5F1' : '#FAF1E6') : '#FFFFFF',
                      borderColor: isCurrent ? '#2C2825' : visited ? (s.hit ? '#8FB59D' : '#D3A46F') : tone.border,
                      color: isCurrent ? '#FAF8F5' : tone.text,
                    }}
                  >
                    <span>{page}</span>
                    {visited ? (
                      <span className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold ${s.hit ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                        {s.hit ? 'H' : 'F'}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-[#E6DFD3] bg-[#0F172A] p-5">
            <div className="text-sm font-bold tracking-wider text-[#D6C7A1] uppercase">当前访问说明</div>
            <p className="mt-3 text-[15px] leading-relaxed text-slate-100">{step.reason}</p>
            {algo === 'CLOCK' ? (
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                指针当前指向帧 {step.pointer + 1}；R 位：{step.refBits.map((b, i) => `帧${i + 1}=${b}`).join('，')}。
              </p>
            ) : null}
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">本次访问速览</div>
            <div className="mt-3 space-y-2 text-[15px] leading-relaxed text-[#57534E]">
              <div>结果：{step.hit ? '命中（页面已在内存）' : '缺页（需要调入页面）'}</div>
              <div>淘汰页面：{step.evicted ?? '无（有空闲帧或命中）'}</div>
              <div>当前帧数：{frameCount} 帧 · 算法：{algo}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={prev}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DFD3] bg-white px-4 py-2 text-sm font-medium text-[#3F3A36] hover:bg-[#FAF8F5]"
        >
          <ChevronLeft className="h-4 w-4" />
          上一步
        </button>
        <button
          type="button"
          onClick={play}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#2C2825] px-4 py-2 text-sm font-medium text-[#FAF8F5] hover:bg-[#3d3835]"
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          {playing ? '暂停' : '自动播放'}
        </button>
        <button
          type="button"
          onClick={next}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DFD3] bg-white px-4 py-2 text-sm font-medium text-[#3F3A36] hover:bg-[#FAF8F5]"
        >
          下一步
          <ChevronRight className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DFD3] bg-white px-4 py-2 text-sm font-medium text-[#3F3A36] hover:bg-[#FAF8F5]"
        >
          <RotateCcw className="h-4 w-4" />
          重置
        </button>
        <span className="ml-auto text-sm text-[#78716C]">
          步数：{safeIndex}/{maxStep} · 当前访问：页面 {step.page}
        </span>
      </div>

      <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5">
        <div className="flex items-center gap-2">
          <ArrowRight className="h-5 w-5 text-amber-700" />
          <h3 className="text-[15px] font-bold text-[#2C2825]">实时统计</h3>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <StatTile label="累计访问次数" value={`${accesses}`} note={`/ ${seq.length}`} />
          <StatTile label="缺页次数" value={`${faults}`} note="Page Fault" />
          <StatTile label="缺页率" value={`${faultRate}%`} note="实时累计" />
          <StatTile label="命中率" value={`${hitRate}%`} note={`命中 ${hits} 次`} />
        </div>

        <div className="mt-4 rounded-xl border border-[#EFEAE1] bg-[#FAF8F5] p-4">
          <div className="text-sm font-bold text-[#2C2825]">完整序列对比（当前算法：{algo}）</div>
          <p className="mt-2 text-[15px] leading-relaxed text-[#57534E]">
            3 帧：{fullThree.faults} 次缺页（{fullThree.rate}%）；4 帧：{fullFour.faults} 次缺页（{fullFour.rate}%）。
            {beladyNote}
          </p>
        </div>

        <div className="mt-4 rounded-xl border border-[#EFEAE1] bg-white p-4">
          <div className="text-sm font-bold text-[#2C2825]">四算法 · 3 / 4 帧缺页数矩阵</div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left text-[15px]">
              <thead>
                <tr className="border-b border-[#E8E2D9] text-sm text-[#78716C]">
                  <th className="py-2 pr-3 font-semibold">算法</th>
                  <th className="py-2 pr-3 font-semibold">3 帧缺页</th>
                  <th className="py-2 pr-3 font-semibold">4 帧缺页</th>
                  <th className="py-2 font-semibold">说明</th>
                </tr>
              </thead>
              <tbody>
                {faultMatrix.map((row) => (
                  <tr key={row.id} className={`border-b border-[#F1ECE4] ${row.id === algo ? 'bg-amber-50/60' : ''}`}>
                    <td className="py-2 pr-3 font-semibold text-[#2C2825]">{row.label}</td>
                    <td className="py-2 pr-3 font-mono text-[#57534E]">{row.three}</td>
                    <td className="py-2 pr-3 font-mono text-[#57534E]">{row.four}</td>
                    <td className={`py-2 ${row.belady ? 'font-semibold text-rose-700' : 'text-[#78716C]'}`}>
                      {row.belady
                        ? 'Belady 异常：帧多反而缺页更多'
                        : row.four < row.three
                          ? '帧多缺页更少，符合直觉'
                          : '帧数变化不影响缺页数'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-[#78716C]">
            高亮行 = 当前选中算法。矩阵由本页同一套 simulate 逻辑实时计算，切换序列即可验证。
          </p>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[#78716C]">
          注：缺页率 = 缺页次数 / 访问次数；命中率 = 1 - 缺页率。增加物理帧通常会降低缺页率，但 FIFO 可能违反这一直觉。
        </p>
      </div>
    </div>
  );
};

export const VirtualMemoryNote: React.FC = () => {
  const faultSteps = [
    { title: '触发缺页异常', desc: 'MMU 查页表时发现有效位为 0，硬件立即产生缺页异常（page fault），CPU 保存现场并把控制权交给内核。' },
    { title: '检查地址合法性', desc: '内核先判断这个逻辑地址是否落在进程的合法地址空间内。真正越界的访问会变成段错误，而不是缺页。' },
    { title: '定位目标页面', desc: '在磁盘或交换区中定位该页；如果访问的是可执行文件里尚未载入的页，也可以直接从文件映射读入。' },
    { title: '选择牺牲页面', desc: '没有空闲帧时，按 OPT / FIFO / LRU / Clock 挑一页淘汰。若它是被修改过的脏页，必须先写回磁盘。' },
    { title: '调入并更新页表', desc: '把目标页读入空闲帧，修改页表项：填入新块号、有效位置 1、修改位清零；同时更新或失效对应的 TLB 表项。' },
    { title: '重新执行当前指令', desc: '恢复现场，程序计数器仍指向触发缺页的那条指令。重新执行时地址变换成功，指令才真正完成。' },
  ];

  return (
    <article className="mx-auto max-w-6xl space-y-10 px-4 py-6">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full border border-[#E6DFD3] bg-[#FAF8F5] px-3 py-1 text-sm font-semibold tracking-wide text-[#57534E]">
            OS.03 · 内存管理
          </span>
          <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-sm font-semibold tracking-wide text-amber-800">
            操作系统
          </span>
          <span className="text-sm text-[#78716C]">阅读约 30 分钟</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          虚拟内存管理：8 GB 内存如何跑 30 GB 游戏，以及 TLB 与页面置换
        </h1>
        <p className="max-w-4xl text-[15px] leading-relaxed text-[#57534E]">
          如果 8 GB 内存真的只能装下 8 GB，那 30 GB 的游戏根本打不开。虚拟内存的魔法在于：给每个进程发一张
          “30 GB 的书架清单”，却只在桌上摊开当前要用的那几页。这篇从这个问题出发，把局部性原理、逻辑地址翻译、
          TLB 快表、缺页中断和四种页面置换算法一次讲透。
        </p>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5">
          <div className="text-sm font-bold tracking-wider text-amber-900 uppercase">一句话答案</div>
          <p className="mt-2 text-[15px] leading-relaxed text-[#5A4A36]">
            程序发出的地址是<strong>虚拟地址</strong>，由 MMU 查页表翻译成<strong>物理地址</strong>；只有当前用到的页才在内存里，
            其余留在磁盘。8 GB 是“桌子”的大小，30 GB 是“书架”的大小，两者根本不是同一件事。
          </p>
        </div>
      </header>

      <section className="space-y-5">
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="flex items-center gap-2">
            <Gamepad2 className="h-5 w-5 text-amber-700" />
            <SectionLabel>先回答一个灵魂问题</SectionLabel>
          </div>
          <h2 className="mt-3 font-serif-book text-2xl font-bold text-[#2C2825]">
            8 GB 内存，凭什么跑得动 30 GB 的游戏？
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
            先把三个数字分清楚。它们经常被混为一谈，但含义完全不同：
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#E3C6A4] bg-[#FAF1E6] p-4">
              <div className="font-mono text-2xl font-bold text-[#7A4A1C]">30 GB</div>
              <div className="mt-1 text-[15px] font-bold text-[#7A5A38]">虚拟地址空间</div>
              <p className="mt-2 text-sm leading-relaxed text-[#8A6A48]">
                游戏以为自己能直接访问的完整书架，由页表“许愿”出来。
              </p>
            </div>
            <div className="rounded-xl border border-[#C7D3E6] bg-[#EEF2FA] p-4">
              <div className="font-mono text-2xl font-bold text-[#3B527E]">8 GB</div>
              <div className="mt-1 text-[15px] font-bold text-[#3B527E]">物理内存</div>
              <p className="mt-2 text-sm leading-relaxed text-[#4E648F]">
                CPU 真正能直接读写的小书桌，所有进程共享这一块。
              </p>
            </div>
            <div className="rounded-xl border border-[#8FB59D] bg-[#EFF5F1] p-4">
              <div className="font-mono text-2xl font-bold text-[#2F5A43]">几百 MB</div>
              <div className="mt-1 text-[15px] font-bold text-[#2F5A43]">工作集</div>
              <p className="mt-2 text-sm leading-relaxed text-[#4F7A63]">
                任一时刻真正活跃、必须留在桌上的页，通常远小于游戏总大小。
              </p>
            </div>
          </div>
          <div className="mt-5 overflow-x-auto">
            <div className="min-w-[900px]">
              <MemoryDeskSvg />
            </div>
          </div>
          <p className="mt-4 text-[15px] leading-relaxed text-[#57534E]">
            游戏加载时，操作系统只把启动必需的代码和数据页调进内存；进入新场景、读取新地图时，再按需把对应页面从磁盘搬进来。
            同一时刻，桌上永远只有有限的几页，但程序手里的地址空间仍然是完整的 30 GB。这就是“请求分页”的直观含义：
            <strong>用到哪一页，才调哪一页</strong>。
          </p>
          <div className="mt-4">
            <Callout tone="amber" title="关键认知">
              <p>
                虚拟内存不是“把硬盘变成更快的内存”，而是“用硬盘兜底容量”。它能让你打开 30 GB 的游戏，
                但不会让磁盘变得和内存一样快。一旦频繁访问的页不在桌上，就会不停往返于书桌和书架，性能急剧下降。
              </p>
            </Callout>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="flex items-center gap-2">
            <Gauge className="h-5 w-5 text-amber-700" />
            <SectionLabel>局部性原理</SectionLabel>
          </div>
          <h2 className="mt-3 font-serif-book text-2xl font-bold text-[#2C2825]">
            虚拟内存敢“少装一点”的底气
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
            程序并不会均匀地访问整个地址空间。真实程序的访问高度集中，这就是局部性原理（Principle of Locality）。
            它不是一个抽象口号，而是两条可以被代码直接验证的规律：
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[#EFEAE1] bg-white p-4">
              <div className="text-[15px] font-bold text-[#2C2825]">时间局部性（Temporal Locality）</div>
              <p className="mt-2 text-[15px] leading-relaxed text-[#57534E]">
                刚被访问过的指令或数据，短时间内很可能再次被访问。典型例子是循环变量 <code className="rounded bg-[#FAF8F5] px-1 py-0.5 font-mono">i</code>、
                累加器 <code className="rounded bg-[#FAF8F5] px-1 py-0.5 font-mono">sum</code>，以及被反复调用的热点函数。
              </p>
            </div>
            <div className="rounded-xl border border-[#EFEAE1] bg-white p-4">
              <div className="text-[15px] font-bold text-[#2C2825]">空间局部性（Spatial Locality）</div>
              <p className="mt-2 text-[15px] leading-relaxed text-[#57534E]">
                访问了一个地址，它附近的地址很可能紧接着被访问。典型例子是顺序遍历数组、访问结构体的相邻字段，
                以及顺序执行的指令流。
              </p>
            </div>
          </div>
          <pre className="mt-4 overflow-x-auto rounded-xl border border-[#EFEAE1] bg-[#FAF8F5] p-4 font-mono text-[15px] leading-relaxed text-[#2C2825]">
{`int sum = 0;
for (int i = 0; i < 1000; i++) {
    sum += a[i];   // sum、i：时间局部性；a[i]、a[i+1]：空间局部性
}`}
          </pre>
          <p className="mt-4 text-[15px] leading-relaxed text-[#57534E]">
            把这两条规律合起来，就得到<strong>工作集（Working Set）</strong>：进程在一段时间内真正频繁访问的页面集合。
            只要工作集能装进物理内存，绝大多数访问都会命中；剩余的大量页面即使放在磁盘上，也很少被碰到。
          </p>
          <div className="mt-4">
            <Callout tone="sky" title="抖动（Thrashing）">
              <p>
                如果所有进程的工作集加起来超过了物理内存，系统就会陷入“缺页 → 调页 → 再缺页”的循环。
                CPU 大部分时间在等磁盘，吞吐量断崖式下跌，这种现象叫抖动或颠簸。
                它不是某个算法写得不好，而是内存真的不够用了。
              </p>
            </Callout>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-amber-700" />
            <SectionLabel>请求分页与页表</SectionLabel>
          </div>
          <h2 className="mt-3 font-serif-book text-2xl font-bold text-[#2C2825]">
            把“大书架”切成固定大小的页
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
            <strong>请求分页（Demand Paging）</strong>是虚拟内存最常见的实现。进程启动时并不把整个程序装进内存，
            只建立页表；真正访问到哪一页，才把哪一页调进来。为了做到这一点，操作系统把逻辑地址空间和物理内存
            都切成同样大小的单位：
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-[15px]">
              <thead>
                <tr className="border-b border-[#E8E2D9] text-sm text-[#78716C]">
                  <th className="py-2 pr-4 font-semibold">概念</th>
                  <th className="py-2 pr-4 font-semibold">英文</th>
                  <th className="py-2 font-semibold">类比与作用</th>
                </tr>
              </thead>
              <tbody className="text-[#57534E]">
                <tr className="border-b border-[#F1ECE4]">
                  <td className="py-3 pr-4 font-semibold text-[#2C2825]">页</td>
                  <td className="py-3 pr-4 font-mono text-sm">Page</td>
                  <td className="py-3">逻辑地址空间切出的固定大小块，像书架上的一本书，大小通常是 4 KB。</td>
                </tr>
                <tr className="border-b border-[#F1ECE4]">
                  <td className="py-3 pr-4 font-semibold text-[#2C2825]">页框 / 物理块</td>
                  <td className="py-3 pr-4 font-mono text-sm">Frame / Block</td>
                  <td className="py-3">物理内存切出的同样大小的块，像书桌上的一个位置，用来放某一页。</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#2C2825]">页表项</td>
                  <td className="py-3 pr-4 font-mono text-sm">PTE</td>
                  <td className="py-3">记录“第几页放在第几个页框”，以及这一页当前的状态。</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-[15px] leading-relaxed text-[#57534E]">
            页表项不只是“地址映射表”，它还携带状态位。考试和实际排查里，最常考的是下面几个字段：
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-[15px]">
              <thead>
                <tr className="border-b border-[#E8E2D9] text-sm text-[#78716C]">
                  <th className="py-2 pr-4 font-semibold">字段</th>
                  <th className="py-2 pr-4 font-semibold">含义</th>
                  <th className="py-2 font-semibold">为什么需要</th>
                </tr>
              </thead>
              <tbody className="text-[#57534E]">
                <tr className="border-b border-[#F1ECE4]">
                  <td className="py-3 pr-4 font-semibold text-[#2C2825]">有效位</td>
                  <td className="py-3 pr-4">该页是否已经在物理内存中</td>
                  <td className="py-3">为 0 时触发缺页，是“请求分页”的开关。</td>
                </tr>
                <tr className="border-b border-[#F1ECE4]">
                  <td className="py-3 pr-4 font-semibold text-[#2C2825]">物理块号</td>
                  <td className="py-3 pr-4">该页所在的页框编号 f</td>
                  <td className="py-3">和页内偏移拼成物理地址。</td>
                </tr>
                <tr className="border-b border-[#F1ECE4]">
                  <td className="py-3 pr-4 font-semibold text-[#2C2825]">修改位</td>
                  <td className="py-3 pr-4">脏位，页面是否被写过</td>
                  <td className="py-3">淘汰脏页前必须先写回磁盘，否则数据丢失。</td>
                </tr>
                <tr className="border-b border-[#F1ECE4]">
                  <td className="py-3 pr-4 font-semibold text-[#2C2825]">访问位</td>
                  <td className="py-3 pr-4">最近是否被访问过（R 位）</td>
                  <td className="py-3">Clock 算法靠它给页面“第二次机会”。</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#2C2825]">保护位</td>
                  <td className="py-3 pr-4">读 / 写 / 执行权限</td>
                  <td className="py-3">防止越权访问，实现内存保护与共享。</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="mt-4">
            <Callout tone="emerald" title="三个概念别混">
              <p>
                <strong>TLB 缺失</strong>只是“快表里没有，得去内存查页表”；<strong>缺页</strong>是“页表有效位为 0，页面根本不在内存”；
                <strong>缺页中断</strong>是缺页后由硬件触发、内核处理的异常。TLB 缺失不一定会缺页，但缺页一定会让这次地址翻译失败。
              </p>
            </Callout>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="flex items-center gap-2">
            <Binary className="h-5 w-5 text-amber-700" />
            <SectionLabel>手把手拆地址</SectionLabel>
          </div>
          <h2 className="mt-3 font-serif-book text-2xl font-bold text-[#2C2825]">
            逻辑地址 0x2345 是怎么变成 0x5345 的？
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
            这是整章最值得动手算一遍的地方。设定：页大小 <strong>4 KB</strong>，逻辑地址 <strong>0x2345</strong>，
            页表中页号 2 映射到物理块号 5。下面四步，一步都不要跳。
          </p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <StepCard step="1" title="把十六进制写成二进制">
              <p>
                0x2345 的每一位十六进制对应 4 个二进制位：
                <span className="font-mono"> 2→0010，3→0011，4→0100，5→0101</span>。
              </p>
              <p className="font-mono text-[#2C2825]">0x2345 = 0010 0011 0100 0101</p>
              <p>它的十进制值是 9029，不是“两千三百四十五”。</p>
            </StepCard>
            <StepCard step="2" title="按页大小切出 P 和 W">
              <p>
                4 KB = 2<sup>12</sup>，所以低 <strong>12 位</strong>是页内偏移 W，剩下的高位是页号 P。
              </p>
              <p className="font-mono text-[#2C2825]">P = 0010 = 2</p>
              <p className="font-mono text-[#2C2825]">W = 0011 0100 0101 = 0x345 = 837</p>
              <p>验算：2 × 4096 + 837 = 9029，正好等于 0x2345。</p>
            </StepCard>
            <StepCard step="3" title="用页号 P 查页表">
              <p>
                以 P = 2 为下标找到页表第 2 项，读出物理块号 f = 5，并确认有效位 = 1（页面在内存）。
              </p>
              <p>
                如果有效位是 0，这一步就会触发缺页中断，后面的拼接要等页面调入之后才能继续。
              </p>
            </StepCard>
            <StepCard step="4" title="把 f 拼回高位">
              <p>
                物理块号 f = 5 = <span className="font-mono">0101</span>，把它放在偏移 W 的高位，
                偏移原样保留：
              </p>
              <p className="font-mono text-[#2C2825]">0101 | 0011 0100 0101 → 0x5345</p>
              <p>十进制验算：5 × 4096 + 837 = 21317 = 0x5345。</p>
            </StepCard>
          </div>
          <FormulaLine>逻辑地址 = [ 页号 P | 页内偏移 W ]　→　物理地址 = [ 物理块号 f | 页内偏移 W ]</FormulaLine>
          <p className="mt-4 text-[15px] leading-relaxed text-[#57534E]">
            对照页表看更直观。命中行是 P = 2，取出 f = 5；P = 3 的有效位为 0，访问它会缺页：
          </p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[420px] border-collapse text-left text-[15px]">
              <thead>
                <tr className="border-b border-[#E8E2D9] text-sm text-[#78716C]">
                  <th className="py-2 pr-4 font-semibold">页号 P</th>
                  <th className="py-2 pr-4 font-semibold">物理块号 f</th>
                  <th className="py-2 font-semibold">有效位</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { p: 0, f: '3', v: 1 },
                  { p: 1, f: '0', v: 1 },
                  { p: 2, f: '5', v: 1 },
                  { p: 3, f: '—', v: 0 },
                ].map((row) => {
                  const active = row.p === 2;
                  return (
                    <tr key={row.p} className={`border-b border-[#F1ECE4] ${active ? 'bg-amber-50/70' : ''}`}>
                      <td className={`py-2 pr-4 font-mono ${active ? 'font-bold text-[#7A4A1C]' : 'text-[#57534E]'}`}>{row.p}</td>
                      <td className={`py-2 pr-4 font-mono ${active ? 'font-bold text-[#7A4A1C]' : 'text-[#57534E]'}`}>{row.f}</td>
                      <td className={`py-2 font-mono ${row.v === 0 ? 'font-bold text-[#A65E35]' : 'text-[#57534E]'}`}>{row.v}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-4">
            <Callout tone="rose" title="四个高频易错点">
              <ul className="list-disc space-y-1 pl-5">
                <li>页内偏移 W 在翻译前后<strong>完全不变</strong>，变的只有高位页号。</li>
                <li>0x2345 是十六进制，不是十进制 2345；拆位前先转成二进制最稳。</li>
                <li>块号 f 的位数由物理内存大小决定，不一定和页号 P 一样宽。本例只是恰好都能用 1 位十六进制表示。</li>
                <li>页表项有效位为 0 时，不能直接拼物理地址，必须先处理缺页。</li>
              </ul>
            </Callout>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-amber-700" />
            <SectionLabel>TLB 快表</SectionLabel>
          </div>
          <h2 className="mt-3 font-serif-book text-2xl font-bold text-[#2C2825]">
            为什么地址翻译需要一个“快表”？
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
            页表本身存放在内存里。如果不做任何缓存，每次读数据都要先去内存读页表项、再去内存读数据，
            访存次数直接翻倍。TLB（Translation Lookaside Buffer，快表）就是 MMU 内部的一组高速相联缓存，
            专门存放最近用过的“页号 → 块号”映射。
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-[15px]">
              <thead>
                <tr className="border-b border-[#E8E2D9] text-sm text-[#78716C]">
                  <th className="py-2 pr-4 font-semibold">情形</th>
                  <th className="py-2 pr-4 font-semibold">地址翻译怎么做</th>
                  <th className="py-2 pr-4 font-semibold">访存次数</th>
                  <th className="py-2 font-semibold">代价</th>
                </tr>
              </thead>
              <tbody className="text-[#57534E]">
                <tr className="border-b border-[#F1ECE4] bg-emerald-50/40">
                  <td className="py-3 pr-4 font-semibold text-[#2F5A43]">TLB 命中</td>
                  <td className="py-3 pr-4">查 TLB 直接得到 f，拼地址后访问数据</td>
                  <td className="py-3 pr-4 font-mono">1 次</td>
                  <td className="py-3">最快，片上查找只需几纳秒</td>
                </tr>
                <tr className="border-b border-[#F1ECE4]">
                  <td className="py-3 pr-4 font-semibold text-[#3B527E]">TLB 未命中，页在内存</td>
                  <td className="py-3 pr-4">先查内存页表得到 f，再访问数据；顺带把表项填入 TLB</td>
                  <td className="py-3 pr-4 font-mono">2 次</td>
                  <td className="py-3">多一次内存访存</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#A65E35]">缺页</td>
                  <td className="py-3 pr-4">触发异常，磁盘 I/O 调入页面，更新页表与 TLB，重执指令</td>
                  <td className="py-3 pr-4 font-mono">多次</td>
                  <td className="py-3">毫秒级，比前两者慢几个数量级</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-[15px] leading-relaxed text-[#57534E]">
            平均访存时间（EAT）可以写成下面这个经典公式。其中 h 是 TLB 命中率，
            <span className="font-mono"> t<sub>TLB</sub></span> 是查快表的时间，
            <span className="font-mono"> t<sub>mem</sub></span> 是一次内存访问时间：
          </p>
          <FormulaLine>EAT = t<sub>TLB</sub> + (2 − h) × t<sub>mem</sub></FormulaLine>
          <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
            代入一组常见量级：t<sub>TLB</sub> = 2 ns，t<sub>mem</sub> = 100 ns，h = 0.98。
            命中时花 2 + 100 = 102 ns；未命中时花 2 + 200 = 202 ns；
            加权平均 EAT = 2 + (2 − 0.98) × 100 = <strong>104 ns</strong>。若完全没有 TLB，每次都要 200 ns。
          </p>
          <div className="mt-4">
            <Callout tone="sky" title="“TLB 提速 10 倍”到底怎么理解">
              <p>
                10 倍不是固定常数。单看“地址翻译”这一步：命中时是 2 ns 的片上查找，未命中要花 100 ns 读内存页表，
                差距约 50 倍。但用户感受到的是整次访存：从 200 ns 降到 104 ns，约 1.9 倍。
              </p>
              <p>
                如果采用多级页表，未命中时还要连续读好几级页表，访存次数更多，差距会进一步拉大。
                所以更严谨的说法是：<strong>TLB 把地址翻译从“查内存”变成“查片上缓存”，命中率越高、页表层级越多，收益越明显。</strong>
              </p>
            </Callout>
          </div>
          <p className="mt-4 text-[15px] leading-relaxed text-[#57534E]">
            影响 TLB 命中率的因素也很实际：工作集越大、TLB 容量越小，命中率越低；页越大，一个表项覆盖的地址范围越大，
            命中率通常越高，但页内碎片也会变多；进程切换时如果 TLB 没有地址空间标识，往往需要整体刷新，命中率会短暂归零。
          </p>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="flex items-center gap-2">
            <Cpu className="h-5 w-5 text-amber-700" />
            <SectionLabel>地址变换硬件图解</SectionLabel>
          </div>
          <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
            把上面的数字放进硬件路线里看一遍。CPU 发出 0x2345，MMU 拆出 P = 2、W = 0x345；
            绿色路线表示 TLB 命中，直接拿到 f = 5，拼成 0x5345 后访问物理内存。
            如果 TLB 未命中，就走蓝色路线去内存查页表；页表有效位为 0 时再走琥珀色路线触发缺页。
          </p>
          <div className="mt-4 overflow-x-auto">
            <div className="min-w-[1000px]">
              <AddressTranslationDiagram />
            </div>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[#78716C]">
            阅读顺序：① 拆地址 → ② 查 TLB → ③ 未命中则查页表 → ④ 拼接物理地址。琥珀色是代价最高的缺页路径。
          </p>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="flex items-center gap-2">
            <HardDrive className="h-5 w-5 text-amber-700" />
            <SectionLabel>缺页中断处理机制</SectionLabel>
          </div>
          <h2 className="mt-3 font-serif-book text-2xl font-bold text-[#2C2825]">
            缺页不是“程序出错”，而是“缺货”
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
            很多初学者把缺页中断当成错误处理，其实它是一次完全正常的“补货”流程。真正异常的是地址越界、
            权限不符，那会变成段错误（Segmentation Fault），而不是缺页。
          </p>
          <p className="mt-4 text-[15px] leading-relaxed text-[#57534E]">
            它和普通外中断的区别，是考试里的高频对比点：
          </p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-[15px]">
              <thead>
                <tr className="border-b border-[#E8E2D9] text-sm text-[#78716C]">
                  <th className="py-2 pr-4 font-semibold">维度</th>
                  <th className="py-2 pr-4 font-semibold">普通外中断（键盘、时钟）</th>
                  <th className="py-2 font-semibold">缺页中断</th>
                </tr>
              </thead>
              <tbody className="text-[#57534E]">
                <tr className="border-b border-[#F1ECE4]">
                  <td className="py-3 pr-4 font-semibold text-[#2C2825]">产生时机</td>
                  <td className="py-3 pr-4">与当前指令无关，在指令之间被检查</td>
                  <td className="py-3 pr-4">指令执行期间，访问内存时由 MMU 触发</td>
                </tr>
                <tr className="border-b border-[#F1ECE4]">
                  <td className="py-3 pr-4 font-semibold text-[#2C2825]">返回地址</td>
                  <td className="py-3 pr-4">下一条指令</td>
                  <td className="py-3 pr-4">当前指令本身，必须重新执行</td>
                </tr>
                <tr className="border-b border-[#F1ECE4]">
                  <td className="py-3 pr-4 font-semibold text-[#2C2825]">处理代价</td>
                  <td className="py-3 pr-4">微秒级，主要是设备与内核开销</td>
                  <td className="py-3 pr-4">毫秒级，通常包含磁盘 I/O</td>
                </tr>
                <tr className="border-b border-[#F1ECE4]">
                  <td className="py-3 pr-4 font-semibold text-[#2C2825]">所属类别</td>
                  <td className="py-3 pr-4">可屏蔽中断，可用关中断延迟处理</td>
                  <td className="py-3 pr-4">异常（fault），由当前指令直接引发</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#2C2825]">处理目标</td>
                  <td className="py-3 pr-4">响应设备，之后继续执行下一条指令</td>
                  <td className="py-3 pr-4">把页面调入内存，让当前指令能够完成</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-[15px] leading-relaxed text-[#57534E]">
            完整的六步处理流程如下：
          </p>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {faultSteps.map((s, idx) => (
              <div key={s.title} className="flex gap-3 rounded-xl border border-[#EFEAE1] bg-white p-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100 text-sm font-bold text-amber-800">
                  {idx + 1}
                </span>
                <div>
                  <div className="text-[15px] font-bold text-[#2C2825]">{s.title}</div>
                  <p className="mt-1 text-[15px] leading-relaxed text-[#57534E]">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4">
            <Callout tone="amber" title="为什么必须重新执行当前指令">
              <p>
                缺页发生在取指令或取操作数阶段，此时这条指令<strong>还没有执行完</strong>。内核处理完后不能直接跳到下一条，
                因为当前指令的效果尚未产生；程序计数器必须仍指向它，恢复现场后重新执行。
              </p>
              <p>
                更麻烦的是一条指令可能触发多次缺页：例如两个操作数分处不同页面，第一次缺页处理完后，
                第二次取数又缺页。硬件和操作系统要保证指令的执行是“要么完整完成，要么完全没发生”，不能留下半执行状态。
              </p>
            </Callout>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-amber-700" />
            <SectionLabel>四种置换算法的白话直觉</SectionLabel>
          </div>
          <h2 className="mt-3 font-serif-book text-2xl font-bold text-[#2C2825]">
            桌子满了，该把哪一页请出去？
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
            物理帧有限，缺页时如果已经没有空帧，就必须选一个“牺牲页”换出去。四种经典算法，本质上是在用不同信息
            猜测“哪一页最不可能马上被再次访问”。
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[#EFEAE1] bg-white p-4">
              <div className="text-[15px] font-bold text-[#2C2825]">OPT：开天眼的最优解</div>
              <p className="mt-2 text-[15px] leading-relaxed text-[#57534E]">
                <strong>白话：</strong>淘汰“未来最长时间内不会再被访问”的那一页。相当于提前看了整部剧本，
                永远做出事后看来最正确的选择。
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#78716C]">
                现实中无法预知未来，所以 OPT 不能真正实现，只用来当理论下界，衡量其他算法离最优有多远。
              </p>
            </div>
            <div className="rounded-xl border border-[#EFEAE1] bg-white p-4">
              <div className="text-[15px] font-bold text-[#2C2825]">FIFO：先来先走</div>
              <p className="mt-2 text-[15px] leading-relaxed text-[#57534E]">
                <strong>白话：</strong>淘汰最早进入内存的那一页，像排队买饭，先来的先离开。
                实现只需要一个队列，极其简单。
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#78716C]">
                问题是它完全不看页面最近有没有被访问，可能把马上要用的页淘汰掉，甚至出现 Belady 异常。
              </p>
            </div>
            <div className="rounded-xl border border-[#EFEAE1] bg-white p-4">
              <div className="text-[15px] font-bold text-[#2C2825]">LRU：最久没翻牌子的先走</div>
              <p className="mt-2 text-[15px] leading-relaxed text-[#57534E]">
                <strong>白话：</strong>淘汰“最近最久没有被访问”的那一页。它假设刚用过的页还会再用，
                正好贴合时间局部性，效果通常接近 OPT。
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#78716C]">
                精确实现要维护每次访问的时间戳或链表，硬件开销大，实际系统多用近似方案。
              </p>
            </div>
            <div className="rounded-xl border border-[#EFEAE1] bg-white p-4">
              <div className="text-[15px] font-bold text-[#2C2825]">Clock：转一圈给第二次机会</div>
              <p className="mt-2 text-[15px] leading-relaxed text-[#57534E]">
                <strong>白话：</strong>把帧排成一个环，指针转一圈：遇到访问位 R = 1 的页，把它清 0，算给一次“第二次机会”；
                遇到 R = 0 的页，就淘汰它并装入新页。
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#78716C]">
                只用 1 个访问位加 1 个指针，就低成本近似了 LRU，是很多真实系统的选择。
              </p>
            </div>
          </div>
          <p className="mt-4 text-[15px] leading-relaxed text-[#57534E]">
            经典序列 <span className="font-mono">7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2</span> 在 3 帧下，
            OPT 缺页 7 次、FIFO 10 次、LRU 9 次、Clock 9 次；换成 4 帧，OPT 6 次、FIFO 7 次、LRU 6 次、Clock 6 次。
            这组数字可以直接在下半部分的实验室里逐帧复现。
          </p>
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50/70 p-5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-rose-700" />
              <div className="text-sm font-bold tracking-wider text-rose-900 uppercase">Belady 异常：帧多了反而更差</div>
            </div>
            <p className="mt-2 text-[15px] leading-relaxed text-[#6B4A4A]">
              序列 <span className="font-mono">1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5</span>，
              FIFO 在 3 帧下缺页 <strong>9</strong> 次，在 4 帧下却缺页 <strong>10</strong> 次。
              多给一个帧，居然更差。
            </p>
            <p className="mt-2 text-[15px] leading-relaxed text-[#6B4A4A]">
              原因在于 FIFO 只看“谁来得早”，完全不看“谁最近被用过”。4 帧时，它会把即将再次访问的页提前淘汰，
              而 3 帧时的淘汰顺序反而恰好避开了这些页。OPT 和 LRU 满足“栈式算法”性质，不会出现这种反常。
            </p>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-[15px]">
              <thead>
                <tr className="border-b border-[#E8E2D9] text-sm text-[#78716C]">
                  <th className="py-2 pr-4 font-semibold">算法</th>
                  <th className="py-2 pr-4 font-semibold">淘汰依据</th>
                  <th className="py-2 pr-4 font-semibold">能否实现</th>
                  <th className="py-2 pr-4 font-semibold">Belady 异常</th>
                  <th className="py-2 font-semibold">评价</th>
                </tr>
              </thead>
              <tbody className="text-[#57534E]">
                <tr className="border-b border-[#F1ECE4]">
                  <td className="py-3 pr-4 font-semibold text-[#2C2825]">OPT</td>
                  <td className="py-3 pr-4">未来最远才被访问</td>
                  <td className="py-3 pr-4">不能，需要预知未来</td>
                  <td className="py-3 pr-4">不会</td>
                  <td className="py-3">理论最优下界，用来打分</td>
                </tr>
                <tr className="border-b border-[#F1ECE4]">
                  <td className="py-3 pr-4 font-semibold text-[#2C2825]">FIFO</td>
                  <td className="py-3 pr-4">最早进入内存</td>
                  <td className="py-3 pr-4">能，一个队列即可</td>
                  <td className="py-3 pr-4 font-semibold text-rose-700">会</td>
                  <td className="py-3">最简单，但可能反常</td>
                </tr>
                <tr className="border-b border-[#F1ECE4]">
                  <td className="py-3 pr-4 font-semibold text-[#2C2825]">LRU</td>
                  <td className="py-3 pr-4">最近最久未访问</td>
                  <td className="py-3 pr-4">精确实现成本高，可近似</td>
                  <td className="py-3 pr-4">不会</td>
                  <td className="py-3">贴近局部性，效果好</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#2C2825]">Clock</td>
                  <td className="py-3 pr-4">指针扫到且 R = 0</td>
                  <td className="py-3 pr-4">能，硬件开销很小</td>
                  <td className="py-3 pr-4">一般不会</td>
                  <td className="py-3">低成本近似 LRU，实际常用</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-5">
            <div className="flex items-center gap-2">
              <ListOrdered className="h-5 w-5 text-emerald-700" />
              <div className="text-sm font-bold tracking-wider text-emerald-900 uppercase">手算五步模板</div>
            </div>
            <ol className="mt-3 space-y-2 text-[15px] leading-relaxed text-[#3F5B4A]">
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>画表：第一行写访问序列，下面每行对应一个帧，最后一行记录 H / F。</span>
              </li>
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>命中：该页已在帧中，标 H，不改帧；LRU 更新时间，Clock 把 R 置 1。</span>
              </li>
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>有空帧：直接装入，标 F；新页的 R 置 1，FIFO 记录进入顺序。</span>
              </li>
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>无空帧：按算法选出牺牲页，写清淘汰的是哪一页，再装入新页并标 F。</span>
              </li>
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>统计：缺页次数 ÷ 访问次数 = 缺页率；再用 3 帧和 4 帧对比，检查是否出现 Belady 异常。</span>
              </li>
            </ol>
            <p className="mt-3 text-sm leading-relaxed text-[#4F7A63]">
              最容易丢分的细节：<strong>命中也要更新 LRU / Clock 的状态</strong>，初始的空帧阶段全部算缺页。
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-5 border-t border-[#E8E2D9] pt-8">
        <div className="flex items-center gap-2">
          <Lightbulb className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">页面置换算法单步对比实验室</h2>
        </div>
        <p className="text-[15px] leading-relaxed text-[#57534E]">
          固定访问串，切换算法与 3 / 4 帧，单步观察每一帧的装入、命中与淘汰；Clock 模式额外显示环形指针和 R 位扫描清零。
          下方还会实时给出“四算法 × 3/4 帧”的缺页数矩阵；切换到“Belady 示例”序列并把算法选为 FIFO，
          可以直观看到增加物理帧反而缺页更多的反直觉现象。
        </p>
        <PageReplacementLab />
      </section>
    </article>
  );
};

export default VirtualMemoryNote;
