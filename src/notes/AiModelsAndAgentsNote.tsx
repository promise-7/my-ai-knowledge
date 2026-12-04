import React, { useMemo, useState } from 'react';
import AntigravityColor from '@lobehub/icons/es/Antigravity/components/Color.js';
import ChatGLMColor from '@lobehub/icons/es/ChatGLM/components/Color.js';
import CherryStudioColor from '@lobehub/icons/es/CherryStudio/components/Color.js';
import ClaudeCodeColor from '@lobehub/icons/es/ClaudeCode/components/Color.js';
import ClaudeColor from '@lobehub/icons/es/Claude/components/Color.js';
import CodexColor from '@lobehub/icons/es/Codex/components/Color.js';
import CopilotColor from '@lobehub/icons/es/Copilot/components/Color.js';
import DeepSeekColor from '@lobehub/icons/es/DeepSeek/components/Color.js';
import GeminiColor from '@lobehub/icons/es/Gemini/components/Color.js';
import GrokMono from '@lobehub/icons/es/Grok/components/Mono.js';
import KimiColor from '@lobehub/icons/es/Kimi/components/Color.js';
import MCPMono from '@lobehub/icons/es/MCP/components/Mono.js';
import OpenAIMono from '@lobehub/icons/es/OpenAI/components/Mono.js';
import OpenCodeMono from '@lobehub/icons/es/OpenCode/components/Mono.js';
import QwenColor from '@lobehub/icons/es/Qwen/components/Color.js';
import { Boxes } from 'lucide-react';

type BrandIcon = React.ElementType<{
  className?: string;
  size?: number | string;
  'aria-hidden'?: boolean;
}>;
type Group = 'llm' | 'agent';

// Orca 暂无收录于官方图标库，使用 lucide 官方功能图标配品牌色代替手写 SVG。
const OrcaIcon: BrandIcon = ({ className, size = 28 }) => (
  <Boxes className={className} size={size} color="#334155" strokeWidth={2} aria-hidden />
);

interface Entry {
  id: string;
  name: string;
  badge: string;
  subtitle: string;
  sceneTags: string[];
  scenes: string[];
  strength: string;
  pros: string;
  cons: string;
  scenarios: string[];
  limits: string[];
  tech: string[];
  icon: BrandIcon;
}

