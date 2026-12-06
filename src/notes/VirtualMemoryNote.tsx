import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Shield,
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
          虚拟内存：页表结构、PTE 控制位、二级页表地址拆分、TLB 命中、页面置换算法
        </h1>
        <p className="max-w-4xl text-[15px] leading-relaxed text-[#57534E]">
          本篇从<strong>页表项（PTE）控制位</strong>切入，推导<strong>二级页表逻辑地址位宽公式</strong>，
          计算<strong>TLB 命中/缺失下的有效访问时间（EAT）</strong>，并给出四大页面置换算法（OPT / FIFO / LRU / Clock）的完整定量对比。
        </p>
      </header>

      <section className="space-y-6">
        <div className="rounded-2xl border border-[#E3C6A4] bg-[#FFF8EE] p-5">
          <div className="flex items-center gap-2 text-sm font-bold tracking-wider text-[#8A5A2B] uppercase">
            <Lightbulb className="h-4 w-4" /> 直觉破冰（仅此一段类比）
          </div>
          <p className="mt-2 text-[15px] leading-relaxed text-[#7A4A25]">
            虚拟内存让进程以为自己拥有连续的完整地址空间，底层由<strong>MMU</strong> 通过<strong>页表</strong>将虚拟页映射到物理帧。
            当访问的页不在物理内存中，硬件触发<strong>缺页异常</strong>，内核调入并对页表做相应修改。
            以下全部使用标准术语与定量分析。
          </p>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Cpu className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">模块 1 · 核心概念与严谨定义</h2>
          </div>
          <div className="text-[15px] leading-relaxed text-[#4A443F]">
            <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">1.1 页表项（PTE）控制位</h3>
            <p>
              每个页表项（Page Table Entry, PTE）不仅包含物理帧号（PFN），还包含若干硬件控制位。
              这些位的管理由内核（软件）设置、MMU（硬件）读取执行。典型 PTE 结构（x86-64 示例）：
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2 pr-4 font-semibold">位域</th>
                    <th className="py-2 pr-4 font-semibold">名称</th>
                    <th className="py-2 font-semibold">作用</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-2 pr-4 font-mono text-sm">Bit 0 (P)</td>
                    <td className="py-2 pr-4">Present / 有效位</td>
                    <td className="py-2">1=页在物理内存中；0=页不在，访问导致缺页异常</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-2 pr-4 font-mono text-sm">Bit 1 (R/W)</td>
                    <td className="py-2 pr-4">读/写位</td>
                    <td className="py-2">0=只读，写访问触发保护异常；1=读写</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-2 pr-4 font-mono text-sm">Bit 2 (U/S)</td>
                    <td className="py-2 pr-4">用户/管理位</td>
                    <td className="py-2">0=仅内核可访问；1=用户态也可访问</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-2 pr-4 font-mono text-sm">Bit 5 (A)</td>
                    <td className="py-2 pr-4">Accessed / 访问位</td>
                    <td className="py-2">页被读取或写入时，MMU 自动置 1（用于近似 LRU 和统计）</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-2 pr-4 font-mono text-sm">Bit 6 (D)</td>
                    <td className="py-2 pr-4">Dirty / 修改位（脏位）</td>
                    <td className="py-2">页被写入时 MMU 自动置 1；换出时若为 1 须先写回磁盘</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-4 font-mono text-sm">Bit 7 (PAT/PS)</td>
                    <td className="py-2 pr-4">页属性/页大小</td>
                    <td className="py-2">指示缓存策略或页大小（4 KB vs 2 MB 大页）</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] px-4 py-3">
              <strong>缺页与脏页：</strong>当牺牲页的 Dirty bit = 1，须先写回磁盘（swap out 或回写映射文件），
              开销约毫秒级；若 Dirty = 0，则直接丢弃，无需 I/O 开销。
            </p>

            <h3 className="pt-4 font-serif-book text-xl font-bold text-[#2C2825]">1.2 二级页表与逻辑地址位宽公式</h3>
            <p>
              若逻辑地址空间为 <strong>2^m</strong> 字节，页面大小为 <strong>2^n</strong> 字节，
              则 <strong>页偏移量（offset）</strong>占 n 位，<strong>虚拟页号（VPN）</strong>占 m − n 位。
              二级页表将 VPN 拆分为二级索引 p₁ 和一级索引 p₂：
            </p>
            <div className="rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
              逻辑位宽 = m bits<br />
              | p₁（页目录索引）| p₂（页表索引）| offset（页内偏移）|<br />
              若页目录有 2^d 项，页表同理为 2^d 项，则 p₁ 占 d 位，p₂ 占 d 位，offset 占 n 位<br />
              d + d + n = m
            </div>
            <p>
              每级页表占 2^d × PTE_size（通常 4 或 8 字节）。以 32 位逻辑地址、4 KB 页、每页表项 4 字节为例：
            </p>
            <ul className="ml-1 list-disc space-y-1.5 pl-5">
              <li>offset = 12 bits（4 KB = 2^12）</li>
              <li>VPN = 20 bits（32 − 12）</li>
              <li>若每级页表用 10 bits（2^10 个表项），则 p₁=10, p₂=10</li>
              <li>一级页表（页目录）大小 = 2^10 × 4 = 4 KB</li>
              <li>二级页表数量 = 最多 2^10 个（按需分配），每个 4 KB</li>
            </ul>
            <p className="rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] px-4 py-3">
              <strong>核心优势：</strong>单级页表需连续存放 2^20 个 PTE = 4 MB（32 位），二级页表只需一个 4 KB 页目录 +
              按需分配的二级页表（典型场景仅几 KB 到几十 KB），内存占用大幅降低。
            </p>

            <h3 className="pt-4 font-serif-book text-xl font-bold text-[#2C2825]">1.3 TLB 命中/缺失与有效访问时间</h3>
            <p>
              TLB（Translation Lookaside Buffer）是 MMU 内部的硬件缓存，缓存最近使用的 VPN→PFN 映射。
              有效访问时间（Effective Access Time, EAT）公式如下：
            </p>
            <div className="rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
              EAT = HitRatio × TLB_HitTime + (1 − HitRatio) × (TLB_MissTime + MemAccessTime)<br />
              其中 TLB_HitTime = TLB 查询时间（通常 1 周期），MemAccessTime = 一次内存访问时间<br />
              TLB_MissTime = TLB 查询时间 + 查页表时间（含多级页表遍历）+ TLB 更新
            </div>

            <div className="mt-4 rounded-2xl border border-[#E8E2D9] bg-white p-4">
              <AddressTranslationDiagram />
            </div>

            <h3 className="pt-4 font-serif-book text-xl font-bold text-[#2C2825]">1.4 缺页处理流程</h3>
            <ol className="ml-1 list-decimal space-y-2 pl-5">
              <li><strong>硬件检测</strong>：MMU 查页表时发现 Present bit = 0，触发缺页异常（Fault，断点指向当前指令）。</li>
              <li><strong>合法性检查</strong>：内核验证地址是否在进程合法空间内——非法则 SIGSEGV。</li>
              <li><strong>定位页面</strong>：在 swap 区或文件映射中找到目标页。</li>
              <li><strong>选牺牲页</strong>：若无空闲帧，按置换算法（OPT/FIFO/LRU/Clock）选一页淘汰；若 Dirty=1，先写回磁盘。</li>
              <li><strong>调入</strong>：发起磁盘 I/O 读入目标页（阻塞，当前进程进入 Blocked 态）。</li>
              <li><strong>更新页表 & TLB</strong>：PTE 填入新 PFN，Present=1，Dirty=0；使旧 TLB 项失效。</li>
              <li><strong>恢复重试</strong>：iret → PC←原指令 → 重新取指 → MMU 查页表成功，指令正常完成。</li>
            </ol>
            <div className="mt-4 rounded-2xl border border-[#E8E2D9] bg-white p-4">
              <MemoryDeskSvg />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Shield className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">模块 2 · 核心公式与数学推导</h2>
          </div>
          <div className="space-y-4 text-[15px] leading-relaxed text-[#4A443F]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-3 pr-4 font-semibold">量</th>
                    <th className="py-3 pr-4 font-semibold">表达式</th>
                    <th className="py-3 font-semibold">说明</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">逻辑地址位宽</td>
                    <td className="py-3 pr-4 font-mono text-sm">m = d₁ + d₂ + n</td>
                    <td className="py-3">d₁ = 一级索引位数，d₂ = 二级索引位数，n = 页偏移位数</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">单级页表大小</td>
                    <td className="py-3 pr-4 font-mono text-sm">S₁ = 2^(m−n) × PTE_size</td>
                    <td className="py-3">连续内存，32 位 4 KB 页 → 2^20 × 4 = 4 MB</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">二级页表总大小（上限）</td>
                    <td className="py-3 pr-4 font-mono text-sm">S₂ = 2^d₁ × PTE_size + 2^d₁ × 2^d₂ × PTE_size</td>
                    <td className="py-3">一级页目录 + 二级页表（最多 2^d₁ 个）</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">EAT（有 TLB）</td>
                    <td className="py-3 pr-4 font-mono text-sm">EAT = h·t_TLB + (1−h)·(t_TLB + t_PT + t_Mem) + t_Mem</td>
                    <td className="py-3">h = TLB 命中率，t_TLB = TLB 查询，t_PT = 查页表，t_Mem = 内存访问</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">EAT（含缺页）</td>
                    <td className="py-3 pr-4 font-mono text-sm">EAT' = EAT + p_fault × t_page_fault</td>
                    <td className="py-3">p_fault = 缺页概率，t_page_fault ≈ 5–10 ms（含磁盘 I/O）</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">有效内存访问时间（含二级页表）</td>
                    <td className="py-3 pr-4 font-mono text-sm">t_eff = t_TLB + (1−h)·(k·t_Mem) + t_Mem</td>
                    <td className="py-3">k = 页表级数（二级 k=2），每次查页表需 k 次内存读</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Zap className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">模块 3 · 易混概念深度对比</h2>
          </div>
          <div className="space-y-5 text-[15px] leading-relaxed text-[#4A443F]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2 pr-4 font-semibold">维度</th>
                    <th className="py-2 pr-4 font-semibold">OPT（最佳）</th>
                    <th className="py-2 pr-4 font-semibold">FIFO</th>
                    <th className="py-2 pr-4 font-semibold">LRU</th>
                    <th className="py-2 font-semibold">Clock（二次机会）</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-2 pr-4 font-semibold">选择标准</td>
                    <td className="py-2 pr-4">未来最远才用的页</td>
                    <td className="py-2 pr-4">最早调入的页</td>
                    <td className="py-2 pr-4">最久未访问的页</td>
                    <td className="py-2">扫描环形缓冲区，跳过 A=1 并清位，替换第一个 A=0</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-2 pr-4 font-semibold">Belady 异常</td>
                    <td className="py-2 pr-4">无</td>
                    <td className="py-2 pr-4">有（帧增多缺页反增）</td>
                    <td className="py-2 pr-4">无（栈式算法）</td>
                    <td className="py-2">无</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-2 pr-4 font-semibold">缺页率</td>
                    <td className="py-2 pr-4">理论最低</td>
                    <td className="py-2 pr-4">可能较高</td>
                    <td className="py-2 pr-4">接近 OPT</td>
                    <td className="py-2">接近 LRU（仅用 1 bit）</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-2 pr-4 font-semibold">硬件支持</td>
                    <td className="py-2 pr-4">需预知未来（不可实现）</td>
                    <td className="py-2 pr-4">仅需调入时间戳</td>
                    <td className="py-2 pr-4">需访问位或硬件栈</td>
                    <td className="py-2">仅需 1 个访问位（硬件已提供）</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-2 pr-4 font-semibold">实现开销</td>
                    <td className="py-2 pr-4">理论参照</td>
                    <td className="py-2 pr-4">O(1) 队列</td>
                    <td className="py-2 pr-4">O(1) 硬件或 O(n) 软件扫描</td>
                    <td className="py-2 pr-4">O(n) 环形扫描（通常很快）</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-4 font-semibold">典型应用</td>
                    <td className="py-2 pr-4">评估上限</td>
                    <td className="py-2 pr-4">简单/嵌入式</td>
                    <td className="py-2 pr-4">通用 OS（近似）</td>
                    <td className="py-2">Linux / Windows（经典近似）</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2 pr-4 font-semibold">对比项</th>
                    <th className="py-2 pr-4 font-semibold">页表（Page Table）</th>
                    <th className="py-2 font-semibold">TLB（快表）</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">位置</td><td className="py-2 pr-4">内存中（内核空间）</td><td className="py-2">MMU 芯片内部</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">访问速度</td><td className="py-2 pr-4">~10–100 ns（一次内存访问）</td><td className="py-2">~0.5–1 ns（1 个 CPU 周期）</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">容量</td><td className="py-2 pr-4">2^(m−n) 项（进程级）</td><td className="py-2">通常 64–4096 项</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">管理</td><td className="py-2 pr-4">内核维护</td><td className="py-2">MMU 硬件管理 + 操作系统失效策略</td></tr>
                  <tr><td className="py-2 pr-4 font-semibold">上下文切换影响</td><td className="py-2 pr-4">换 PTBR 即可</td><td className="py-2">全部失效或 ASID 标记无效</td></tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2 pr-4 font-semibold">对比项</th>
                    <th className="py-2 pr-4 font-semibold">Fault（缺页）</th>
                    <th className="py-2 font-semibold">段错误（Segmentation Fault）</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">原因</td><td className="py-2 pr-4">页有效位=0，但地址在合法空间</td><td className="py-2">地址越界或权限不匹配</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">可恢复性</td><td className="py-2 pr-4">可恢复（调入页后重试指令）</td><td className="py-2">不可恢复（进程被终止）</td></tr>
                  <tr><td className="py-2 pr-4 font-semibold">触发者</td><td className="py-2 pr-4">MMU（硬件）→ OS 处理</td><td className="py-2">MMU → OS → 信号 SIGSEGV</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Shield className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">模块 4 · 典型计算例题与分步解析</h2>
          </div>
          <div className="space-y-6 text-[15px] leading-relaxed text-[#4A443F]">
            <div>
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">例题 1：TLB 命中率对有效访问时间的影响</h3>
              <p className="mt-2">
                TLB 查询时间 <strong>1 ns</strong>，一次内存访问 <strong>100 ns</strong>，二级页表查表需 2 次内存读。
                TLB 命中率分别为 <strong>99%</strong> 和 <strong>90%</strong>。
                求两种情况下的 EAT。
              </p>
              <div className="mt-3 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                h=99%：EAT = 1 + 0.01×(2×100) + 100 = 1 + 2 + 100 = <strong>103 ns</strong><br />
                h=90%：EAT = 1 + 0.10×(2×100) + 100 = 1 + 20 + 100 = <strong>121 ns</strong><br />
                命中率从 99% 降到 90%，EAT 增加 17.5%
              </div>
              <p className="mt-2 text-sm text-[#8A5A2B]">
                可见 TLB 命中率<strong>一个百分点</strong>的下降使 EAT 上升约 2 ns（h=99%→90%时每个百分点约 2 ns）。这就是为何硬件厂商不断增大 TLB 容量并优化局部性。
              </p>
            </div>

            <div>
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">例题 2：缺页开销主导有效访问时间</h3>
              <p className="mt-2">
                内存访问时间 <strong>100 ns</strong>，缺页率 <strong>0.01%</strong>（每 10,000 次访问缺一次页），
                缺页处理时间（含磁盘 I/O）<strong>8 ms</strong>。求包含缺页开销的 EAT'。
              </p>
              <div className="mt-3 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                不考虑缺页的 EAT ≈ 100 ns（假设 TLB 命中较高简化）<br />
                p_fault = 0.0001<br />
                EAT' = 100 + 0.0001 × 8,000,000 = 100 + 800 = <strong>900 ns</strong><br />
                缺页虽罕见（0.01%），但一旦发生其巨大开销（8 ms = 80,000 倍普通访问）使 EAT 变为 9 倍。
              </div>
              <p className="mt-2 text-sm text-[#8A5A2B]">
                结论：即使缺页概率极低，其极高代价仍可能主导有效访问时间。优化目标应优先减少缺页率（工作集模型、预取、大页）。
              </p>
            </div>

            <div>
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">例题 3：页面置换算法手算（同一访问序列）</h3>
              <p className="mt-2">
                页面访问序列：<strong>[7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2]</strong>，物理帧数 <strong>3</strong>。
                分别计算 OPT、FIFO、LRU 的缺页次数与缺页率。
              </p>

              <h4 className="pt-3 font-serif-book text-lg font-bold text-[#2C2825]">OPT（理论最优，不可实现）</h4>
              <div className="mt-2 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                序列：[7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2]（帧数=3）<br />
                7→缺(7) | 0→缺(7,0) | 1→缺(7,0,1)<br />
                2→缺：淘汰未来最远才用到的 7 → 帧(2,0,1)<br />
                0→命 | 3→缺：淘汰 1（未来最远）→ 帧(2,0,3)<br />
                0→命 | 4→缺：淘汰 2 → 帧(4,0,3)<br />
                2→缺：淘汰 4 → 帧(2,0,3)<br />
                3→命 | 0→命 | 3→命 | 2→命<br />
                缺页次数 = <strong>6</strong>（第 1/2/3/4/6/8 次访问），缺页率 = 6/13 ≈ 46.2%
              </div>

              <h4 className="pt-3 font-serif-book text-lg font-bold text-[#2C2825]">FIFO（经典，会发生 Belady 异常）</h4>
              <div className="mt-2 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                7→缺(7) | 0→缺(7,0) | 1→缺(7,0,1)<br />
                2→缺：淘汰 7(最早)→(2,0,1)<br />
                0→命 | 3→缺：淘汰 0→(2,3,1)<br />
                0→缺：淘汰 1→(2,3,0)<br />
                4→缺：淘汰 2→(4,3,0)<br />
                2→缺：淘汰 3→(4,2,0)<br />
                3→缺：淘汰 0→(4,2,3)<br />
                0→缺：淘汰 4→(0,2,3)<br />
                3→命 | 2→命<br />
                缺页次数 = <strong>10</strong>（第 1/2/3/4/6/7/8/9/10/11 次），缺页率 = 10/13 ≈ 76.9%
              </div>

              <h4 className="pt-3 font-serif-book text-lg font-bold text-[#2C2825]">LRU（最久未访问淘汰）</h4>
              <div className="mt-2 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                7→缺(7) | 0→缺(7,0) | 1→缺(7,0,1)<br />
                2→缺：LRU顺序7{'<'}0{'<'}1，淘汰7→(2,0,1)<br />
                0→命 | 3→缺：LRU顺序1{'<'}2{'<'}0，淘汰1→(2,0,3)<br />
                0→命 | 4→缺：LRU顺序3{'<'}2{'<'}0，淘汰3→(2,0,4)<br />
                2→命 | 3→缺：LRU顺序4{'<'}0{'<'}2，淘汰4→(3,0,2)<br />
                0→命 | 3→命 | 2→命<br />
                缺页次数 = <strong>7</strong>（第 1/2/3/4/6/8/10 次），缺页率 = 7/13 ≈ 53.8%
              </div>

              <h4 className="pt-3 font-serif-book text-lg font-bold text-[#2C2825]">对比汇总</h4>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[720px] border-collapse text-left text-[15px]">
                  <thead>
                    <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                      <th className="py-2 pr-4 font-semibold">指标</th>
                      <th className="py-2 pr-4 font-semibold">OPT</th>
                      <th className="py-2 pr-4 font-semibold">FIFO</th>
                      <th className="py-2 font-semibold">LRU</th>
                    </tr>
                  </thead>
                  <tbody className="text-[#4A443F]">
                    <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4">缺页次数</td><td className="py-2 pr-4 font-bold text-green-700">6</td><td className="py-2 pr-4 font-bold text-red-700">10</td><td className="py-2 font-bold text-amber-700">7</td></tr>
                    <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4">缺页率</td><td className="py-2 pr-4">46.2%</td><td className="py-2 pr-4">76.9%</td><td className="py-2">53.8%</td></tr>
                    <tr><td className="py-2 pr-4">接近 OPT 程度</td><td className="py-2 pr-4">—</td><td className="py-2 pr-4">差（多 67%）</td><td className="py-2">好（仅多 16.7%）</td></tr>
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-sm text-[#8A5A2B]">
                本题中 FIFO 缺页 10 次，LRU 缺页 7 次，接近 OPT（6 次）。Belady 异常（4 帧时 FIFO 反而更多）不在此序列演示，但属于必考点。
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Cpu className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">速查：地址翻译架构图</h2>
          </div>
          <div className="mt-5 space-y-6">
            <div className="overflow-x-auto rounded-2xl border border-[#E8E2D9] bg-white p-4">
              <MemoryDeskSvg />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Zap className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">实验室：页面置换算法单步模拟器</h2>
          </div>
          <div className="mb-5 text-[15px] leading-relaxed text-[#4A443F]">
            <p>
              逐步观察页面访问序列在 OPT / FIFO / LRU / Clock 算法下的帧内变化，
              直观理解缺页中断何时发生、如何替换、Belady 异常何时出现。
            </p>
          </div>
          <PageReplacementLab />
        </div>
      </section>
    </article>
  );
};

export default VirtualMemoryNote;
