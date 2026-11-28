# AGENTS.md — 互动知识库项目规范

## 项目概览

- React 19 + TypeScript + Vite 6 + Tailwind CSS v4。
- 笔记组件位于 `src/notes/`，元数据注册于 `src/data/notes.ts`，类型定义于 `src/types/note.ts`。
- 视觉风格：暖白纸质（底色 `#FAF8F5`、卡片 `#FDFBF7`/白色、边框 `#E6DFD3`/`#E8E2D9`、正文 `#4A443F`/`#57534E`、强调色 amber）。
- 设计基准：`src/notes/ShellSortNote.tsx`。

## 构建与验证

- 在 Windows PowerShell 下统一使用：`cmd /c "npm run build"`。
- 直接执行 `npm run build` 可能被 PowerShell 执行策略拦截（`npm.ps1`）。
- 每次修改笔记后必须构建通过（`tsc -b && vite build`），不得留下 TypeScript 报错。

## 排版铁律（强制）

所有新增或修改的互动笔记必须遵守以下字号与行高规范：

1. **正文段落与原理说明不得小于 15px**
   - 使用 `text-[15px]` 或 `text-base`，并搭配 `leading-relaxed`。
   - 适用于：原理卡片正文、要点描述、实验区核心说明、长段落。

2. **次级说明与子项标题不得小于 14px**
   - 使用 `text-sm`。
   - 适用于：卡片内次级说明、子项标题、实验区辅助描述、表格说明。

3. **严禁使用 12px（`text-xs`）书写正文或卡片说明**
   - `text-xs` 仅允许用于：顶部标签徽章、图例角标、代码块行号、紧凑型按钮/控件、Token 徽章。
   - 不得用 `text-xs` 承载大段阅读性文字。

4. **SVG 架构插画标注**
   - 节点/连线标注 `fontSize` 不得小于 `11`，正文型标签建议 `12` 以上。
   - 1080P 屏幕下需保证清晰、不拥挤、不模糊。

5. **标题层级**
   - 页面主标题：`font-serif-book text-3xl sm:text-4xl font-bold`。
   - 下半部分实验室标题：`font-serif-book text-2xl font-bold`。
   - 卡片小标题：`text-sm font-bold tracking-wider uppercase`（amber 强调色）。
   - 卡片正文：`text-[15px] leading-relaxed`。

## 笔记页面结构约定

1. `<article className="space-y-10">` 包裹全文。
2. 顶部 header：章节徽章、分类徽章、阅读时长、`h1`、导语。
3. 上半部分：概念卡片（`grid md:grid-cols-2`），关键术语用 `<strong>`。
4. 中部：扁平矢量 SVG 插画（`viewBox` + `overflow-x-auto` + `min-w-[...]`）。
5. 下半部分：`border-t pt-8` 分隔的交互实验室。
6. 交互组件需支持单步、上一步、自动演示、重置；自动播放使用 `runRef` 防止竞态。

## 新增笔记流程

1. 在 `src/notes/` 创建 `XxxNote.tsx`，导出笔记组件。
2. 在 `src/data/notes.ts` 顶部按字母序添加 import。
3. 在 `NOTES` 数组追加条目：`id`、`chapter`、`category`、`title`、`summary`、`readTime`、`updatedAt`、`component`；算法类笔记的 `category` 统一填写 `数据结构与算法`。
4. 运行 `cmd /c "npm run build"` 验证。
