import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Braces,
  Brain,
  CheckCircle2,
  Circle,
  Database,
  Layers,
  Lightbulb,
  Loader2,
  MessageSquare,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';

interface Chunk {
  id: string;
  title: string;
  tag: string;
  text: string;
  vector: number[];
}

const CHUNKS: Chunk[] = [
  {
    id: 'quicksort',
    title: '快速排序',
    tag: '算法 · 数据结构与算法',
    text: '快速排序采用分治策略，平均时间复杂度为 O(n log n)，最坏情况为 O(n²)，空间复杂度 O(log n)，且是不稳定排序。',
    vector: [0.96, 0.58, 0.04, 0.02, 0.02],
  },
  {
    id: 'complexity',
    title: '算法复杂度总览',
    tag: '算法 · 复杂度',
    text: '常见复杂度由低到高：O(1) < O(log n) < O(n) < O(n log n) < O(n²)。排序算法常通过空间换时间优化。',
    vector: [0.52, 0.96, 0.04, 0.02, 0.02],
  },
  {
    id: 'tcp',
    title: 'TCP 三次握手',
    tag: '计算机网络',
    text: 'TCP 通过 SYN → SYN-ACK → ACK 三次握手建立可靠连接，用于同步序列号并确认双方收发能力。',
    vector: [0.04, 0.08, 0.96, 0.02, 0.02],
  },
  {
    id: 'library',
    title: '图书馆开放时间',
    tag: '校园服务',
    text: '图书馆周一至周五 8:00–22:00 开放，周末 9:00–18:00 开放，节假日安排以官网通知为准。',
    vector: [0.02, 0.02, 0.02, 0.96, 0.82],
  },
  {
    id: 'studyroom',
    title: '自习室与机房',
    tag: '校园服务',
    text: '图书馆自习区周末同样开放，平时至 22:00，考试周会延长；机房需刷校园卡预约使用。',
    vector: [0.02, 0.02, 0.02, 0.8, 0.96],
  },
];

interface RagQuestion {
  id: string;
  label: string;
  text: string;
  vector: number[];
  ragAnswer: string;
  rawAnswer: string;
  rawNote: string;
}

const QUESTIONS: RagQuestion[] = [
  {
    id: 'quicksort-time',
    label: '算法课程',
    text: '快速排序的平均时间复杂度是多少？',
    vector: [0.95, 0.72, 0.02, 0.01, 0.01],
    ragAnswer:
      '快速排序采用分治策略，平均时间复杂度为 O(n log n)，最坏情况为 O(n²)，且是不稳定排序 [1]。常见复杂度由低到高为 O(1) < O(log n) < O(n) < O(n log n) < O(n²) [2]。',
    rawAnswer:
      '快速排序的平均时间复杂度是 O(n)，因为它每一层只需要扫描一次数组，所以非常快。',
    rawNote: '幻觉：把 O(n log n) 错说成 O(n)，且“每层只扫描一次”的解释也不成立。',
  },
  {
    id: 'library-weekend',
    label: '校园服务',
    text: '图书馆周末几点关门？',
    vector: [0.01, 0.01, 0.02, 0.94, 0.8],
    ragAnswer:
      '图书馆周末开放时间为 9:00–18:00，因此周末 18:00 关门 [1]。图书馆自习区周末同样开放，考试周还会延长 [2]。',
    rawAnswer:
      '图书馆周末 24 小时开放，随时都可以去自习，不需要担心闭馆时间。',
    rawNote: '幻觉：知识库明确写着周末 9:00–18:00，模型却编造出“24 小时开放”。',
  },
];

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return Math.max(0, Math.min(1, dot / (Math.sqrt(normA) * Math.sqrt(normB))));
}

const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

const RAG_STEPS = [
  '用户问题转化为查询向量',
  '计算余弦相似度并选出 Top-2 切片',
  '把 Top-2 片段拼接进增强 Prompt',
  'LLM 依据资料生成带引用答案',
];

const RAW_STEPS = ['问题直接发送给 LLM', '模型调用参数记忆作答', '输出结果（可能编造事实）'];

