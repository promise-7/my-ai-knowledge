import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Braces,
  CheckCircle2,
  Circle,
  Code2,
  Gauge,
  Globe,
  KeyRound,
  Layers,
  Lightbulb,
  Loader2,
  RotateCcw,
  Send,
  Server,
  ShieldAlert,
  Sparkles,
  Terminal,
  WifiOff,
  XCircle,
} from 'lucide-react';
import ClaudeColor from '@lobehub/icons/es/Claude/components/Color.js';
import OpenAIMono from '@lobehub/icons/es/OpenAI/components/Mono.js';

type ModelId = 'deepseek-v4-flash' | 'Qwen3.8-27B';
type ApiFormat = 'openai' | 'anthropic';

const MODELS: Array<{ id: ModelId; label: string; note: string }> = [
  { id: 'deepseek-v4-flash', label: 'deepseek-v4-flash', note: '低延迟 · 通用对话' },
  { id: 'Qwen3.8-27B', label: 'Qwen3.8-27B', note: '27B 参数 · 复杂推理' },
];

type CodeTab = 'json' | 'requests' | 'sdk';
type Phase = 'idle' | 'auth' | 'sending' | 'headers' | 'streaming' | 'done' | 'error';
type ErrorKey = '401' | '429' | 'network';

const ERROR_CASES: Array<{
  key: ErrorKey;
  status: string;
  title: string;
  reason: string;
  solution: string;
}> = [
  {
    key: '401',
    status: '401',
    title: 'API Key 错误',
    reason: '未携带 Authorization、Key 拼写错误或已过期。',
    solution: '检查 Key 是否完整粘贴、是否带 Bearer 前缀，必要时在控制台重新生成。',
  },
  {
    key: '429',
    status: '429',
    title: '频率 / 额度超限',
    reason: '短时间内请求过多或账户额度耗尽，被限流。',
    solution: '降低并发与请求频率，加入指数退避重试，或申请更高配额。',
  },
  {
    key: 'network',
    status: 'ERR',
    title: '代理网络阻断',
    reason: 'ConnectionError：本地代理端口错误或 TUN 模式拦截了 TLS 连接。',
    solution: '核对 HTTPS_PROXY 端口，切换代理模式或暂时关闭 TUN 后重试。',
  },
];

const CODE_TOKEN_RE =
  /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(#.*)|\b(true|false|null|None|True|False|def|import|from|return|if|else|elif|with|as|and|or|not|for|in|print)\b|\b(\d+(?:\.\d+)?)\b/g;

function highlightCode(code: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const re = new RegExp(CODE_TOKEN_RE.source, 'g');
  let last = 0;
  let key = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(code)) !== null) {
    const full = match[0];
    if (match.index > last) {
      nodes.push(<span key={key++}>{code.slice(last, match.index)}</span>);
    }
    const [, str, comment, keyword, num] = match;
    let cls = 'text-slate-200';
    if (str) cls = 'text-emerald-300';
    else if (comment) cls = 'text-slate-500 italic';
    else if (keyword) cls = 'text-violet-300';
    else if (num) cls = 'text-amber-300';
    nodes.push(
      <span key={key++} className={cls}>
        {full}
      </span>
    );
    last = match.index + full.length;
  }
  if (last < code.length) {
    nodes.push(<span key={key++}>{code.slice(last)}</span>);
  }
  return nodes;
}

function splitIntoChunks(text: string, size = 6): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < text.length; i += size) {
    chunks.push(text.slice(i, i + size));
  }
  return chunks;
}

const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