const LLM_ENTRIES: Entry[] = [
  {
    id: 'claude',
    name: 'Claude 系列（Opus / Sonnet）',
    badge: '主力首选',
    subtitle: '综合第一 · 全能主 Agent 规划',
    sceneTags: ['主 Agent 沟通规划', '全栈前端审美'],
    scenes: ['主 Agent 沟通规划', '全栈前端审美'],
    strength: '复杂代码工程重构、前端审美排版、长上下文文档理解与系统架构拆解。',
    pros: '代码一次通过率高、指令遵循极强、不会偷懒省略代码。',
    cons: '调用价格贵，高配额度（如 Opus）消耗极快、易触发限流。',
    scenarios: [
      '复杂项目的模块边界、状态流转与架构设计',
      '前端页面高审美还原与视觉细节逐轮打磨',
      '跨数十个文件的长链路重构与回归梳理',
      '疑难 Bug 根因排查及多种修复方案的权衡',
    ],
    limits: [
      '使用门槛较高，API 计费较贵，长时间高频调用成本明显。',
      '更适合作为“大脑”做规划，细碎执行建议搭配高性价比模型。',
      '国内直连与账号环境需要额外配置，网络稳定性需留意。',
    ],
    tech: ['强推理规划', '工具调用 Function Calling', '超长上下文'],
    icon: ClaudeColor,
  },
  {
    id: 'gpt-o',
    name: 'GPT 与 o 系列（GPT / OpenAI Reasoning）',
    badge: '工程化标杆',
    subtitle: '指令执行稳健 · 工程化标杆',
    sceneTags: ['高性价比执行', '终端编码 Agent'],
    scenes: ['高性价比执行', '终端编码 Agent'],
    strength: '多模态图文识别、数学与算法硬核推理、结构化格式输出。',
    pros: '综合能力均衡无短板，o 系列深度推理链条严密、适合解算法难题。',
    cons: '国内网络直连门槛高，部分版本写长代码时偶尔爱省略中间逻辑。',
    scenarios: [
      '标准后端接口与业务逻辑的稳健编写',
      '算法题推导、复杂度分析与边界反例构造',
      '结构化 JSON 输出与字段校验脚本生成',
      'Codex 订阅内高频、规则明确的工程任务执行',
    ],
    limits: [
      '直接做开放式产品策划时偏“太听话”，主动发散与设问较少。',
      '界面审美相对保守，视觉创意通常还需要专门把关。',
    ],
    tech: ['原生思维链推理', '结构化 JSON 输出', '多模态理解'],
    icon: OpenAIMono,
  },
  {
    id: 'gemini',
    name: 'Gemini 系列（Pro / Flash）',
    badge: '多模态推理',
    subtitle: '原生百万级长上下文 · 多模态全能',
    sceneTags: ['高性价比执行', '主 Agent 沟通规划'],
    scenes: ['高性价比执行', '主 Agent 沟通规划'],
    strength: '百万级长上下文、图文音视频多模态理解与跨文档归纳。',
    pros: '可一次性分析整本教材或几十个源码文件，Flash 版响应快、成本低。',
    cons: '极复杂前端视觉细节偶有波动，长上下文下指令不结构化易淹没重点。',
    scenarios: [
      '一次性喂入整本教材或几十个源码文件做全局分析',
      '音视频、截图与图表的识图解析和要点提取',
      '日常高频快速问答与批量内容归类',
      '跨文档信息汇总、冲突比对与索引生成',
    ],
    limits: [
      '极复杂前端视觉细节打磨偶有波动，需要二次人工校准。',
      '长上下文下指令必须结构化，否则关键信息容易被淹没。',
    ],
    tech: ['百万级上下文', '多模态理解', '高并发低延迟'],
    icon: GeminiColor,
  },
  {
    id: 'deepseek',
    name: 'DeepSeek 系列（V3 / V4-Flash / R1）',
    badge: '极低成本',
    subtitle: '国产性价比之王 · 深度推理标杆',
    sceneTags: ['高性价比执行', '终端编码 Agent'],
    scenes: ['高性价比执行', '终端编码 Agent'],
    strength: '中文语义理解、算法逻辑推导、高性价比日常编码辅助。',
    pros: '中文表达地道、推理过程透明可见、国内直连速度快且免费/极低成本。',
    cons: '前端界面审美与复杂工程多文件联动能力略逊于 Claude。',
    scenarios: [
      '日常高频编程辅助与重复代码生成',
      'API 自动化脚本挂载与批处理任务',
      '数学证明、数据结构与算法推导演练',
      '轻量网页开发与快速原型搭建',
    ],
    limits: [
      'R1 思考链较长、首字延迟相对高，不适合即时对话。',
      '简单问答优先选 V 系列或 Flash 版，避免为推理付费。',
    ],
    tech: ['极低成本 API', '强化学习推理', '代码能力扎实'],
    icon: DeepSeekColor,
  },
  {
    id: 'kimi',
    name: 'Kimi 系列（K2 / K2.5 / Moonshot）',
    badge: '主 Agent 搭档',
    subtitle: '国产最佳中文交流感 · 主 Agent 搭档',
    sceneTags: ['主 Agent 沟通规划', '高性价比执行'],
    scenes: ['主 Agent 沟通规划', '高性价比执行'],
    strength: '中文需求对齐与追问、长文资料提炼、任务拆解。',
    pros: '中文交流感自然，需求模糊时会主动追问澄清。',
    cons: '复杂前端 UI 审美弱于 Claude，落地细节需交给执行型 Agent。',
    scenarios: [
      '作为主 Agent 进行自然语言需求对齐与追问',
      '长篇资料、会议纪要与论文要点提炼',
      '项目需求拆解为可执行的子任务清单',
      '中文文案润色、改写与语气统一',
    ],
    limits: [
      '复杂前端 UI 视觉设计能力弱于 Claude，不宜直接终审界面。',
      '适合负责“想清楚”，落地细节建议交给执行类 Agent。',
    ],
    tech: ['中文长文本', '需求对齐', '主 Agent 规划'],
    icon: KimiColor,
  },
  {
    id: 'qwen',
    name: 'Qwen 通义千问系列（Max / Coder / VL）',
    badge: '本地部署主力',
    subtitle: '全尺寸开源生态 · 代码与本地部署主力',
    sceneTags: ['高性价比执行', '多模型客户端'],
    scenes: ['高性价比执行', '多模型客户端'],
    strength: '代码补全生成、中文长文本总结、本地或校内私有化部署。',
    pros: '开源生态极强、端侧与本地推理速度快、非常适合接入校内免费算力平台。',
    cons: '超复杂跨模块架构规划与英文极高难度推理上限略弱于顶配闭源模型。',
    scenarios: [
      'Qwen-Coder 代码补全、算法刷题与单元测试生成',
      'Qwen-VL 截图、图表与界面视觉理解',
      '高校模型广场 API 免费调用与教学实验',
      '本地量化部署与离线推理流水线',
    ],
    limits: [
      '7B / 27B / 72B / Max 能力差距明显，小尺寸易漏掉复杂约束。',
      '复杂逻辑务必选用大尺寸或 Coder 专精版，并做好结果复核。',
    ],
    tech: ['开源全尺寸', '代码专精', '视觉理解 VL'],
    icon: QwenColor,
  },
  {
    id: 'glm',
    name: 'GLM 智谱清言系列（GLM-4 / GLM-Plus）',
    badge: '工具调用好手',
    subtitle: '国产工程执行与工具调用好手',
    sceneTags: ['高性价比执行', '主 Agent 沟通规划'],
    scenes: ['高性价比执行', '主 Agent 沟通规划'],
    strength: '中文长文总结、多轮 Function Calling、边界清晰的子任务执行。',
    pros: '工具调用稳定，适合做主 Agent 拆完之后的执行位。',
    cons: '创意发散与界面审美不如一线海外旗舰，模糊需求需先由主 Agent 拆解。',
    scenarios: [
      '承接主 Agent 拆解后的独立子任务执行',
      '中文长文档总结、摘要与结构化抽取',
      '多轮 Function Calling 与外部工具编排',
      '格式明确的批量文本处理任务',
    ],
    limits: [
      '创意发散与复杂界面审美不如一线海外旗舰。',
      '更适合边界清晰的任务，模糊需求需要先由主 Agent 拆解。',
    ],
    tech: ['Function Calling', '中文长文档', '工程执行'],
    icon: ChatGLMColor,
  },
  {
    id: 'grok',
    name: 'Grok 系列（Grok / xAI）',
    badge: '实时推理',
    subtitle: '实时信息流与硬核推理',
    sceneTags: ['主 Agent 沟通规划'],
    scenes: ['主 Agent 沟通规划'],
    strength: '海外实时信息检索、方案锐评审查与逻辑压力测试。',
    pros: '实时联网抓取最新动态，表达直接、适合当审查者。',
    cons: '国内访问与插件生态小众，日常编码工作流使用频率低。',
    scenarios: [
      '检索最新海外技术动态与论文讨论',
      '对方案做锐评式审查与风险挑刺',
      '逻辑推理测试与反例构造',
      '结合社交平台信息做趋势梳理',
    ],
    limits: [
      '国内访问与生态插件适配相对小众，网络配置成本较高。',
      '日常编程工作流中的使用频率明显低于 Claude / GPT。',
    ],
    tech: ['实时信息检索', '硬核推理', '海外动态追踪'],
    icon: GrokMono,
  },
];

