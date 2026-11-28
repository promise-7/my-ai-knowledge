import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  Code2,
  Eye,
  Lightbulb,
  Pencil,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';

type ActiveTab = 'stack' | 'queue';

type StackMethod = 'init' | 'push' | 'pop' | 'update' | 'seek' | 'error';
type QueueMethod =
  | 'init'
  | 'enqueue'
  | 'dequeue'
  | 'update_front'
  | 'update_rear'
  | 'seek_front'
  | 'seek_rear'
  | 'error';

const STACK_CODE_LINES = [
  'class Stack:',
  '    def __init__(self):',
  '        self._items = []',
  '',
  '    def is_empty(self):',
  '        return len(self._items) == 0',
  '',
  '    def push(self, item):',
  '        self._items.append(item)',
  '',
  '    def pop(self):',
  '        if self.is_empty():',
  '            raise IndexError("pop from empty stack")',
  '        return self._items.pop()',
  '',
  '    def update(self, new_val):',
  '        if self.is_empty():',
  '            raise IndexError("update empty stack")',
  '        self._items[-1] = new_val',
  '',
  '    def seek(self):',
  '        if self.is_empty():',
  '            raise IndexError("seek from empty stack")',
  '        return self._items[-1]',
];

const QUEUE_CODE_LINES = [
  'class Queue:',
  '    def __init__(self):',
  '        self._items = []',
  '',
  '    def is_empty(self):',
  '        return len(self._items) == 0',
  '',
  '    def enqueue(self, item):',
  '        self._items.append(item)',
  '',
  '    def dequeue(self):',
  '        if self.is_empty():',
  '            raise IndexError("dequeue from empty queue")',
  '        return self._items.pop(0)',
  '',
  '    def update_front(self, new_val):',
  '        if self.is_empty():',
  '            raise IndexError("update front of empty queue")',
  '        self._items[0] = new_val',
  '',
  '    def update_rear(self, new_val):',
  '        if self.is_empty():',
  '            raise IndexError("update rear of empty queue")',
  '        self._items[-1] = new_val',
  '',
  '    def seek_front(self):',
  '        if self.is_empty():',
  '            raise IndexError("seek front from empty queue")',
  '        return self._items[0]',
  '',
  '    def seek_rear(self):',
  '        if self.is_empty():',
  '            raise IndexError("seek rear from empty queue")',
  '        return self._items[-1]',
];

const ANNOTATED_COMPARISON_CODE = `# 1. 栈 (Stack) —— 后进先出 LIFO（仅在栈顶一端操作）
class Stack:
    def __init__(self):
        self._items = []

    def push(self, item):           # 增：压入栈顶 O(1)
        self._items.append(item)

    def pop(self):                  # 删：弹出栈顶 O(1)
        if not self._items:
            raise IndexError("pop from empty stack")
        return self._items.pop()

    def update(self, new_val):      # 改：修改栈顶元素 O(1)
        self._items[-1] = new_val

    def seek(self):                 # 查：查看栈顶元素 O(1)
        return self._items[-1]


# 2. 队列 (Queue) —— 先进先出 FIFO（队尾入队，队头出队）
class Queue:
    def __init__(self):
        self._items = []

    def enqueue(self, item):        # 增：队尾入队 O(1)
        self._items.append(item)

    def dequeue(self):              # 删：队头出队（列表 pop(0) 为 O(n)，deque 为 O(1)）
        if not self._items:
            raise IndexError("dequeue from empty queue")
        return self._items.pop(0)`;

const DEFAULT_STACK = ['10', '20', '30'];
const DEFAULT_QUEUE = ['A', 'B', 'C'];