export const RagLab: React.FC = () => {
  const [mode, setMode] = useState<'rag' | 'raw'>('rag');
  const [questionId, setQuestionId] = useState<string>(QUESTIONS[0].id);
  const [stage, setStage] = useState<number>(-1);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const runRef = useRef(0);

  const question = useMemo(
    () => QUESTIONS.find((item) => item.id === questionId) ?? QUESTIONS[0],
    [questionId]
  );

  const ranked = useMemo(() => {
    return CHUNKS.map((chunk) => ({
      chunk,
      score: cosineSimilarity(question.vector, chunk.vector),
    })).sort((a, b) => b.score - a.score);
  }, [question]);

  const scoreMap = useMemo(() => {
    const map = new Map<string, number>();
    ranked.forEach((item) => map.set(item.chunk.id, item.score));
    return map;
  }, [ranked]);

  const rankMap = useMemo(() => {
    const map = new Map<string, number>();
    ranked.forEach((item, index) => map.set(item.chunk.id, index + 1));
    return map;
  }, [ranked]);

  const topTwo = ranked.slice(0, 2);
  const steps = mode === 'rag' ? RAG_STEPS : RAW_STEPS;
  const lastIndex = steps.length - 1;

  const showSimilarity = mode === 'rag' && stage >= 1;
  const showPrompt = mode === 'rag' && stage >= 2;
  const showAnswer = stage >= lastIndex;

  const contextPrompt = useMemo(() => {
    const [first, second] = topTwo;
    return `你是一个严格依据资料回答的助手。请只使用下列参考资料作答，并在引用处标注 [编号]。\n\n【参考资料】\n[1] ${first.chunk.title}：${first.chunk.text}\n[2] ${second.chunk.title}：${second.chunk.text}\n\n【用户问题】\n${question.text}`;
  }, [question.text, topTwo]);

  useEffect(
    () => () => {
      runRef.current += 1;
    },
    []
  );

  const reset = () => {
    runRef.current += 1;
    setStage(-1);
    setIsRunning(false);
  };

  const changeMode = (next: 'rag' | 'raw') => {
    reset();
    setMode(next);
  };

  const changeQuestion = (id: string) => {
    reset();
    setQuestionId(id);
  };

  const run = async () => {
    if (isRunning) return;
    const id = runRef.current + 1;
    runRef.current = id;
    const stale = () => runRef.current !== id;

    setIsRunning(true);
    setStage(-1);

    for (let i = 0; i < steps.length; i += 1) {
      await sleep(i === 0 ? 420 : 780);
      if (stale()) return;
      setStage(i);
    }

    if (stale()) return;
    setIsRunning(false);
  };

  const stepStatus = (index: number): 'pending' | 'active' | 'done' => {
    if (stage < 0) return 'pending';
    if (index < stage) return 'done';
    if (index === stage) return isRunning ? 'active' : 'done';
    return 'pending';
  };

  return (
    <div className="space-y-4">
      {/* 模式切换与问题选择 */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => changeMode('raw')}
            disabled={isRunning}
            className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
              mode === 'raw'
                ? 'border-rose-400 bg-rose-50 ring-2 ring-rose-300/50'
                : 'border-[#E2DBD0] bg-white hover:bg-[#F8F7F4]'
            }`}
          >
            <Brain className={`mt-0.5 h-5 w-5 shrink-0 ${mode === 'raw' ? 'text-rose-600' : 'text-[#A8A29A]'}`} />
            <span>
              <span className="block text-sm font-bold text-[#2C2825]">纯 LLM 裸答模式</span>
              <span className="mt-0.5 block text-sm leading-snug text-[#78716C]">
                只依赖训练参数 · 易编造幻觉
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => changeMode('rag')}
            disabled={isRunning}
            className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
              mode === 'rag'
                ? 'border-emerald-400 bg-emerald-50 ring-2 ring-emerald-300/50'
                : 'border-[#E2DBD0] bg-white hover:bg-[#F8F7F4]'
            }`}
          >
            <BookOpen className={`mt-0.5 h-5 w-5 shrink-0 ${mode === 'rag' ? 'text-emerald-700' : 'text-[#A8A29A]'}`} />
            <span>
              <span className="block text-sm font-bold text-[#2C2825]">RAG 检索增强模式</span>
              <span className="mt-0.5 block text-sm leading-snug text-[#78716C]">
                先检索知识库 · 严格依据资料作答
              </span>
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEAE1] pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#78716C]">用户提问：</span>
            {QUESTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => changeQuestion(item.id)}
                disabled={isRunning}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  questionId === item.id
                    ? 'bg-[#2C2825] text-[#FAF8F5]'
                    : 'border border-[#D8D0C5] bg-white text-[#57534E] hover:bg-[#F3EFE8]'
                }`}
              >
                {item.label} · {item.text}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={run}
              disabled={isRunning}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isRunning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
              执行检索与回答
            </button>
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-1 rounded-lg bg-[#F3EFE8] px-2.5 py-1.5 text-xs font-semibold text-[#3F3A36] transition hover:bg-[#E7E0D5]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              重置
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* 左：知识库切片与相似度 */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#EFEAE1] pb-2.5">
            <span className="flex items-center gap-2 text-sm font-bold text-[#2C2825]">
              <BookOpen className="h-4 w-4 text-amber-700" />
              微型本地知识库（5 条切片）
            </span>
            <span className="rounded bg-[#F3EFE8] px-2 py-0.5 font-mono text-xs text-[#57534E]">
              {mode === 'rag' ? 'Top-2 检索' : '未启用检索'}
            </span>
          </div>

          {mode === 'raw' && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-2.5 text-sm leading-relaxed text-rose-700">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              裸答模式不会读取知识库，模型只能凭训练参数回答，因此更容易出现幻觉。
            </div>
          )}

          <div className="space-y-2.5">
            {CHUNKS.map((chunk) => {
              const score = scoreMap.get(chunk.id) ?? 0;
              const rank = rankMap.get(chunk.id) ?? 0;
              const isTop = showSimilarity && rank <= 2;
              const percent = Math.round(score * 1000) / 10;

              return (
                <div
                  key={chunk.id}
                  className={`rounded-xl border p-3 transition-all duration-300 ${
                    isTop
                      ? 'border-amber-400 bg-amber-50/70 ring-2 ring-amber-300/60'
                      : mode === 'raw'
                        ? 'border-[#E2DBD0] bg-white opacity-60'
                        : 'border-[#E2DBD0] bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs text-[#A8A29A]">#{chunk.id}</span>
                        <span className="text-sm font-bold text-[#2C2825]">{chunk.title}</span>
                        <span className="rounded bg-[#F3EFE8] px-1.5 py-0.5 text-xs text-[#78716C]">
                          {chunk.tag}
                        </span>
                      </div>
                      <p className="mt-1 text-[15px] leading-relaxed text-[#57534E]">{chunk.text}</p>
                    </div>
                    {isTop && (
                      <span className="shrink-0 rounded bg-amber-500 px-1.5 py-0.5 font-mono text-xs font-bold text-white">
                        Top-{rank}
                      </span>
                    )}
                  </div>

                  {showSimilarity ? (
                    <div className="mt-2 flex items-center gap-2">
                      <span className="w-16 shrink-0 font-mono text-xs text-[#8C837A]">余弦相似度</span>
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#E8E2D9]">
                        <div
                          style={{ width: `${Math.max(percent, 1)}%` }}
                          className={`h-full rounded-full transition-all duration-500 ${
                            isTop ? 'bg-gradient-to-r from-amber-400 to-amber-600' : 'bg-blue-400'
                          }`}
                        />
                      </div>
                      <span
                        className={`w-12 shrink-0 text-right font-mono text-xs font-bold ${
                          isTop ? 'text-amber-800' : 'text-[#78716C]'
                        }`}
                      >
                        {percent.toFixed(1)}%
                      </span>
                    </div>
                  ) : (
                    <div className="mt-2 font-mono text-xs text-[#C4BDB3]">
                      {mode === 'raw' ? '— 未参与检索 —' : '点击执行后计算相似度'}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="rounded-xl bg-[#F8F7F4] p-3 text-sm leading-relaxed text-[#57534E]">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#2C2825]">
              <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
              为什么不是关键词搜索
            </div>
            问句里没有出现“O(n log n)”，但 Embedding 仍能把“时间复杂度”与快速排序切片拉近——
            这就是<strong>语义检索</strong>相比 Ctrl+F 的优势。
          </div>
        </div>

        {/* 右：流水线、增强 Prompt 与回答 */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#EFEAE1] pb-2.5">
            <span className="flex items-center gap-2 text-sm font-bold text-[#2C2825]">
              <Sparkles className="h-4 w-4 text-amber-700" />
              执行流水线
            </span>
            <span
              className={`rounded px-2 py-0.5 font-mono text-sm font-bold ${
                mode === 'rag' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
              }`}
            >
              {mode === 'rag' ? 'RAG' : 'RAW'}
            </span>
          </div>

          <div className="space-y-1.5">
            {steps.map((label, index) => {
              const status = stepStatus(index);
              return (
                <div
                  key={label}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                    status === 'active'
                      ? 'border-amber-400 bg-amber-50 text-amber-900'
                      : status === 'done'
                        ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800'
                        : 'border-[#EFEAE1] bg-[#F8F7F4] text-[#8C837A]'
                  }`}
                >
                  {status === 'done' && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
                  {status === 'active' && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-amber-600" />}
                  {status === 'pending' && <Circle className="h-4 w-4 shrink-0 text-[#C4BDB3]" />}
                  <span className="font-semibold">{index + 1}.</span>
                  <span>{label}</span>
                </div>
              );
            })}
          </div>

          {stage >= 0 && (
            <div className="rounded-xl border border-[#EFEAE1] bg-[#F8F7F4] p-3">
              <div className="mb-1 flex items-center gap-1.5 text-sm font-bold text-[#2C2825]">
                <Layers className="h-3.5 w-3.5 text-blue-600" />
                查询向量（Query Embedding）
              </div>
              <div className="flex flex-wrap gap-1 font-mono text-xs">
                {question.vector.map((value, index) => (
                  <span key={index} className="rounded bg-white px-1.5 py-0.5 text-[#57534E]">
                    {value.toFixed(2)}
                  </span>
                ))}
              </div>
            </div>
          )}

          {showPrompt && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
              <div className="mb-1 flex items-center gap-1.5 text-sm font-bold text-emerald-800">
                <Braces className="h-3.5 w-3.5" />
                增强 Prompt（参考资料 + 问题）
              </div>
              <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-white p-2.5 font-mono text-[10.5px] leading-relaxed text-[#3F3A36]">
                {contextPrompt}
              </pre>
            </div>
          )}

          {mode === 'raw' && stage >= 0 && !showAnswer && (
            <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3 text-sm leading-relaxed text-rose-700">
              没有检索、没有参考资料，模型只能依赖训练时的参数记忆，事实性无法保证。
            </div>
          )}

          {showAnswer && (
            <div className="flex flex-col rounded-xl border border-[#EFEAE1] bg-[#F8F7F4] p-3">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-sm font-bold text-[#2C2825]">
                  <MessageSquare className="h-3.5 w-3.5 text-amber-700" />
                  最终回答
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-xs font-bold ${
                    mode === 'rag' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {mode === 'rag' ? '有据可查' : '疑似幻觉'}
                </span>
              </div>

              <p className="rounded-lg bg-white p-3 text-sm leading-relaxed text-[#3F3A36]">
                {mode === 'rag' ? question.ragAnswer : question.rawAnswer}
              </p>

              {mode === 'rag' ? (
                <div className="mt-2 rounded-lg bg-[#FDFBF7] p-2 text-sm leading-relaxed text-[#78716C]">
                  <div className="mb-0.5 font-bold text-[#57534E]">引用来源</div>
                  <div>[1] {topTwo[0].chunk.title}</div>
                  <div>[2] {topTwo[1].chunk.title}</div>
                </div>
              ) : (
                <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-rose-200 bg-rose-50 p-2 text-sm leading-relaxed text-rose-700">
                  <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                  {question.rawNote}
                </div>
              )}
            </div>
          )}

          <div className="rounded-xl bg-[#F8F7F4] p-3 text-sm leading-relaxed text-[#57534E]">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#2C2825]">
              <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
              核心差别
            </div>
            RAG 把“记忆题”变成了<strong>开卷考试</strong>：先查资料，再作答，并给出引用，幻觉自然被压制。
          </div>
        </div>
      </div>
    </div>
  );
};

export const RagPrincipleNote: React.FC = () => {
  return (
    <article className="space-y-10">
      {/* 笔记头部信息 */}
      <header className="border-b border-[#E8E2D9] pb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-[#EFEAE1] px-3 py-1 font-medium text-[#57534E]">
            AI.05 · 知识库架构
          </span>
          <span className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1 font-medium text-amber-800">
            AI原理
          </span>
          <span className="text-[#8C837A]">交互式笔记 · 约 10 分钟阅读</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          RAG 检索增强生成：给大模型外挂“实时专业知识库”
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#645D57]">
          RAG 让模型先<strong>检索</strong>、再<strong>生成</strong>：把私有文档切块入库，提问时召回最相关的片段注入
          Prompt，让模型<strong>开卷作答</strong>并给出引用，从而缓解知识过期与幻觉问题。
        </p>
      </header>

      {/* 上半部分：核心概念精讲 */}
      <section className="space-y-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Lightbulb className="h-4 w-4" />
              01 · 为什么需要 RAG
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              纯大模型有三大痛点：<strong>知识截止过期</strong>、<strong>不懂私有文档</strong>（如个人笔记 / 学校课件）、
              以及<strong>一本正经胡说八道（幻觉 Hallucination）</strong>。RAG 通过外挂可更新的知识库，
              让回答<strong>有据可依</strong>。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Layers className="h-4 w-4" />
              02 · Embedding 与语义检索
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              传统关键词搜索（Ctrl+F）只能匹配字面；<strong>Embedding 模型</strong>把每段话变成高维空间中的
              <strong>数字向量</strong>，意思相近的句子在空间中距离更近，再用
              <strong>余弦相似度 Cosine Similarity</strong> 计算相关程度。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Database className="h-4 w-4" />
              03 · 离线建库阶段
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              <strong>原始文档（PDF / Markdown）</strong> →{' '}
              <strong>Chunking（文本分块切片）</strong> → <strong>Embedding 向量化</strong> →{' '}
              <strong>存入向量数据库（Vector DB）</strong>。切片要保留语义完整，并记录来源元数据。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Search className="h-4 w-4" />
              04 · 在线问答阶段
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              <strong>用户提问向量化</strong> → <strong>向量库检索 Top-K 最相关片段</strong> →{' '}
              <strong>拼接为增强 Prompt（参考资料 + 问题）</strong> →{' '}
              <strong>LLM 严格依据资料生成答案</strong>，并标注引用来源。
            </p>
          </div>
        </div>

        {/* SVG 全链路架构插画 */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#2C2825]">RAG 双阶段全链路架构</h2>
            <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-xs text-[#645D57]">
              离线建库 → 在线检索 → 增强生成
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl bg-[#FAF8F5] p-3">
            <svg
              viewBox="0 0 900 340"
              className="mx-auto w-full max-w-[900px] min-w-[760px]"
              role="img"
              aria-label="RAG 离线建库与在线问答双阶段流水线"
            >
              <defs>
                <marker
                  id="rag-arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#78716C" />
                </marker>
                <marker
                  id="rag-dash"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#D97706" />
                </marker>
              </defs>

              {/* 上：离线建库 */}
              <text x="20" y="28" fill="#92400E" fontSize="13" fontWeight="700">
                ① 离线建库阶段（Offline Indexing）
              </text>

              <rect x="20" y="44" width="160" height="66" rx="12" fill="#FFFFFF" stroke="#D8D0C5" strokeWidth="2" />
              <text x="100" y="70" textAnchor="middle" fill="#2C2825" fontSize="13" fontWeight="700">
                原始文档
              </text>
              <text x="100" y="89" textAnchor="middle" fill="#8C837A" fontSize="12">
                PDF / Markdown
              </text>

              <line x1="180" y1="77" x2="206" y2="77" stroke="#78716C" strokeWidth="2" markerEnd="url(#rag-arrow)" />

              <rect x="210" y="44" width="150" height="66" rx="12" fill="#FFFBEB" stroke="#FCD34D" strokeWidth="2" />
              <text x="285" y="70" textAnchor="middle" fill="#92400E" fontSize="13" fontWeight="700">
                Chunking
              </text>
              <text x="285" y="89" textAnchor="middle" fill="#B45309" fontSize="12">
                文本分块切片
              </text>

              <line x1="360" y1="77" x2="386" y2="77" stroke="#78716C" strokeWidth="2" markerEnd="url(#rag-arrow)" />

              <rect x="390" y="44" width="150" height="66" rx="12" fill="#F5F3FF" stroke="#C4B5FD" strokeWidth="2" />
              <text x="465" y="70" textAnchor="middle" fill="#5B21B6" fontSize="13" fontWeight="700">
                Embedding
              </text>
              <text x="465" y="89" textAnchor="middle" fill="#7C3AED" fontSize="12">
                向量化
              </text>

              <line x1="540" y1="77" x2="566" y2="77" stroke="#78716C" strokeWidth="2" markerEnd="url(#rag-arrow)" />

              <rect x="570" y="40" width="160" height="74" rx="14" fill="#ECFDF5" stroke="#6EE7B7" strokeWidth="2" />
              <ellipse cx="650" cy="52" rx="60" ry="8" fill="#D1FAE5" stroke="#6EE7B7" strokeWidth="1.5" />
              <text x="650" y="82" textAnchor="middle" fill="#065F46" fontSize="13" fontWeight="700">
                Vector DB
              </text>
              <text x="650" y="100" textAnchor="middle" fill="#059669" fontSize="12">
                向量数据库
              </text>

              {/* 上下连接 */}
              <path
                d="M 650 116 C 650 168 431 168 431 224"
                fill="none"
                stroke="#D97706"
                strokeWidth="2"
                strokeDasharray="6 4"
                markerEnd="url(#rag-dash)"
              />
              <rect x="470" y="156" width="160" height="24" rx="12" fill="#FFFBEB" stroke="#F59E0B" strokeWidth="1.2" />
              <text x="550" y="172" textAnchor="middle" fill="#B45309" fontSize="11.5" fontWeight="700">
                提供候选切片
              </text>

              {/* 下：在线问答 */}
              <text x="20" y="212" fill="#1E40AF" fontSize="13" fontWeight="700">
                ② 在线问答阶段（Online Retrieval &amp; Generation）
              </text>

              <rect x="20" y="230" width="150" height="66" rx="12" fill="#FFFFFF" stroke="#D8D0C5" strokeWidth="2" />
              <text x="95" y="256" textAnchor="middle" fill="#2C2825" fontSize="13" fontWeight="700">
                用户提问
              </text>
              <text x="95" y="275" textAnchor="middle" fill="#8C837A" fontSize="12">
                Query
              </text>

              <line x1="170" y1="263" x2="184" y2="263" stroke="#78716C" strokeWidth="2" markerEnd="url(#rag-arrow)" />

              <rect x="188" y="230" width="150" height="66" rx="12" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="2" />
              <text x="263" y="256" textAnchor="middle" fill="#1E40AF" fontSize="13" fontWeight="700">
                查询向量化
              </text>
              <text x="263" y="275" textAnchor="middle" fill="#3B82F6" fontSize="12">
                Query Embedding
              </text>

              <line x1="338" y1="263" x2="352" y2="263" stroke="#78716C" strokeWidth="2" markerEnd="url(#rag-arrow)" />

              <rect x="356" y="230" width="150" height="66" rx="12" fill="#FFFBEB" stroke="#FCD34D" strokeWidth="2" />
              <text x="431" y="256" textAnchor="middle" fill="#92400E" fontSize="13" fontWeight="700">
                检索 Top-K
              </text>
              <text x="431" y="275" textAnchor="middle" fill="#B45309" fontSize="12">
                相似度排序
              </text>

              <line x1="506" y1="263" x2="520" y2="263" stroke="#78716C" strokeWidth="2" markerEnd="url(#rag-arrow)" />

              <rect x="524" y="230" width="150" height="66" rx="12" fill="#F5F3FF" stroke="#C4B5FD" strokeWidth="2" />
              <text x="599" y="256" textAnchor="middle" fill="#5B21B6" fontSize="13" fontWeight="700">
                增强 Prompt
              </text>
              <text x="599" y="275" textAnchor="middle" fill="#7C3AED" fontSize="12">
                资料 + 问题
              </text>

              <line x1="674" y1="263" x2="688" y2="263" stroke="#78716C" strokeWidth="2" markerEnd="url(#rag-arrow)" />

              <rect x="692" y="230" width="150" height="66" rx="12" fill="#ECFDF5" stroke="#6EE7B7" strokeWidth="2" />
              <text x="767" y="256" textAnchor="middle" fill="#065F46" fontSize="13" fontWeight="700">
                LLM 带引用作答
              </text>
              <text x="767" y="275" textAnchor="middle" fill="#059669" fontSize="12">
                严格依据资料
              </text>

              {/* 引用说明 */}
              <rect x="620" y="306" width="222" height="22" rx="11" fill="#ECFDF5" stroke="#6EE7B7" strokeWidth="1" />
              <text x="731" y="321" textAnchor="middle" fill="#047857" fontSize="11.5" fontWeight="700">
                输出示例：平均复杂度为 O(n log n) [1]
              </text>
            </svg>
          </div>
        </div>
      </section>

      {/* 下半部分：RAG 向量检索与幻觉抑制模拟器 */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Sparkles className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
            RAG 向量检索与幻觉抑制模拟器
          </h2>
        </div>
        <RagLab />
      </section>
    </article>
  );
};