const AGENT_ENTRIES: Entry[] = [
  {
    id: 'orca',
    name: 'Orca',
    badge: '多 Agent 编排工作台',
    subtitle: '多工作区隔离 · 调度 OpenCode 等多终端 Agent 协同指挥中心',
    sceneTags: ['并行工作区调度', '终端编码 Agent'],
    scenes: ['并行工作区调度', '终端编码 Agent'],
    strength: 'Git Worktree 多工作区隔离、并行调度 OpenCode 等多个终端 Agent。',
    pros: '多窗口挂载不同模型同时开工，减少反复切窗和代码冲突。',
    cons: '只是调度外壳、不自带算力，需配 CLI Agent 与 API 密钥，多分支要留意合并冲突。',
    scenarios: [
      '多开 OpenCode 并行推进不同功能模块（核心算法与前端 UI 分线开发）',
      '为不同子任务分配不同模型后端（规划用强推理模型、批量改代码用高性价比模型）',
      '统一管理多个本地项目目录（如知识库与独立 Web 项目）的终端会话与 Git 分支状态',
    ],
    limits: [
      '本身是 Agent 调度与工作区编排外壳，不自带模型算力。',
      '需搭配 OpenCode 等 CLI Agent 与外部 API 密钥；同时开启多个并行分支时留意 Git 分支同步与合并冲突。',
    ],
    tech: ['Git Worktree 隔离', '多 Agent 并发编排', '多模型自由切换'],
    icon: OrcaIcon,
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    badge: '开源终端',
    subtitle: '开源终端全自动编程 Agent',
    sceneTags: ['终端编码 Agent', '高性价比执行'],
    scenes: ['终端编码 Agent', '高性价比执行'],
    strength: '终端内多文件读写、跑构建、看报错再修复的完整闭环。',
    pros: '读改写跑修全自动，配低价模型时日常小改动不用亲自开文件。',
    cons: '权限极高、误操作代价大，提示词必须明确边界并靠 Git 随时回退。',
    scenarios: [
      '在项目目录中批量读写多个文件并完成功能改造',
      '执行 npm run build 后自动定位并修复报错',
      '按指令完成 Git 提交、分支整理与部署脚本执行',
      '批量重命名、迁移目录与清理无效引用',
    ],
    limits: [
      '权限极高，可直接改文件和执行命令，误操作代价大。',
      '提示词必须明确边界，并配合 Git 版本管理随时回退。',
    ],
    tech: ['本地文件读写', '终端命令执行', 'Git 自动化'],
    icon: OpenCodeMono,
  },
  {
    id: 'claude-code',
    name: 'Claude Code',
    badge: '代码库理解',
    subtitle: '命令行深度代码库理解天花板',
    sceneTags: ['终端编码 Agent', '主 Agent 沟通规划'],
    scenes: ['终端编码 Agent', '主 Agent 沟通规划'],
    strength: '大型仓库全局检索、跨文件接口重构与根因定位。',
    pros: '调用链梳理与“为什么这样写”的解释比注释更完整。',
    cons: 'Token 消耗极快、长会话成本明显，小改动建议搭配轻量模型。',
    scenarios: [
      '大型仓库的全局检索、符号追踪与架构梳理',
      '跨数十个文件的接口级重构与依赖迁移',
      '复杂 Bug 的根因定位与修复路径对比',
      '为新成员生成代码库导览与模块说明',
    ],
    limits: [
      'Token 消耗速度极快，长会话成本上升明显。',
      '日常小改动建议搭配轻量模型，或精准限定修改文件名。',
    ],
    tech: ['全局代码检索', '跨文件重构', '根因定位'],
    icon: ClaudeCodeColor,
  },
  {
    id: 'codex',
    name: 'OpenAI Codex（CLI / 云端沙盒 Agent）',
    badge: '沙盒并行',
    subtitle: '异步沙盒并行执行 Agent',
    sceneTags: ['终端编码 Agent', '高性价比执行'],
    scenes: ['终端编码 Agent', '高性价比执行'],
    strength: '云端沙盒中独立模块并行编写与自动跑单测。',
    pros: '异步并行执行，回传 diff 与测试结果，适合重复劳动排队处理。',
    cons: '需充分上下文配置否则易误解仓库约定，即时交互感不如本地终端 Agent。',
    scenarios: [
      '独立功能模块在云端沙盒中并行编写',
      '自动跑通单元测试并回传失败堆栈',
      '批量生成补丁与 Pull Request 描述',
      '重复劳动型任务排队执行与结果汇总',
    ],
    limits: [
      '需要充分的上下文环境配置，否则容易误解仓库约定。',
      '交互即时感不如本地终端 Agent，不适合边聊边改。',
    ],
    tech: ['云端沙盒', '并行任务', '自动生成 PR'],
    icon: CodexColor,
  },
  {
    id: 'antigravity',
    name: 'Antigravity / Cursor 类 AI 原生 IDE Agent',
    badge: '多 Agent 工作台',
    subtitle: '多 Agent 协同可视化工作台',
    sceneTags: ['全栈前端审美', '多模型客户端'],
    scenes: ['全栈前端审美', '多模型客户端'],
    strength: '编辑器补全、多文件 Diff 与内置浏览器预览的全栈工作台。',
    pros: '审改比纯终端直观，可多 Agent 分工并同台对比模型实现。',
    cons: '多模型切换消耗 API 配额，部分国内 API 需配置直连白名单。',
    scenarios: [
      '结合编辑器补全与多文件 Diff 预览做全栈搭建',
      '内置浏览器预览下逐轮调整前端视觉',
      '多个 Agent 分工处理页面、接口与测试',
      '在同一工作台切换模型对比实现方案',
    ],
    limits: [
      '多模型切换时需留意 API 配额消耗速度。',
      '代理网络连通性需提前验证，部分国内 API 要配置直连白名单。',
    ],
    tech: ['多模型切换', '多文件 Diff', '内置浏览器预览'],
    icon: AntigravityColor,
  },
  {
    id: 'copilot',
    name: 'GitHub Copilot（Agent Mode）',
    badge: 'IDE 原生',
    subtitle: 'IDE 原生行级补全与仓库协作',
    sceneTags: ['IDE 原生补全', '全栈前端审美'],
    scenes: ['IDE 原生补全', '全栈前端审美'],
    strength: 'IDE 内行级补全、注释生成与 Issue / PR 联动。',
    pros: '不出编辑器即可持续小步改进，仓库协作顺手。',
    cons: '超大型跨文件自主规划弱于专精终端 Agent，复杂架构仍需人工把关。',
    scenarios: [
      'VS Code / PyCharm 内实时行级代码联想',
      '快速生成函数注释、文档字符串与测试用例',
      'GitHub Issue 与 Pull Request 的联动整理',
      'IDE 内的小型补丁与格式统一',
    ],
    limits: [
      '在超大型自主跨文件任务规划上略逊于专精型终端 Agent。',
      '复杂架构决策仍需要人工或其他强推理模型先行把关。',
    ],
    tech: ['行级补全', '仓库协作', 'Issue / PR 联动'],
    icon: CopilotColor,
  },
  {
    id: 'cherry-workbuddy',
    name: 'Cherry Studio / WorkBuddy（多模型聚合与桌面工作流客户端）',
    badge: '多模型聚合',
    subtitle: '多 API 统一调度与本地知识库助手',
    sceneTags: ['多模型客户端', '高性价比执行'],
    scenes: ['多模型客户端', '高性价比执行'],
    strength: '多 API 统一调度、本地知识库 RAG 与 MCP 工具挂载。',
    pros: '同一问题可在不同底座间快速切换对比，适合模型选型实验。',
    cons: '只是调度外壳、不提升模型智力，回答质量取决于底座与提示词模板。',
    scenarios: [
      '同时接入 DeepSeek、Qwen 等高校免费 API 与云端模型',
      '挂载本地文档检索（RAG）做资料问答',
      '接入 MCP 工具链完成桌面级自动化流程',
      '统一管理提示词模板与多模型对比测试',
    ],
    limits: [
      '客户端本身是“调度外壳”，不负责提升模型智力。',
      '实际回答质量取决于背后底座与提示词模板配置。',
    ],
    tech: ['多 API 统一调度', '本地 RAG', 'MCP 工具链'],
    icon: CherryStudioColor,
  },
];