export const StackQueueSimulator: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('stack');

  // 栈状态
  const [stackItems, setStackItems] = useState<string[]>(DEFAULT_STACK);
  const [stackInput, setStackInput] = useState('40');
  const [stackActiveLines, setStackActiveLines] = useState<number[]>([2, 3]);
  const [stackLastMethod, setStackLastMethod] = useState<StackMethod>('init');
  const [stackMessage, setStackMessage] = useState(
    '已初始化栈 Stack = [10, 20, 30]，右侧 30 为栈顶 (top)。'
  );
  const [stackError, setStackError] = useState<string | null>(null);
  const [stackHighlightTop, setStackHighlightTop] = useState(false);

  // 队列状态
  const [queueItems, setQueueItems] = useState<string[]>(DEFAULT_QUEUE);
  const [queueInput, setQueueInput] = useState('D');
  const [queueActiveLines, setQueueActiveLines] = useState<number[]>([2, 3]);
  const [queueLastMethod, setQueueLastMethod] = useState<QueueMethod>('init');
  const [queueMessage, setQueueMessage] = useState(
    '已初始化队列 Queue = [A, B, C]，左侧 A 为队头 (front)，右侧 C 为队尾 (rear)。'
  );
  const [queueError, setQueueError] = useState<string | null>(null);
  const [queueHighlightEnd, setQueueHighlightEnd] = useState<'front' | 'rear' | null>(null);

  const pulseStackTop = () => {
    setStackHighlightTop(true);
    window.setTimeout(() => setStackHighlightTop(false), 700);
  };

  const pulseQueueEnd = (end: 'front' | 'rear') => {
    setQueueHighlightEnd(end);
    window.setTimeout(() => setQueueHighlightEnd(null), 700);
  };

  // 栈操作
  const handleStackPush = () => {
    const val = stackInput.trim() || String(Math.floor(Math.random() * 90) + 10);
    setStackError(null);
    setStackItems((prev) => [...prev, val]);
    setStackLastMethod('push');
    setStackActiveLines([8, 9]);
    setStackMessage(`执行 push("${val}")：元素 "${val}" 压入栈顶！`);
    setStackInput(String(Number(val) ? Number(val) + 10 : Math.floor(Math.random() * 90) + 10));
    pulseStackTop();
  };

  const handleStackPop = () => {
    if (stackItems.length === 0) {
      setStackLastMethod('error');
      setStackActiveLines([11, 12, 13]);
      setStackError('IndexError: pop from empty stack（空栈无法执行 pop 出栈操作）');
      setStackMessage('触发异常：当前栈为空，无法出栈。');
      return;
    }
    const popped = stackItems[stackItems.length - 1];
    setStackError(null);
    setStackItems((prev) => prev.slice(0, -1));
    setStackLastMethod('pop');
    setStackActiveLines([11, 14]);
    setStackMessage(`执行 pop()：弹出并返回栈顶元素 "${popped}"。`);
  };

  const handleStackUpdate = () => {
    if (stackItems.length === 0) {
      setStackLastMethod('error');
      setStackActiveLines([16, 17, 18]);
      setStackError('IndexError: update empty stack（空栈没有栈顶元素可供修改）');
      setStackMessage('触发异常：当前栈为空，无法修改栈顶。');
      return;
    }
    const newVal = stackInput.trim() || '99';
    const oldVal = stackItems[stackItems.length - 1];
    setStackError(null);
    setStackItems((prev) => [...prev.slice(0, -1), newVal]);
    setStackLastMethod('update');
    setStackActiveLines([16, 19]);
    setStackMessage(`执行 update("${newVal}")：将栈顶元素从 "${oldVal}" 修改为 "${newVal}"。`);
    pulseStackTop();
  };

  const handleStackSeek = () => {
    if (stackItems.length === 0) {
      setStackLastMethod('error');
      setStackActiveLines([21, 22, 23]);
      setStackError('IndexError: seek from empty stack（空栈没有栈顶元素可供查看）');
      setStackMessage('触发异常：当前栈为空，无法查看栈顶。');
      return;
    }
    const topVal = stackItems[stackItems.length - 1];
    setStackError(null);
    setStackLastMethod('seek');
    setStackActiveLines([21, 24]);
    setStackMessage(`执行 seek()：查看当前栈顶元素为 "${topVal}"（不弹出）。`);
    pulseStackTop();
  };

  const handleStackClear = () => {
    setStackError(null);
    setStackItems([]);
    setStackLastMethod('init');
    setStackActiveLines([3]);
    setStackMessage('已清空栈，现在可以点击 pop / update / seek 测试 IndexError 异常。');
  };

  const handleStackReset = () => {
    setStackError(null);
    setStackItems(DEFAULT_STACK);
    setStackInput('40');
    setStackLastMethod('init');
    setStackActiveLines([2, 3]);
    setStackMessage('已重置为初始栈 [10, 20, 30]。');
  };

  // 队列操作
  const handleQueueEnqueue = () => {
    const val = queueInput.trim() || String.fromCharCode(65 + Math.floor(Math.random() * 26));
    setQueueError(null);
    setQueueItems((prev) => [...prev, val]);
    setQueueLastMethod('enqueue');
    setQueueActiveLines([8, 9]);
    setStackError(null);
    setQueueMessage(`执行 enqueue("${val}")：元素 "${val}" 从队尾 (rear) 进入队列！`);
    if (val.length === 1 && val >= 'A' && val < 'Z') {
      setQueueInput(String.fromCharCode(val.charCodeAt(0) + 1));
    }
    pulseQueueEnd('rear');
  };

  const handleQueueDequeue = () => {
    if (queueItems.length === 0) {
      setQueueLastMethod('error');
      setQueueActiveLines([11, 12, 13]);
      setQueueError('IndexError: dequeue from empty queue（空队列无法执行 dequeue 出队操作）');
      setQueueMessage('触发异常：当前队列为空，无法出队。');
      return;
    }
    const frontVal = queueItems[0];
    setQueueError(null);
    setQueueItems((prev) => prev.slice(1));
    setQueueLastMethod('dequeue');
    setQueueActiveLines([11, 14]);
    setQueueMessage(`执行 dequeue()：队头元素 "${frontVal}" 出队，后续元素整体前移。`);
  };

  const handleQueueUpdateFront = () => {
    if (queueItems.length === 0) {
      setQueueLastMethod('error');
      setQueueActiveLines([16, 17, 18]);
      setQueueError('IndexError: update front of empty queue（空队列没有队头元素可供修改）');
      setQueueMessage('触发异常：当前队列为空，无法修改队头。');
      return;
    }
    const newVal = queueInput.trim() || 'X';
    const oldVal = queueItems[0];
    setQueueError(null);
    setQueueItems((prev) => [newVal, ...prev.slice(1)]);
    setQueueLastMethod('update_front');
    setQueueActiveLines([16, 19]);
    setQueueMessage(`执行 update_front("${newVal}")：队头元素从 "${oldVal}" 修改为 "${newVal}"。`);
    pulseQueueEnd('front');
  };

  const handleQueueUpdateRear = () => {
    if (queueItems.length === 0) {
      setQueueLastMethod('error');
      setQueueActiveLines([21, 22, 23]);
      setQueueError('IndexError: update rear of empty queue（空队列没有队尾元素可供修改）');
      setQueueMessage('触发异常：当前队列为空，无法修改队尾。');
      return;
    }
    const newVal = queueInput.trim() || 'Z';
    const oldVal = queueItems[queueItems.length - 1];
    setQueueError(null);
    setQueueItems((prev) => [...prev.slice(0, -1), newVal]);
    setQueueLastMethod('update_rear');
    setQueueActiveLines([21, 24]);
    setQueueMessage(`执行 update_rear("${newVal}")：队尾元素从 "${oldVal}" 修改为 "${newVal}"。`);
    pulseQueueEnd('rear');
  };

  const handleQueueSeekFront = () => {
    if (queueItems.length === 0) {
      setQueueLastMethod('error');
      setQueueActiveLines([26, 27, 28]);
      setQueueError('IndexError: seek front from empty queue（空队列没有队头元素可供查看）');
      setQueueMessage('触发异常：当前队列为空，无法查看队头。');
      return;
    }
    const frontVal = queueItems[0];
    setQueueError(null);
    setQueueLastMethod('seek_front');
    setQueueActiveLines([26, 29]);
    setQueueMessage(`执行 seek_front()：当前队头元素为 "${frontVal}"。`);
    pulseQueueEnd('front');
  };

  const handleQueueSeekRear = () => {
    if (queueItems.length === 0) {
      setQueueLastMethod('error');
      setQueueActiveLines([31, 32, 33]);
      setQueueError('IndexError: seek rear from empty queue（空队列没有队尾元素可供查看）');
      setQueueMessage('触发异常：当前队列为空，无法查看队尾。');
      return;
    }
    const rearVal = queueItems[queueItems.length - 1];
    setQueueError(null);
    setQueueLastMethod('seek_rear');
    setQueueActiveLines([31, 34]);
    setQueueMessage(`执行 seek_rear()：当前队尾元素为 "${rearVal}"。`);
    pulseQueueEnd('rear');
  };

  const handleQueueClear = () => {
    setQueueError(null);
    setQueueItems([]);
    setQueueLastMethod('init');
    setQueueActiveLines([3]);
    setQueueMessage('已清空队列，现在可以点击出队/修改/查看按钮测试 IndexError 异常。');
  };

  const handleQueueReset = () => {
    setQueueError(null);
    setQueueItems(DEFAULT_QUEUE);
    setQueueInput('D');
    setQueueLastMethod('init');
    setQueueActiveLines([2, 3]);
    setQueueMessage('已重置为初始队列 [A, B, C]。');
  };

  const currentCodeLines = activeTab === 'stack' ? STACK_CODE_LINES : QUEUE_CODE_LINES;
  const currentActiveLines = activeTab === 'stack' ? stackActiveLines : queueActiveLines;
  const currentError = activeTab === 'stack' ? stackError : queueError;

  return (
    <div className="space-y-4">
      {/* 顶部标签页切换 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('stack')}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
              activeTab === 'stack'
                ? 'bg-[#2C2825] text-[#FAF8F5] shadow-xs'
                : 'border border-[#D8D0C5] bg-white text-[#57534E] hover:bg-[#F3EFE8]'
            }`}
          >
            栈 Stack (LIFO)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('queue')}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
              activeTab === 'queue'
                ? 'bg-[#2C2825] text-[#FAF8F5] shadow-xs'
                : 'border border-[#D8D0C5] bg-white text-[#57534E] hover:bg-[#F3EFE8]'
            }`}
          >
            队列 Queue (FIFO)
          </button>
        </div>

        <div className="text-sm text-[#78716C]">
          {activeTab === 'stack'
            ? '后进先出 · 仅允许在栈顶 (top) 进行增删改查'
            : '先进先出 · 队尾 (rear) 入队，队头 (front) 出队'}
        </div>
      </div>

      {/* 同屏双栏布局：左侧交互工作台 + 右侧 Python 类代码 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* 左侧交互工作台 */}
        <div className="flex flex-col gap-4 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-7">
          {activeTab === 'stack' ? (
            <>
              {/* 栈控制区 */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE1] pb-3">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-amber-50 px-2.5 py-1 font-mono text-xs font-semibold text-amber-800">
                    size = {stackItems.length}
                  </span>
                  <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-xs font-semibold text-[#57534E]">
                    方法: {stackLastMethod}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleStackClear}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    清空
                  </button>
                  <button
                    type="button"
                    onClick={handleStackReset}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#F3EFE8] px-2.5 py-1.5 text-xs font-semibold text-[#3F3A36] transition hover:bg-[#E7E0D5]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    重置
                  </button>
                </div>
              </div>

              {/* 栈输入与操作按钮 */}
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={stackInput}
                  onChange={(e) => setStackInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleStackPush();
                  }}
                  placeholder="输入元素值..."
                  className="w-28 rounded-lg border border-[#D8D0C5] bg-[#FDFBF7] px-3 py-1.5 font-mono text-sm text-[#2C2825] outline-none transition focus:border-amber-600 focus:ring-2 focus:ring-amber-600/15"
                />
                <button
                  type="button"
                  onClick={handleStackPush}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                >
                  <ArrowDownToLine className="h-3.5 w-3.5" />
                  push (入栈)
                </button>
                <button
                  type="button"
                  onClick={handleStackPop}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700"
                >
                  <ArrowUpFromLine className="h-3.5 w-3.5" />
                  pop (出栈)
                </button>
                <button
                  type="button"
                  onClick={handleStackUpdate}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-700"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  update (改栈顶)
                </button>
                <button
                  type="button"
                  onClick={handleStackSeek}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-[#FDFBF7] px-3 py-1.5 text-xs font-semibold text-[#3F3A36] transition hover:bg-[#F3EFE8]"
                >
                  <Eye className="h-3.5 w-3.5" />
                  seek (看栈顶)
                </button>
              </div>

              {/* 状态/异常提示 */}
              {stackError ? (
                <div className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span className="font-mono text-xs sm:text-sm">{stackError}</span>
                </div>
              ) : (
                <div className="flex min-h-[46px] items-center rounded-lg border-l-4 border-amber-600 bg-[#F8F7F4] px-3.5 py-2 text-sm text-[#2C2825]">
                  {stackMessage}
                </div>
              )}

              {/* 竖向开口容器动画 */}
              <div className="flex flex-col items-center justify-end rounded-xl bg-[#F8F7F4] px-4 py-6">
                <div className="mb-2 flex items-center gap-1.5 font-mono text-xs font-semibold text-amber-800">
                  <span>↓ 栈顶开口（Top，仅此处可进出）</span>
                </div>

                {/* 开口容器：上无边框，左/下/右有粗边框 */}
                <div className="flex min-h-[240px] w-56 flex-col-reverse items-center justify-start gap-2 rounded-b-2xl border-x-4 border-b-4 border-[#57534E] bg-white/80 px-4 pt-6 pb-4 shadow-inner">
                  {stackItems.length === 0 ? (
                    <div className="my-auto text-center text-sm text-[#9C948B]">
                      空栈 (Empty Stack)
                    </div>
                  ) : (
                    stackItems.map((item, idx) => {
                      const isTop = idx === stackItems.length - 1;
                      return (
                        <div
                          key={`${idx}-${item}`}
                          className={`flex w-full items-center justify-between rounded-xl px-4 py-2.5 font-mono text-sm font-bold transition-all duration-200 ${
                            isTop
                              ? `bg-amber-600 text-white shadow-md ${
                                  stackHighlightTop ? 'scale-105 ring-4 ring-amber-300' : ''
                                }`
                              : 'bg-[#2C2825] text-[#FAF8F5]'
                          }`}
                        >
                          <span className="text-xs opacity-70">[{idx}]</span>
                          <span className="text-base">{item}</span>
                          <span className="text-xs font-medium opacity-85">
                            {isTop ? '← top' : idx === 0 ? 'bottom' : ''}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* 队列控制区 */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE1] pb-3">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-emerald-50 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-800">
                    size = {queueItems.length}
                  </span>
                  <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-xs font-semibold text-[#57534E]">
                    方法: {queueLastMethod}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleQueueClear}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    清空
                  </button>
                  <button
                    type="button"
                    onClick={handleQueueReset}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#F3EFE8] px-2.5 py-1.5 text-xs font-semibold text-[#3F3A36] transition hover:bg-[#E7E0D5]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    重置
                  </button>
                </div>
              </div>

              {/* 队列输入与 6 个操作按钮 */}
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={queueInput}
                  onChange={(e) => setQueueInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleQueueEnqueue();
                  }}
                  placeholder="输入元素..."
                  className="w-24 rounded-lg border border-[#D8D0C5] bg-[#FDFBF7] px-3 py-1.5 font-mono text-sm text-[#2C2825] outline-none transition focus:border-amber-600 focus:ring-2 focus:ring-amber-600/15"
                />
                <button
                  type="button"
                  onClick={handleQueueEnqueue}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                >
                  enqueue (入队)
                </button>
                <button
                  type="button"
                  onClick={handleQueueDequeue}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700"
                >
                  dequeue (出队)
                </button>
                <button
                  type="button"
                  onClick={handleQueueUpdateFront}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-700"
                >
                  update_front
                </button>
                <button
                  type="button"
                  onClick={handleQueueUpdateRear}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-700 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-800"
                >
                  update_rear
                </button>
                <button
                  type="button"
                  onClick={handleQueueSeekFront}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-[#FDFBF7] px-2.5 py-1.5 text-xs font-semibold text-[#3F3A36] transition hover:bg-[#F3EFE8]"
                >
                  seek_front
                </button>
                <button
                  type="button"
                  onClick={handleQueueSeekRear}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-[#FDFBF7] px-2.5 py-1.5 text-xs font-semibold text-[#3F3A36] transition hover:bg-[#F3EFE8]"
                >
                  seek_rear
                </button>
              </div>

              {/* 状态/异常提示 */}
              {queueError ? (
                <div className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span className="font-mono text-xs sm:text-sm">{queueError}</span>
                </div>
              ) : (
                <div className="flex min-h-[46px] items-center rounded-lg border-l-4 border-emerald-600 bg-[#F8F7F4] px-3.5 py-2 text-sm text-[#2C2825]">
                  {queueMessage}
                </div>
              )}

              {/* 横向双端管道动画 */}
              <div className="flex flex-col justify-center rounded-xl bg-[#F8F7F4] px-4 py-8">
                <div className="mb-3 flex items-center justify-between px-2 font-mono text-xs font-bold">
                  <span className="rounded bg-blue-100 px-2 py-0.5 text-blue-800">
                    ← 出队端：队头 front [0]
                  </span>
                  <span className="rounded bg-emerald-100 px-2 py-0.5 text-emerald-800">
                    入队端：队尾 rear [-1] ←
                  </span>
                </div>

                {/* 横向双端开口管道：上下粗边框，左右开口 */}
                <div className="flex min-h-[112px] items-center gap-2.5 overflow-x-auto border-y-4 border-[#57534E] bg-white/85 px-4 py-4 shadow-inner">
                  {queueItems.length === 0 ? (
                    <div className="mx-auto text-sm text-[#9C948B]">
                      空队列 (Empty Queue)
                    </div>
                  ) : (
                    queueItems.map((item, idx) => {
                      const isFront = idx === 0;
                      const isRear = idx === queueItems.length - 1;
                      const isHighlighted =
                        (isFront && queueHighlightEnd === 'front') ||
                        (isRear && queueHighlightEnd === 'rear');

                      return (
                        <React.Fragment key={`${idx}-${item}`}>
                          <div
                            className={`flex h-16 min-w-[64px] shrink-0 flex-col items-center justify-center rounded-xl px-3 font-mono transition-all duration-200 ${
                              isFront && isRear
                                ? 'bg-amber-600 text-white shadow-md'
                                : isFront
                                  ? 'bg-blue-600 text-white shadow-md'
                                  : isRear
                                    ? 'bg-emerald-600 text-white shadow-md'
                                    : 'bg-[#2C2825] text-[#FAF8F5]'
                            } ${isHighlighted ? 'scale-108 ring-4 ring-amber-300' : ''}`}
                          >
                            <span className="text-base font-bold">{item}</span>
                            <span className="text-[10px] opacity-85">
                              {isFront && isRear
                                ? 'front / rear'
                                : isFront
                                  ? 'front'
                                  : isRear
                                    ? 'rear'
                                    : `[${idx}]`}
                            </span>
                          </div>
                          {!isRear && (
                            <ArrowRight className="h-4 w-4 shrink-0 text-[#9C948B]" />
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* 右侧 Python 类代码实时高亮 */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-[#2C2825]">
              <Code2 className="h-4 w-4 text-amber-700" />
              {activeTab === 'stack' ? 'Stack 类 Python 实现' : 'Queue 类 Python 实现'}
            </div>
            {currentError && (
              <span className="rounded-md bg-rose-100 px-2 py-0.5 font-mono text-xs font-bold text-rose-700">
                IndexError
              </span>
            )}
          </div>

          <div className="max-h-[440px] overflow-auto rounded-xl bg-[#0F172A] py-3 font-mono text-[12.5px] leading-relaxed text-slate-200">
            {currentCodeLines.map((line, idx) => {
              const lineNum = idx + 1;
              const isActive = currentActiveLines.includes(lineNum);
              const isErrorLine = Boolean(currentError) && isActive && line.includes('raise IndexError');
              return (
                <div
                  key={lineNum}
                  className={`flex gap-3 border-l-[3px] px-4 py-0.5 whitespace-pre transition-colors ${
                    isErrorLine
                      ? 'border-rose-400 bg-rose-500/30 text-white'
                      : isActive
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
              实验提示
            </div>
            点击左侧任意增删改查按钮，右侧会自动定位到对应的方法代码；点击{' '}
            <strong className="text-rose-700">清空</strong> 后再执行出栈、出队、修改或查看操作，可以直观观察{' '}
            <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">IndexError</code> 异常分支的触发。
          </div>
        </div>
      </div>
    </div>
  );
};

export const StackQueueNote: React.FC = () => {
  return (
    <article className="space-y-10">
      {/* 笔记头部信息 */}
      <header className="border-b border-[#E8E2D9] pb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-[#EFEAE1] px-3 py-1 font-medium text-[#57534E]">
            CH.03 · 线性表
          </span>
          <span className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1 font-medium text-amber-800">
            数据结构与算法
          </span>
          <span className="text-[#8C837A]">交互式笔记 · 约 7 分钟阅读</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          栈与队列（增删改查全景）
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#645D57]">
          栈（Stack）与队列（Queue）都是操作受限的线性表：栈遵循{' '}
          <strong className="text-[#2C2825]">后进先出 (LIFO)</strong>，像一摞只能从最上面拿放的盘子；队列遵循{' '}
          <strong className="text-[#2C2825]">先进先出 (FIFO)</strong>，像在单行通道里排队买票。
        </p>
      </header>

      {/* 上半部分：核心思想与代码讲解 */}
      <section className="space-y-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              01 · 栈 Stack (LIFO)
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              所有操作集中在栈顶 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-xs">_items[-1]</code>：入栈 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-xs">push</code>、出栈 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-xs">pop</code>、修改 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-xs">update</code> 与查看 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-xs">seek</code> 均为 O(1)。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              02 · 队列 Queue (FIFO)
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              队尾 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-xs">rear</code> 负责入队，队头 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-xs">front</code> 负责出队；同时支持对队头与队尾分别进行 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-xs">update</code> 与 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-xs">seek</code>。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              03 · 空容器边界与 IndexError
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              当栈或队列为空时，执行删除、修改或查看都会先经过 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-xs">is_empty()</code> 校验，并主动抛出语义明确的 <code className="rounded bg-[#EFEAE1] px-1 font-mono text-xs">IndexError</code>。
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#2C2825]">
              <Code2 className="h-5 w-5 text-amber-700" />
              Python 核心骨架对比
            </h2>
            <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-xs text-[#645D57]">
              LIFO vs FIFO · 面向对象封装
            </span>
          </div>
          <pre className="overflow-x-auto rounded-xl bg-[#0F172A] p-4 font-mono text-[13px] leading-relaxed text-slate-200">
            <code>{ANNOTATED_COMPARISON_CODE}</code>
          </pre>
        </div>
      </section>

      {/* 下半部分：交互工作台 */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Sparkles className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
            交互式工作台实验室
          </h2>
        </div>
        <StackQueueSimulator />
      </section>
    </article>
  );
};