export const ApiRequestLab: React.FC = () => {
  const [model, setModel] = useState<ModelId>('deepseek-v4-flash');
  const [apiFormat, setApiFormat] = useState<ApiFormat>('openai');
  const [stream, setStream] = useState<boolean>(true);
  const [question, setQuestion] = useState<string>('云端 GPU 是如何把大模型推理结果传回本地的？');
  const [tab, setTab] = useState<CodeTab>('json');

  const [phase, setPhase] = useState<Phase>('idle');
  const [statusCode, setStatusCode] = useState<number | null>(null);
  const [failedStep, setFailedStep] = useState<number | null>(null);
  const [response, setResponse] = useState<string>('');
  const [logs, setLogs] = useState<string[]>([]);
  const runRef = useRef(0);

  const effectiveQuestion = question.trim() || '请用一句话介绍你自己。';
  const isRunning = phase === 'auth' || phase === 'sending' || phase === 'headers' || phase === 'streaming';

  const bodyObject = useMemo(() => {
    if (apiFormat === 'openai') {
      return {
        model,
        messages: [
          { role: 'system', content: '你是一个严谨、乐于助人的 AI 助手。' },
          { role: 'user', content: effectiveQuestion },
        ],
        stream,
        temperature: 0.7,
      };
    }
    return {
      model,
      system: '你是一个严谨、乐于助人的 AI 助手。',
      messages: [
        { role: 'user', content: effectiveQuestion },
      ],
      stream,
      max_tokens: 2048,
    };
  }, [model, effectiveQuestion, stream, apiFormat]);

  const endpointPath = apiFormat === 'openai' ? '/v1/chat/completions' : '/v1/messages';

  const prettyBody = useMemo(() => JSON.stringify(bodyObject, null, 2), [bodyObject]);

  const jsonCode = prettyBody;

  const requestsCode = useMemo(() => {
    if (apiFormat === 'openai') {
      const tail = stream
        ? `for line in resp.iter_lines():
    if line:
        print(line.decode("utf-8"))`
        : `data = resp.json()
print(data["choices"][0]["message"]["content"])`;

      return `import requests

headers = {
    "Authorization": "Bearer sk-YOUR_API_KEY",
    "Content-Type": "application/json",
}

payload = ${prettyBody}

resp = requests.post(
    "https://api.example.com/v1/chat/completions",
    headers=headers,
    json=payload,
    timeout=60,${stream ? '\n    stream=True,' : ''}
)

resp.raise_for_status()
${tail}`;
    }

    const tail = stream
      ? `with resp:
    for line in resp.iter_lines():
        if line:
            print(line.decode("utf-8"))`
      : `data = resp.json()
print(data["content"][0]["text"])`;

    return `import requests

headers = {
    "x-api-key": "sk-ant-YOUR_API_KEY",
    "anthropic-version": "2023-06-01",
    "Content-Type": "application/json",
}

payload = ${prettyBody}

resp = requests.post(
    "https://api.anthropic.com/v1/messages",
    headers=headers,
    json=payload,
    timeout=60,${stream ? '\n    stream=True,' : ''}
)

resp.raise_for_status()
${tail}`;
  }, [prettyBody, stream, apiFormat]);

  const sdkCode = useMemo(() => {
    if (apiFormat === 'openai') {
      const tail = stream
        ? `for chunk in resp:
    delta = chunk.choices[0].delta.content
    if delta:
        print(delta, end="")`
        : `print(resp.choices[0].message.content)`;

      return `from openai import OpenAI

client = OpenAI(
    base_url="https://api.example.com/v1",
    api_key="sk-YOUR_API_KEY",
)

resp = client.chat.completions.create(
    model="${model}",
    messages=[
        {"role": "system", "content": "你是一个严谨、乐于助人的 AI 助手。"},
        {"role": "user", "content": ${JSON.stringify(effectiveQuestion)}},
    ],
    stream=${stream ? 'True' : 'False'},
)
${tail}`;
    }

    return `from anthropic import Anthropic

client = Anthropic(
    api_key="sk-ant-YOUR_API_KEY",
)

resp = client.messages.create(
    model="${model}",
    system="你是一个严谨、乐于助人的 AI 助手。",
    messages=[
        {"role": "user", "content": ${JSON.stringify(effectiveQuestion)}},
    ],
    max_tokens=2048,
    stream=${stream ? 'True' : 'False'},
)
${stream
  ? `for chunk in resp:
    if chunk.type == "content_block_delta" and chunk.delta.text:
        print(chunk.delta.text, end="")`
  : `print(resp.content[0].text)`}`;
  }, [effectiveQuestion, model, stream, apiFormat]);

  const answer = useMemo(
    () =>
      `你好！我是 ${model}，运行在云端 GPU 集群上。\n\n针对你的提问「${effectiveQuestion}」，这是一段通过 API 实时返回的模拟推理结果：服务器先完成 Token 切分与自注意力计算，再逐个 Token 采样生成回复，最后经 HTTPS 安全地传回本地客户端。`,
    [model, effectiveQuestion]
  );

  useEffect(
    () => () => {
      runRef.current += 1;
    },
    []
  );

  const pushLog = (line: string) => {
    setLogs((prev) => [...prev, line].slice(-80));
  };

  const resetLab = () => {
    runRef.current += 1;
    setPhase('idle');
    setStatusCode(null);
    setFailedStep(null);
    setResponse('');
    setLogs([]);
  };

  const runSequence = async (forcedError: ErrorKey | null) => {
    const id = runRef.current + 1;
    runRef.current = id;
    const stale = () => runRef.current !== id;

    setPhase('auth');
    setStatusCode(null);
    setFailedStep(null);
    setResponse('');
    setLogs([]);
    pushLog('→ 1. 校验 API Key 鉴权：Authorization: Bearer sk-***');

    await sleep(700);
    if (stale()) return;

    if (forcedError === '401') {
      setStatusCode(401);
      setFailedStep(0);
      pushLog('✗ 401 Unauthorized：API Key 无效或已过期');
      setPhase('error');
      return;
    }
    if (forcedError === 'network') {
      setStatusCode(null);
      setFailedStep(1);
      pushLog('✗ ConnectionError：无法建立 TLS 连接（代理 / TUN 阻断）');
      setPhase('error');
      return;
    }

    pushLog('✓ 鉴权通过');
    setPhase('sending');
    const logEndpoint = apiFormat === 'openai' ? '/v1/chat/completions' : '/v1/messages';
    pushLog(
      `→ 2. POST https://api.example.com${logEndpoint}（model=${model}, stream=${stream}）`
    );
    await sleep(650);
    if (stale()) return;

    if (forcedError === '429') {
      setStatusCode(429);
      setFailedStep(2);
      pushLog('✗ 429 Too Many Requests：触发频率 / 额度限制');
      setPhase('error');
      return;
    }

    setStatusCode(200);
    setFailedStep(null);
    setPhase('headers');
    pushLog('← 3. 服务器返回 HTTP 200 OK · 响应头已接收');
    await sleep(520);
    if (stale()) return;

    setPhase('streaming');
    if (stream) {
      const chunks = splitIntoChunks(answer);
      pushLog('← 4. 开始接收 SSE 流式数据包：');
      for (let i = 0; i < chunks.length; i += 1) {
        if (stale()) return;
        setResponse((prev) => prev + chunks[i]);
        pushLog(`data: ${JSON.stringify({ choices: [{ delta: { content: chunks[i] } }] })}`);
        await sleep(85);
      }
      if (stale()) return;
      pushLog('data: [DONE]');
    } else {
      pushLog('← 4. 等待完整 JSON 响应体（非流式）...');
      await sleep(850);
      if (stale()) return;
      setResponse(answer);
      pushLog('← 已解析 choices[0].message.content，一次性渲染完整回复');
    }

    if (stale()) return;
    setPhase('done');
    pushLog('✓ 本轮 API 调用完成');
  };

  const activeStep =
    phase === 'idle'
      ? -1
      : phase === 'auth'
        ? 0
        : phase === 'sending'
          ? 1
          : phase === 'headers'
            ? 2
            : phase === 'streaming'
              ? 3
              : phase === 'done'
                ? 4
                : -1;

  const stepState = (index: number): 'pending' | 'active' | 'done' | 'error' => {
    if (phase === 'error') {
      if (failedStep === null) return 'pending';
      if (index < failedStep) return 'done';
      if (index === failedStep) return 'error';
      return 'pending';
    }
    if (phase === 'idle') return 'pending';
    if (phase === 'done') return 'done';
    if (index < activeStep) return 'done';
    if (index === activeStep) return 'active';
    return 'pending';
  };

  const steps = [
    '校验 API Key 鉴权',
    '发送 JSON 数据包',
    '服务器返回 HTTP 200',
    stream ? 'SSE 流式逐块拼接（data: chunk）' : '一次性返回并解析完整 JSON',
  ];

  const currentCode = tab === 'json' ? jsonCode : tab === 'requests' ? requestsCode : sdkCode;

  return (
    <div className="space-y-4">
      {/* 顶部说明与快捷错误模拟 */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-bold text-[#2C2825]">模型接口请求构造与流式调试台</h3>
          <p className="text-sm text-[#78716C]">
            切换上方分类卡片的协议 → 调整左侧参数 → 中间代码实时更新 → 点击发送观察鉴权、传输、状态码与流式拼接全过程
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-xs font-semibold text-[#57534E]">
            {endpointPath}
          </span>
          <span
            className={`rounded-md px-2.5 py-1 font-mono text-xs font-bold ${
              statusCode === 200
                ? 'bg-emerald-100 text-emerald-800'
                : statusCode === null
                  ? 'bg-[#F3EFE8] text-[#57534E]'
                  : 'bg-rose-100 text-rose-700'
            }`}
          >
            {statusCode === null ? '— — —' : statusCode === 200 ? 'HTTP 200 OK' : `HTTP ${statusCode}`}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* 左侧：请求配置面板 */}
        <div className="flex flex-col gap-4 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-4">
          <div className="flex items-center gap-2 border-b border-[#EFEAE1] pb-2.5 text-sm font-bold text-[#2C2825]">
            <Code2 className="h-4 w-4 text-amber-700" />
            1. 请求配置
          </div>

          <div>
            <div className="mb-1.5 text-sm font-bold text-[#57534E]">Model Name（模型）</div>
            <div className="flex flex-col gap-1.5">
              {MODELS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setModel(item.id)}
                  disabled={isRunning}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    model === item.id
                      ? 'border-amber-400 bg-amber-50 ring-2 ring-amber-300/50'
                      : 'border-[#E2DBD0] bg-white hover:bg-[#F8F7F4]'
                  }`}
                >
                  <span>
                    <span className="block font-mono text-sm font-bold text-[#2C2825]">{item.label}</span>
                    <span className="block text-sm text-[#8C837A]">{item.note}</span>
                  </span>
                  {model === item.id && <CheckCircle2 className="h-4 w-4 text-amber-600" />}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-sm font-bold text-[#57534E]">stream（传输模式）</div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setStream(true)}
                disabled={isRunning}
                className={`rounded-xl border px-2 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  stream
                    ? 'border-emerald-400 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-300/50'
                    : 'border-[#E2DBD0] bg-white text-[#57534E] hover:bg-[#F8F7F4]'
                }`}
              >
                stream: true（流式）
              </button>
              <button
                type="button"
                onClick={() => setStream(false)}
                disabled={isRunning}
                className={`rounded-xl border px-2 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  !stream
                    ? 'border-blue-400 bg-blue-50 text-blue-800 ring-2 ring-blue-300/50'
                    : 'border-[#E2DBD0] bg-white text-[#57534E] hover:bg-[#F8F7F4]'
                }`}
              >
                stream: false（非流式）
              </button>
            </div>
          </div>

          {/* ── API 格式切换 ── */}
          <div>
            <div className="mb-1.5 text-sm font-bold text-[#57534E]">API 格式（协议规范）</div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setApiFormat('openai')}
                disabled={isRunning}
                className={`rounded-xl border px-2 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  apiFormat === 'openai'
                    ? 'border-amber-400 bg-amber-50 text-amber-900 ring-2 ring-amber-300/50'
                    : 'border-[#E2DBD0] bg-white text-[#57534E] hover:bg-[#F8F7F4]'
                }`}
              >
                OpenAI /v1/chat/completions
              </button>
              <button
                type="button"
                onClick={() => setApiFormat('anthropic')}
                disabled={isRunning}
                className={`rounded-xl border px-2 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  apiFormat === 'anthropic'
                    ? 'border-amber-400 bg-amber-50 text-amber-900 ring-2 ring-amber-300/50'
                    : 'border-[#E2DBD0] bg-white text-[#57534E] hover:bg-[#F8F7F4]'
                }`}
              >
                Anthropic /v1/messages
              </button>
            </div>
          </div>

          <div className="flex-1">
            <div className="mb-1.5 text-sm font-bold text-[#57534E]">User Message（提问内容）</div>
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={isRunning}
              rows={4}
              className="w-full resize-none rounded-xl border border-[#D8D0C5] bg-[#FDFBF7] px-3 py-2 text-sm leading-relaxed text-[#2C2825] outline-none transition focus:border-amber-600 focus:ring-2 focus:ring-amber-600/15 disabled:opacity-70"
              placeholder="输入你想发送给云端模型的问题..."
            />
          </div>

          <div className="rounded-xl bg-[#F8F7F4] p-3 text-sm leading-relaxed text-[#57534E]">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#2C2825]">
              <KeyRound className="h-3.5 w-3.5 text-amber-600" />
              API Key 安全提醒
            </div>
            密钥只应保存在服务端或环境变量中，<strong>严禁写进前端代码或提交到 Git 仓库</strong>。
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => runSequence(null)}
              disabled={isRunning}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isRunning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              发送 POST 请求
            </button>
            <button
              type="button"
              onClick={resetLab}
              className="inline-flex items-center gap-1 rounded-lg bg-[#F3EFE8] px-3 py-2 text-xs font-semibold text-[#3F3A36] transition hover:bg-[#E7E0D5]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              重置
            </button>
          </div>
        </div>

        {/* 中间：实时代码预览 */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-4">
          <div className="flex items-center justify-between border-b border-[#EFEAE1] pb-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#2C2825]">
              <Terminal className="h-4 w-4 text-amber-700" />
              2. 实时代码预览
            </div>
            <span className="rounded bg-[#F3EFE8] px-2 py-0.5 font-mono text-xs text-[#57534E]">
              随参数实时更新
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setTab('json')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                tab === 'json' ? 'bg-[#2C2825] text-[#FAF8F5]' : 'bg-[#F3EFE8] text-[#57534E] hover:bg-[#E7E0D5]'
              }`}
            >
              <Braces className="h-3.5 w-3.5" />
              JSON 请求体
            </button>
            <button
              type="button"
              onClick={() => setTab('requests')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                tab === 'requests' ? 'bg-[#2C2825] text-[#FAF8F5]' : 'bg-[#F3EFE8] text-[#57534E] hover:bg-[#E7E0D5]'
              }`}
            >
              requests
            </button>
            <button
              type="button"
              onClick={() => setTab('sdk')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                tab === 'sdk' ? 'bg-[#2C2825] text-[#FAF8F5]' : 'bg-[#F3EFE8] text-[#57534E] hover:bg-[#E7E0D5]'
              }`}
            >
              {apiFormat === 'openai' ? 'openai SDK' : 'anthropic SDK'}
            </button>
          </div>

          <pre className="flex-1 overflow-auto rounded-xl bg-[#0F172A] p-4 font-mono text-[12px] leading-relaxed text-slate-200">
            <code>{highlightCode(currentCode)}</code>
          </pre>

          <div className="rounded-xl bg-[#F8F7F4] p-3 text-sm leading-relaxed text-[#57534E]">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#2C2825]">
              <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
              观察要点
            </div>
            <strong>stream</strong> 开关与<strong>API 格式</strong>共同决定请求体结构；切换至 Anthropic 格式时可对比 <strong>system</strong> 字段独立与 <strong>thinking</strong> 块的差异。
          </div>
        </div>

        {/* 右侧：执行轨迹与响应 */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-4">
          <div className="flex items-center gap-2 border-b border-[#EFEAE1] pb-2.5 text-sm font-bold text-[#2C2825]">
            <Server className="h-4 w-4 text-amber-700" />
            3. 执行轨迹与响应
          </div>

          <div className="space-y-1.5">
            {steps.map((label, index) => {
              const state = stepState(index);
              return (
                <div
                  key={label}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                    state === 'active'
                      ? 'border-amber-400 bg-amber-50 text-amber-900'
                      : state === 'done'
                        ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800'
                        : state === 'error'
                          ? 'border-rose-300 bg-rose-50 text-rose-700'
                          : 'border-[#EFEAE1] bg-[#F8F7F4] text-[#8C837A]'
                  }`}
                >
                  {state === 'done' && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
                  {state === 'active' && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-amber-600" />}
                  {state === 'error' && <XCircle className="h-4 w-4 shrink-0 text-rose-600" />}
                  {state === 'pending' && <Circle className="h-4 w-4 shrink-0 text-[#C4BDB3]" />}
                  <span className="font-semibold">{index + 1}.</span>
                  <span>{label}</span>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl bg-[#0F172A] p-3 font-mono text-sm leading-relaxed text-slate-300">
            <div className="mb-1 flex items-center gap-1.5 text-slate-400">
              <Globe className="h-3 w-3" />
              network log
            </div>
            {logs.length === 0 ? (
              <div className="text-slate-500">等待发送请求...</div>
            ) : (
              <div className="max-h-32 space-y-0.5 overflow-y-auto">
                {logs.map((line, idx) => (
                  <div
                    key={idx}
                    className={
                      line.startsWith('✗')
                        ? 'whitespace-pre-wrap break-all text-rose-300'
                        : line.startsWith('✓')
                          ? 'whitespace-pre-wrap break-all text-emerald-300'
                          : 'whitespace-pre-wrap break-all text-slate-300'
                    }
                  >
                    {line}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex min-h-[86px] flex-col rounded-xl border border-[#EFEAE1] bg-[#F8F7F4] p-3">
            <div className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-[#78716C]">
              <Sparkles className="h-3 w-3 text-amber-600" />
              {apiFormat === 'openai'
                ? stream
                  ? 'SSE 流式响应 (choices[0].delta)'
                  : '完整响应 (choices[0].message)'
                : stream
                  ? 'SSE 流式响应 (content_block_delta.text)'
                  : '完整响应 (content[0].text)'}
            </div>
            {phase === 'error' ? (
              <div className="text-sm leading-relaxed text-rose-700">
                {failedStep === 0 && '鉴权失败：请检查 API Key 是否正确有效。'}
                {failedStep === 2 && '请求被限流：请降低频率或稍后重试。'}
                {failedStep === 1 && '网络连接失败：请检查代理 / TUN 配置。'}
              </div>
            ) : response ? (
              <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-[#2C2825]">
                {response}
                {phase === 'streaming' && (
                  <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-amber-600 align-middle" />
                )}
              </p>
            ) : (
              <p className="text-sm text-[#A8A29A]">
                {phase === 'idle' ? '点击“发送 POST 请求”后在此查看云端返回内容。' : '正在等待响应...'}
              </p>
            )}
          </div>

          <div className="border-t border-[#EFEAE1] pt-2">
            <div className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[#2C2825]">
              <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
              一键模拟常见错误
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3 lg:grid-cols-1">
              {ERROR_CASES.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => runSequence(item.key)}
                  disabled={isRunning}
                  className="group flex items-start gap-2 rounded-lg border border-[#E2DBD0] bg-white px-2.5 py-1.5 text-left transition hover:border-rose-300 hover:bg-rose-50/60 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {item.key === '401' && <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />}
                  {item.key === '429' && <Gauge className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />}
                  {item.key === 'network' && <WifiOff className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />}
                  <span>
                    <span className="block text-sm font-bold text-[#3F3A36]">
                      {item.status} · {item.title}
                    </span>
                    <span className="mt-0.5 block text-sm leading-snug text-[#8C837A]">
                      {item.reason}
                    </span>
                    <span className="mt-0.5 block text-sm leading-snug text-emerald-700">
                      解决：{item.solution}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ApiPrincipleNote: React.FC = () => {
  return (
    <article className="space-y-10">
      {/* 笔记头部信息 */}
      <header className="border-b border-[#E8E2D9] pb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-[#EFEAE1] px-3 py-1 font-medium text-[#57534E]">
            AI.02 · 工程通信原理
          </span>
          <span className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1 font-medium text-amber-800">
            AI原理
          </span>
          <span className="text-[#8C837A]">交互式笔记 · 约 12 分钟阅读</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          API 接口协议：本地程序如何远程调用云端算力
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#645D57]">
          本地电脑无需下载几十 GB 的模型权重，只要按协议构造一个 <strong>HTTPS POST</strong> 请求，把文本送到云端，
          就能借用远端 <strong>GPU 集群</strong> 完成推理。这背后的约定，就是 <strong>API</strong>。
        </p>
      </header>

      {/* 上半部分：核心概念精讲 */}
      <section className="space-y-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Layers className="h-4 w-4" />
              01 · 什么是 API（Application Programming Interface）
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              可以把本地程序想成「点餐端」（你的电脑 / OpenCode），云端模型是「中央厨房」（学校模型广场 / GPU 集群）。
              你不需要把厨房搬回家，只要按菜单格式下单，就能拿到做好的菜。
              <strong>API 就是这份标准点菜单</strong>：本地不必下载几十 GB 的模型权重，只需通过
              <strong>网络协议发送文本</strong>，即可借用远端算力。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <KeyRound className="h-4 w-4" />
              02 · 调用必备四要素
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              <strong>Base URL</strong>（接口地址，如 <strong>/v1/chat/completions</strong>）指明请求发往何处；
              <strong>API Key</strong>（身份密钥凭证，<strong>严禁泄露</strong>）用于鉴权；
              <strong>Model Name</strong>（指定调用的模型，如 <strong>deepseek-v4-flash</strong>）告诉服务器用哪个模型；
              再加上 <strong>HTTP POST 请求头与 JSON 请求体</strong>，一次调用才完整成立。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Braces className="h-4 w-4" />
              03 · 为什么 API 是“无状态”的
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              模型本身<strong>不记忆历史</strong>，每个请求都是独立的一次计算。因此每次都必须把完整的
              <strong> messages 对话历史列表</strong>（<strong>system</strong> / <strong>user</strong> /{' '}
              <strong>assistant</strong> 角色数组）打包发过去，模型才能“看到”前文上下文。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <ArrowRight className="h-4 w-4" />
              04 · 同步返回 vs SSE 流式传输
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              非流式请求要等模型全部生成完，才一次性返回完整 JSON，用户会干等几十秒。
              开启 <strong>stream: true</strong> 后，服务器通过 <strong>SSE（Server-Sent Events）</strong>
              分块推送 <strong>data: chunk</strong>，前端实时拼接，于是文字就像打字机一样
              <strong>逐字蹦出来</strong>。
            </p>
          </div>
        </div>

        {/* ── OpenAI vs Anthropic 接口规范对比 ── */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center gap-2 pb-3">
            <Code2 className="h-5 w-5 text-amber-700" />
            <h2 className="font-serif-book text-xl font-bold text-[#2C2825]">
              两大主流模型调用接口规范对比
            </h2>
            <span className="rounded-md bg-[#F3EFE8] px-2.5 py-0.5 font-mono text-sm text-[#645D57]">
              Protocol Standards
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* OpenAI 接口规范 */}
            <div className="flex flex-col gap-3 rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
              <div className="flex items-center gap-2.5">
                <OpenAIMono size={28} aria-hidden />
                <div>
                  <div className="text-[15px] font-bold text-[#2C2825]">OpenAI 接口规范</div>
                  <div className="text-sm font-semibold text-amber-800">/v1/chat/completions</div>
                </div>
                <span className="ml-auto rounded-full bg-[#FAF1E6] px-2.5 py-0.5 text-sm font-bold text-amber-900">
                  行业事实标准
                </span>
              </div>
              <p className="text-[15px] leading-relaxed text-[#4A443F]">
                这是目前使用最广泛的 LLM API 格式。<strong>DeepSeek、Qwen、Kimi</strong> 等几乎所有国产与开源模型均兼容此接口，
                使得多模型切换无需修改代码，只需更换 <strong>base_url</strong> 与 <strong>API Key</strong>。
                <strong>它解决了什么？</strong>多模型接入与切换的 <strong>兼容成本</strong>——一套代码调遍所有模型。
              </p>
              <ul className="space-y-1.5 text-[15px] leading-relaxed text-[#57534E]">
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-amber-600" />
                  <span><strong>messages</strong> 数组：<code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">system</code> / <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">user</code> / <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">assistant</code> 三种角色组成对话历史。</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-amber-600" />
                  <span><strong>Stream</strong> 流式输出：<code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">stream: true</code> 开启 SSE，实时返回 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">choices[0].delta</code>。</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-amber-600" />
                  <span><strong>Tool / Function Calling</strong>：模型自主判断何时调用外部工具并返回结构化参数。</span>
                </li>
              </ul>
              <div className="mt-auto rounded-lg border border-[#E6DFD3] bg-white px-3 py-2 font-mono text-[15px] leading-relaxed text-[#2C2825]">
                POST /v1/chat/completions
              </div>
            </div>

            {/* Anthropic 接口规范 */}
            <div className="flex flex-col gap-3 rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
              <div className="flex items-center gap-2.5">
                <ClaudeColor size={28} aria-hidden />
                <div>
                  <div className="text-[15px] font-bold text-[#2C2825]">Anthropic 接口规范</div>
                  <div className="text-sm font-semibold text-amber-800">/v1/messages</div>
                </div>
                <span className="ml-auto rounded-full bg-[#EFF5F1] px-2.5 py-0.5 text-sm font-bold text-emerald-800">
                  Claude 原生协议
                </span>
              </div>
              <p className="text-[15px] leading-relaxed text-[#4A443F]">
                Claude 系列模型的原生接口，与 OpenAI 格式有显著差异。<strong>system</strong> 指令作为顶级参数独立于 messages 数组，
                不会被上下文冲刷；原生支持<strong>深度思考块（Thinking）</strong>输出中间推理过程；
                <strong>Prompt Caching</strong> 自动复用未变的前缀内容以降低长上下文延迟与成本。
                <strong>它解决了什么？</strong>长上下文与编码 Agent 场景下的<strong>指令稳定性</strong>、<strong>思考过程透出</strong>与<strong>重复上下文成本</strong>。
              </p>
              <ul className="space-y-1.5 text-[15px] leading-relaxed text-[#57534E]">
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-amber-600" />
                  <span><strong>system 独立隔离</strong>：<code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">system</code> 是请求顶层字段，不混入 messages 数组，对抗长上下文冲刷。</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-amber-600" />
                  <span><strong>Thinking 深度推理</strong>：模型可输出 <code className="rounded bg-[#EFEAE1] px-1 py-0.5 font-mono">thinking</code> 块，展示完整中间推理链。</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-amber-600" />
                  <span><strong>Prompt Caching</strong>：对 system + 长上下文前缀自动缓存，后续请求仅传输增量内容，降低延迟与成本。</span>
                </li>
              </ul>
              <div className="mt-auto rounded-lg border border-[#E6DFD3] bg-white px-3 py-2 font-mono text-[15px] leading-relaxed text-[#2C2825]">
                POST /v1/messages
              </div>
            </div>
          </div>
        </div>

        {/* 扁平矢量 SVG 网络通信插画 */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#2C2825]">本地 → 云端 API 网络通信全链路</h2>
            <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-xs text-[#645D57]">
              Client → HTTPS Tunnel → Gateway → GPU → SSE
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl bg-[#FAF8F5] p-3">
            <svg
              viewBox="0 0 920 270"
              className="w-full min-w-[760px]"
              role="img"
              aria-label="本地客户端通过 HTTPS 加密隧道调用云端 API 推理并流式返回的流程图"
            >
              <defs>
                <marker
                  id="api-arrow"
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
                  id="api-loop"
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

              {/* 1. 本地客户端 */}
              <rect x="16" y="48" width="194" height="146" rx="14" fill="#FFFFFF" stroke="#D8D0C5" strokeWidth="2" />
              <text x="113" y="74" textAnchor="middle" fill="#2C2825" fontSize="14" fontWeight="700">
                本地客户端
              </text>
              <text x="113" y="92" textAnchor="middle" fill="#8C837A" fontSize="12">
                OpenCode / 你的电脑
              </text>
              <rect x="34" y="106" width="158" height="34" rx="8" fill="#F8F7F4" stroke="#E6DFD3" strokeWidth="1.5" />
              <text x="113" y="127" textAnchor="middle" fill="#57534E" fontSize="12.5" fontFamily="Consolas, monospace">
                Request Headers
              </text>
              <rect x="34" y="148" width="158" height="34" rx="8" fill="#F8F7F4" stroke="#E6DFD3" strokeWidth="1.5" />
              <text x="113" y="169" textAnchor="middle" fill="#57534E" fontSize="12.5" fontFamily="Consolas, monospace">
                JSON Body
              </text>

              <line x1="212" y1="121" x2="244" y2="121" stroke="#78716C" strokeWidth="2" markerEnd="url(#api-arrow)" />

              {/* 2. HTTPS 加密隧道 */}
              <rect x="248" y="40" width="300" height="162" rx="16" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="2" />
              <text x="398" y="66" textAnchor="middle" fill="#1E40AF" fontSize="14" fontWeight="700">
                HTTPS 加密隧道
              </text>
              <text x="398" y="85" textAnchor="middle" fill="#3B82F6" fontSize="12">
                TLS 1.3 · 端口 443
              </text>
              <rect x="330" y="96" width="136" height="30" rx="15" fill="#DBEAFE" stroke="#93C5FD" strokeWidth="1.5" />
              <text x="398" y="115" textAnchor="middle" fill="#1E40AF" fontSize="12" fontWeight="600">
                代理 / TUN 路由
              </text>

              <rect x="276" y="146" width="76" height="30" rx="8" fill="#ECFDF5" stroke="#6EE7B7" strokeWidth="1.5" />
              <text x="314" y="165" textAnchor="middle" fill="#065F46" fontSize="12" fontWeight="700">
                200 OK
              </text>
              <rect x="360" y="146" width="66" height="30" rx="8" fill="#FEF2F2" stroke="#FCA5A5" strokeWidth="1.5" />
              <text x="393" y="165" textAnchor="middle" fill="#B91C1C" fontSize="12" fontWeight="700">
                401
              </text>
              <rect x="434" y="146" width="66" height="30" rx="8" fill="#FFF7ED" stroke="#FDBA74" strokeWidth="1.5" />
              <text x="467" y="165" textAnchor="middle" fill="#B45309" fontSize="12" fontWeight="700">
                429
              </text>

              <line x1="550" y1="121" x2="582" y2="121" stroke="#78716C" strokeWidth="2" markerEnd="url(#api-arrow)" />

              {/* 3. API 网关鉴权 */}
              <rect x="586" y="48" width="140" height="64" rx="12" fill="#F5F3FF" stroke="#C4B5FD" strokeWidth="2" />
              <text x="656" y="74" textAnchor="middle" fill="#5B21B6" fontSize="13.5" fontWeight="700">
                API 网关鉴权
              </text>
              <text x="656" y="92" textAnchor="middle" fill="#7C3AED" fontSize="12">
                Bearer Token 校验
              </text>

              <line x1="656" y1="112" x2="656" y2="130" stroke="#78716C" strokeWidth="2" markerEnd="url(#api-arrow)" />

              {/* 4. 云端推理服务器 */}
              <rect x="586" y="132" width="140" height="70" rx="12" fill="#FFFBEB" stroke="#FCD34D" strokeWidth="2" />
              <text x="656" y="158" textAnchor="middle" fill="#92400E" fontSize="13.5" fontWeight="700">
                云端推理服务器
              </text>
              <text x="656" y="176" textAnchor="middle" fill="#B45309" fontSize="12">
                GPU 集群 · 自回归生成
              </text>

              <line x1="728" y1="167" x2="760" y2="167" stroke="#78716C" strokeWidth="2" markerEnd="url(#api-arrow)" />

              {/* 5. SSE 流式返回 */}
              <rect x="764" y="132" width="140" height="70" rx="12" fill="#ECFDF5" stroke="#6EE7B7" strokeWidth="2" />
              <text x="834" y="156" textAnchor="middle" fill="#065F46" fontSize="13.5" fontWeight="700">
                SSE 流式返回
              </text>
              <text x="834" y="174" textAnchor="middle" fill="#059669" fontSize="12" fontFamily="Consolas, monospace">
                data: chunk...
              </text>

              {/* 返回回路 */}
              <path
                d="M 834 202 L 834 236 Q 834 250 820 250 L 127 250 Q 113 250 113 236 L 113 196"
                fill="none"
                stroke="#D97706"
                strokeWidth="2.5"
                strokeDasharray="6 4"
                markerEnd="url(#api-loop)"
              />
              <rect x="300" y="236" width="330" height="26" rx="13" fill="#FFFBEB" stroke="#F59E0B" strokeWidth="1.5" />
              <text x="465" y="253" textAnchor="middle" fill="#B45309" fontSize="12.5" fontWeight="700">
                data: chunk 逐块返回本地并拼接
              </text>
            </svg>
          </div>
        </div>
      </section>

      {/* 下半部分：API 请求构造与流式调试台 */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Sparkles className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
            API 请求构造与流式调试台
          </h2>
        </div>
        <p className="text-[15px] leading-relaxed text-[#57534E]">
          下面你可以在 <strong>OpenAI</strong> 与 <strong>Anthropic</strong> 两种接口格式之间切换，观察请求体构造方式、鉴权头与响应字段的差异。
        </p>
        <ApiRequestLab />
      </section>
    </article>
  );
};