/* ── 底层协议标准基石（Protocol Standards）─ */
interface Protocol {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  keyPoints: string[];
  icon: BrandIcon | null;
}

const PROTOCOLS: Protocol[] = [
  {
    id: 'openai-api',
    name: 'OpenAI 接口规范（/v1/chat/completions）',
    subtitle: '行业事实通用标准',
    description: 'DeepSeek、Qwen、Kimi 等几乎所有国产与开源模型均兼容此格式。',
    keyPoints: [
      '统一的 messages 数组格式，支持 system / user / assistant 角色',
      'Stream 与 SSE 流式响应，可实时输出 token',
      'Function Calling / Tool 调用绑定，模型自动选择是否触发',
    ],
    icon: OpenAIMono,
  },
  {
    id: 'anthropic-api',
    name: 'Anthropic 接口规范（/v1/messages）',
    subtitle: 'Claude 原生协议',
    description: '独立隔离 system 指令、原生支持深度思考块（Thinking）与 Prompt 缓存，是 Claude Code 等高端编码 Agent 的核心接口。',
    keyPoints: [
      'system 指令独立于 conversation，不会被上下文冲刷',
      '原生 Thinking 深度推理块，输出中间推理过程',
      'Prompt Caching 降低长上下文延迟与成本',
    ],
    icon: ClaudeColor,
  },
  {
    id: 'mcp',
    name: 'MCP（Model Context Protocol）',
    subtitle: '智能体连接外部工具的"USB-C 标准"',
    description: '统一接入数据库、本地文件、GitHub、浏览器等外部工具。由 Anthropic 提出并开源，已成为 IDE Agent 与桌面客户端的标配。',
    keyPoints: [
      '标准化 Tools 声明格式，多客户端可复用同一套工具',
      '支持资源（Resource）、工具（Tool）、提示词（Prompt）三大原语',
      '当前已有超过 2000+ 社区服务器覆盖各类业务场景',
    ],
    icon: MCPMono,
  },
  {
    id: 'a2a',
    name: 'A2A（Agent-to-Agent Protocol）',
    subtitle: '多智能体跨系统协作协议',
    description: '由 Google 于 2025 年发起的 Agent 间发现、任务分包与状态同步标准。与 MCP 互补：MCP 管工具，A2A 管 Agent 之间如何协作。',
    keyPoints: [
      'Agent Card 能力发现：Agent 自动广播自己能做什么',
      '任务分包与状态跟踪：主 Agent 拆解任务，子 Agent 逐级汇报',
      '跨系统身份认证与安全通信设计',
    ],
    icon: null,
  },
];

const ProtocolSection: React.FC = () => (
  <div className="space-y-5">
    <div>
      <p className="text-sm font-bold tracking-wider text-amber-800 uppercase">Protocol Standards</p>
      <h3 className="mt-0.5 text-xl font-bold text-[#2C2825]">底层协议标准基石</h3>
      <p className="mt-1 text-[15px] leading-relaxed text-[#645D57]">
        协议层分两大类：<strong>模型调用 API 接口规范</strong>决定软件如何与大模型通信；
        <strong>Agent 外部连接与协作协议</strong>决定智能体如何连工具与找队友。两者共同构成现代 AI Agent 系统的底座。
      </p>
    </div>

    {/* 第一类：模型调用 API 接口规范 */}
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="rounded-md bg-[#FAF1E6] px-3 py-1 text-sm font-bold text-amber-900">① 模型调用 API 接口规范</span>
        <span className="text-sm text-[#8C837A]">决定软件如何与大模型通信</span>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {PROTOCOLS.filter((p) => p.id === 'openai-api' || p.id === 'anthropic-api').map((protocol) => (
          <div
            key={protocol.id}
            className="flex flex-col gap-3 rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5"
          >
            <div className="flex items-center gap-3">
              {protocol.icon && (
                <protocol.icon size={28} aria-hidden />
              )}
              <div>
                <div className="text-[15px] font-bold text-[#2C2825]">{protocol.name}</div>
                <div className="mt-0.5 text-sm font-semibold text-amber-800">{protocol.subtitle}</div>
              </div>
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">{protocol.description}</p>
            <ul className="space-y-1.5 text-[15px] leading-relaxed text-[#57534E]">
              {protocol.keyPoints.map((point, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-amber-600" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>

    {/* 第二类：Agent 外部连接与协作协议 */}
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="rounded-md bg-[#EFF5F1] px-3 py-1 text-sm font-bold text-emerald-900">② Agent 外部连接与协作协议</span>
        <span className="text-sm text-[#8C837A]">决定智能体如何连工具与找队友</span>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {PROTOCOLS.filter((p) => p.id === 'mcp' || p.id === 'a2a').map((protocol) => (
          <div
            key={protocol.id}
            className="flex flex-col gap-3 rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5"
          >
            <div className="flex items-center gap-3">
              {protocol.icon ? (
                <protocol.icon size={28} aria-hidden />
              ) : (
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#EFEAE1] text-sm font-bold text-[#57534E]">
                  A²
                </span>
              )}
              <div>
                <div className="text-[15px] font-bold text-[#2C2825]">{protocol.name}</div>
                <div className="mt-0.5 text-sm font-semibold text-emerald-800">{protocol.subtitle}</div>
              </div>
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">{protocol.description}</p>
            <ul className="space-y-1.5 text-[15px] leading-relaxed text-[#57534E]">
              {protocol.keyPoints.map((point, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-emerald-600" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  </div>
);

const TABS: { id: 'all' | Group; label: string }[] = [
  { id: 'all', label: '全部展示' },
  { id: 'llm', label: '01 大模型（LLM）' },
  { id: 'agent', label: '02 AI Agent（编程与执行体）' },
];

const SCENES = [
  '主 Agent 沟通规划',
  '高性价比执行',
  '全栈前端审美',
  '终端编码 Agent',
  '多模型客户端',
  'IDE 原生补全',
];

const FORMULAS = [
  {
    title: '日常写网页 / 做项目',
    lead: 'Kimi / Claude 做需求规划与审美把关',
    body: '先把需求聊透、把视觉基调定下来，再让 DeepSeek / Qwen-Coder 接手高频代码落地与修 Bug。规划与执行分离，返工最少；多线并行时用 Orca 开多工作区并行指挥 + OpenCode 挂载模型执行落地。',
    accent: '#6B8E78',
  },
  {
    title: '算法刷题与课程学习',
    lead: 'DeepSeek-R1 / o 系列推导思路与边界反例',
    body: '让推理模型完整展示思考链，再用本地交互知识库把复杂度、边界条件和可视化结果逐条验证，形成“推导—验证”闭环。',
    accent: '#C4925A',
  },
  {
    title: '使用编程 Agent 铁律',
    lead: '每次大改前先 git commit 存档',
    body: '提示词里明确写清目标文件名、视觉规范和验证命令，效率最高。改完立刻跑构建与测试，出错就基于存档回退，不在脏工作区里硬修。',
    accent: '#7F8FA6',
  },
];

const EntryCard: React.FC<{ entry: Entry }> = ({ entry }) => {
  const Icon = entry.icon;
  return (
    <article className="rounded-2xl border border-[#E6DFD3] bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-stone-200/80 bg-white shadow-xs">
            <Icon size={28} className="shrink-0" aria-hidden />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">{entry.name}</h3>
              <span className="rounded-full bg-[#F3EFE8] px-2.5 py-0.5 text-sm font-bold text-amber-800">
                {entry.badge}
              </span>
            </div>
            <p className="mt-1 text-[15px] leading-relaxed text-[#645D57]">{entry.subtitle}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {entry.sceneTags.map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-[#E6DFD3] bg-[#FDFBF7] px-2.5 py-0.5 text-sm text-[#6B645D]"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-4 space-y-1.5 rounded-xl border border-[#E6DFD3] bg-[#FAF8F5] p-3">
        <div className="flex gap-2 text-[15px] leading-relaxed text-[#4A443F]">
          <span className="shrink-0 rounded-md bg-[#E7EFE9] px-2 py-0.5 font-bold text-[#3F5F4A]">擅长</span>
          <span>{entry.strength}</span>
        </div>
        <div className="flex gap-2 text-[15px] leading-relaxed text-[#4A443F]">
          <span className="shrink-0 rounded-md bg-[#EAF3EC] px-2 py-0.5 font-bold text-emerald-700">✓ 优点</span>
          <span>{entry.pros}</span>
        </div>
        <div className="flex gap-2 text-[15px] leading-relaxed text-[#4A443F]">
          <span className="shrink-0 rounded-md bg-[#FBEDEA] px-2 py-0.5 font-bold text-rose-700">△ 缺点</span>
          <span>{entry.cons}</span>
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">典型场景</div>
          <ul className="mt-2 space-y-1.5">
            {entry.scenarios.map((item) => (
              <li key={item} className="flex gap-2 text-[15px] leading-relaxed text-[#4A443F]">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#7FA38D]" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">注意点与局限</div>
          <ul className="mt-2 space-y-1.5">
            {entry.limits.map((item) => (
              <li key={item} className="flex gap-2 text-[15px] leading-relaxed text-[#4A443F]">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C4925A]" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#EFEAE1] pt-4">
        <span className="text-sm font-bold text-[#8C837A]">底层能力</span>
        {entry.tech.map((tag) => (
          <span key={tag} className="rounded-lg bg-[#F3EFE8] px-2.5 py-1 text-[15px] font-medium text-[#57534E]">
            {tag}
          </span>
        ))}
      </div>
    </article>
  );
};

export const AiModelsAndAgentsNote: React.FC = () => {
  const [group, setGroup] = useState<'all' | Group>('all');
  const [scene, setScene] = useState<string | null>(null);

  const llmEntries = useMemo(
    () => LLM_ENTRIES.filter((entry) => !scene || entry.scenes.includes(scene)),
    [scene]
  );
  const agentEntries = useMemo(
    () => AGENT_ENTRIES.filter((entry) => !scene || entry.scenes.includes(scene)),
    [scene]
  );

  const showLlm = group !== 'agent' && llmEntries.length > 0;
  const showAgent = group !== 'llm' && agentEntries.length > 0;

  return (
    <article className="mx-auto w-[94vw] max-w-[1440px] space-y-10">
      <header>
        <p className="text-sm text-amber-800">AI.08 · 模型与生态图鉴</p>
        <h1 className="mt-2 font-serif-book text-3xl font-bold sm:text-4xl">
          主流大模型（LLM）与 AI Agent 全景图鉴与实战指南
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[#4A443F]">
          以第一人称实测视角整理常用模型与编程 Agent 的手感、强项和局限：先看底座能力，再看执行形态，最后用选型公式把两者拼成一条顺手的工作流。
        </p>
      </header>

      <section className="rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm font-bold tracking-wider text-amber-800 uppercase">分类导航</span>
          {TABS.map((tab) => {
            const active = group === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setGroup(tab.id)}
                className={`rounded-full px-4 py-1.5 text-[15px] font-medium transition ${
                  active
                    ? 'bg-[#2C2825] text-[#FAF8F5] shadow-xs'
                    : 'border border-[#E6DFD3] bg-white text-[#645D57] hover:border-[#D5CCC0] hover:text-[#2C2825]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#EFEAE1] pt-4">
          <span className="mr-1 text-sm font-bold tracking-wider text-amber-800 uppercase">场景过滤</span>
          <button
            type="button"
            onClick={() => setScene(null)}
            className={`rounded-full px-3.5 py-1.5 text-[15px] transition ${
              scene === null
                ? 'bg-[#6B8E78] text-white'
                : 'border border-[#E6DFD3] bg-white text-[#645D57] hover:bg-[#F3EFE8]'
            }`}
          >
            全部场景
          </button>
          {SCENES.map((item) => {
            const active = scene === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setScene(active ? null : item)}
                className={`rounded-full px-3.5 py-1.5 text-[15px] transition ${
                  active
                    ? 'bg-[#6B8E78] text-white'
                    : 'border border-[#E6DFD3] bg-white text-[#645D57] hover:bg-[#F3EFE8]'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>
      </section>

      {showLlm && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E8E2D9] pb-3">
            <div>
              <p className="text-sm font-bold tracking-wider text-amber-800 uppercase">Section 01</p>
              <h2 className="mt-1 font-serif-book text-2xl font-bold text-[#2C2825]">大模型（LLM · 大语言与推理基座）</h2>
            </div>
            <p className="text-[15px] leading-relaxed text-[#645D57]">共 {llmEntries.length} 款 · 决定“想得多深”</p>
          </div>
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            {llmEntries.map((entry) => (
              <EntryCard key={entry.id} entry={entry} />
            ))}
          </div>
        </section>
      )}

      {showAgent && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E8E2D9] pb-3">
            <div>
              <p className="text-sm font-bold tracking-wider text-amber-800 uppercase">Section 02</p>
              <h2 className="mt-1 font-serif-book text-2xl font-bold text-[#2C2825]">
                AI Agent（智能体架构与核心编程客户端）
              </h2>
            </div>
            <p className="text-[15px] leading-relaxed text-[#645D57]">共 {agentEntries.length} 款 · 决定“能做多少”</p>
          </div>

          <div className="rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-5 shadow-sm">
            <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">图解：LLM 大模型 vs AI Agent</div>
            <p className="mt-2 text-[15px] leading-relaxed text-[#4A443F]">
              LLM 只负责“预测下一个字”，本身不会动手；Agent 则把模型接入记忆、规划与工具，形成可以感知—决策—执行—复盘闭环的执行体。
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[15px] font-semibold text-[#3F3A36]">
              <span className="rounded-xl border border-[#E3C6A4] bg-[#FAF1E6] px-4 py-3">LLM 大脑</span>
              <span className="text-amber-700">+</span>
              <span className="rounded-xl border border-[#B8D0C1] bg-[#EFF5F1] px-4 py-3">记忆 Memory</span>
              <span className="text-amber-700">+</span>
              <span className="rounded-xl border border-[#D8D0C5] bg-white px-4 py-3">规划 Planning</span>
              <span className="text-amber-700">+</span>
              <span className="rounded-xl border border-[#C9D6E6] bg-[#F2F6FA] px-4 py-3">工具调用 Tools</span>
              <span className="text-amber-700">=</span>
              <span className="rounded-xl bg-[#2C2825] px-4 py-3 text-[#FAF8F5]">AI Agent</span>
            </div>
            <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
              工具调用通常包含读写文件、执行终端命令与浏览器操控；没有工具闭环的对话窗口，仍只是“会说话的底座”。
            </p>
          </div>

          {/* ── 底层协议标准基石 ── */}
          <div className="border-t border-[#E6DFD3] pt-5">
            <ProtocolSection />
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            {agentEntries.map((entry) => (
              <EntryCard key={entry.id} entry={entry} />
            ))}
          </div>
        </section>
      )}

      {!showLlm && !showAgent && (
        <div className="rounded-2xl border border-[#E6DFD3] bg-white p-6 text-[15px] leading-relaxed text-[#645D57]">
          当前筛选条件下没有匹配的条目，试试其他场景标签或切回“全部展示”。
        </div>
      )}

      <section className="border-t border-[#E8E2D9] pt-8">
        <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">Golden Rules</div>
        <h2 className="mt-1 font-serif-book text-2xl font-bold text-[#2C2825]">《选型搭配黄金公式（避坑速查）》</h2>
        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
          {FORMULAS.map((formula) => (
            <div
              key={formula.title}
              className="rounded-2xl border border-[#E6DFD3] bg-white p-6 shadow-sm"
              style={{ borderTop: `4px solid ${formula.accent}` }}
            >
              <h3 className="font-serif-book text-lg font-bold text-[#2C2825]">{formula.title}</h3>
              <p className="mt-3 text-[15px] font-bold leading-relaxed text-[#3F3A36]">{formula.lead}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-[#57534E]">{formula.body}</p>
            </div>
          ))}
        </div>
      </section>
    </article>
  );
};
