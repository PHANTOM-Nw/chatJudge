# WS-2 去掉评论区自动生成的 3 条模拟评论

| 项 | 值 |
|---|---|
| Issue | WS-2（0729需求），parent issue id `662644b2-6e77-4a76-81dc-46416d2d3c56` |
| 状态 | 已完成 |
| 时间范围 | 2026-07-29 ~ 2026-07-29 |
| 集成分支 | `PHANTOM-Nw:ws-6-comment-flow-tests`（见「集成分支说明」） |
| 关联 PR | [PR #1](https://github.com/JJJJoker/chatJudge/pull/1)（已合并）、[PR #2](https://github.com/JJJJoker/chatJudge/pull/2)（待人工提交/合并，创建命令已由人工执行） |

## 1. 需求背景与目标

原始诉求（提出人 `61093073-ced9-4815-8a52-24dda593a604`）：「能不能把评论区自动生成的三条评论去掉」。

技术研判确认：这 3 条并非前端占位内容，而是每次「生成新评价」成功后，后端额外调用大模型（`qwen-max`）生成 3 条文本并写入数据库的顶级 `AI` 评论。目标是停止这条自动生成 + 写库的链路，同时不影响：

- 历史帖子已经生成的评论（保留，不清理、不迁移）
- 评论区的查询、展示能力
- 真实用户发表评论后，AI 对该评论的嵌套回复（`generateCommentReply`，`parentId` 指向用户评论）

## 2. 澄清过程中确定的决策

| 问题 | 最终结论 | 谁定的 |
|---|---|---|
| 是否删除历史帖子已有的模拟评论 | 不删除、不迁移，数据没有「模拟评论来源」字段，无法无歧义识别，直接按 `authorType=AI` 清理有误删风险 | 技术研判与需求评审助手，评审阶段结论 |
| 是否同时取消用户评论后的 AI 回复 | 保留，只移除新帖子自动生成的 3 条顶级评论，这条能力独立且互不影响 | 同上 |
| 回归测试是否引入 Vitest | 最初方案计划引入 Vitest；提出人明确否决（「换个更轻的方案」），改为零新增依赖的 `node:test` + 仓库已有的 `tsx` | 提出人 `61093073-ced9-4815-8a52-24dda593a604`，见 WS-3 评论 2026-07-29T07:26:12Z |
| `.env.example` 中形似真实密钥的值 | 判定为已泄露，需人工在阿里云百炼控制台吊销并重新签发；不重写 git 历史（仓库已公开、已被 fork，重写不能替代吊销） | 架构负责人提出，提出人确认「手工注销key已完成」，见 WS-3 评论 2026-07-29T07:33:16Z / 07:34:43Z |
| `bailian.ts` 占位符哨兵字符串与 `.env.example` 不一致 | 按架构负责人建议修改 `.env.example` 对齐哨兵值，派生为独立任务 WS-7，不并入 WS-6 | 架构负责人，提出人认可 |

## 3. 范围

**本期做了什么**

- 移除「新评价生成成功 → 调用模型生成 3 条模拟评论 → 写入顶级 `AI` 评论」的整条链路及相关死代码。
- 补齐评论链路（评价生成 / 评论 CRUD）的自动化回归测试。

**明确不做什么（以及为什么）**

- 不删除、不迁移历史评论数据 —— 无法无歧义识别模拟评论来源，强删风险高于收益。
- 不下线评论区、不取消真实用户评论后的 AI 嵌套回复 —— 与本次诉求无关，且是独立能力。
- 不新增配置开关（如 `ENABLE_MOCK_COMMENTS`）—— 本期是直接下线，不是可切换特性。
- 不引入新的测试框架/第三方依赖 —— 提出人明确要求最轻方案。
- 不顺手修复前端三个文件的存量 lint error（3 error / 6 warning）—— 视为独立的前端任务，不混入本需求范围。
- `.env.example` 占位符对齐（WS-7）与本需求核心范围无关，是评审过程中顺带发现并派生的独立任务，不并入 Stage 1/2。

## 4. 技术方案要点

- **Stage 1（移除链路）**：物理删除 `generate-evaluation/route.ts` 中的 `generateMockComments` 调用与写入循环，以及 `bailian.ts` 中该函数的实现；保留 `analyzeChatImage`、`generateCommentReply`、`PersonaConfig`、`axios` 等仍被使用的部分。方案选型对比过「保留函数用硬编码禁用」，因会留下死代码与不可观测的开关风险而否决，选择直接删除。完整方案见 issue 评论（父 issue 2026-07-29T06:29:27Z）。
- **Stage 2（回归测试）**：原计划引入 Vitest，被提出人否决后改为 Node 内置 `node:test` + 仓库已有的 `tsx`，零新增依赖。架构负责人先行 spike 验证可行性（`@/` 路径别名解析、`mock.module()` 替换 `prisma`/`bailian`、`route.test.ts` 不进入 Next 路由表），确认后再派单实施，避免走死路。实施中额外踩坑并修正：mock 模块需在动态 `import()` 路由之前建立（因仓库非 ESM，`tsx` 转 CJS 后顶层 await 不可用，改用 `before()` 钩子内动态 import）；`mock.module()` 用 `{ exports }` 而非已废弃的 `{ namedExports }`；测试类型用局部 interface + `unknown` 收窄，避免 `any` 触发 lint 基线。完整方案见 issue 评论（WS-4 评论 2026-07-29T07:30:57Z）。

## 5. 任务拆解与完成情况

| Stage | 子任务 | 子 issue 编号 | 提交范围 | 状态 |
|---|---|---|---|---|
| 1 | 移除新评价的 3 条顶级 AI 模拟评论链路 | WS-3（含孙任务 WS-5：后端实施） | `src/app/api/generate-evaluation/route.ts`、`src/lib/bailian.ts`，提交 `0f6d9b2` | 完成，PR #1 已合并（`8a1a8be`） |
| 2 | 补齐新帖零评论与真实用户评论回归测试 | WS-4（含孙任务 WS-6：后端实施） | 新增 `src/app/api/generate-evaluation/route.test.ts`、`src/app/api/comments/route.test.ts`，`package.json` 新增 `test` 脚本，提交 `0e85f2e` | 完成，PR #2 已创建（创建命令由人工执行），待人工合并 |

派生但不属于本需求核心范围的任务：WS-7「对齐 `.env.example` 占位符与 `bailian.ts` 哨兵字符串」，分支 `ws-7-align-env-example-placeholder`（提交 `9350be5`），由 WS-3 评审过程中顺带发现并派单，未在本需求的 Stage 1/2 计划内，具体状态未在父 issue 的任务树中追踪到，视为「信息缺失：WS-7 的子 issue 编号与最终验收状态」。

## 6. 实际改动

- `src/app/api/generate-evaluation/route.ts`：移除 `generateMockComments` 导入、调用及其后的 `prisma.comment.create` 写入循环；图片评价、帖子状态更新（`completed`/`failed`）与响应契约不变。
- `src/lib/bailian.ts`：删除 `generateMockComments` 导出实现；`analyzeChatImage`、`generateCommentReply` 保持不变。
- `package.json`：新增 `"test": "node --import tsx --experimental-test-module-mocks --test \"src/**/*.test.ts\""`，不新增/不改动任何 dependency 或 devDependency，`package-lock.json` 无变化。
- 新增 `src/app/api/generate-evaluation/route.test.ts`：覆盖评价成功（断言 `comment.create` 调用 0 次）、评价失败 500、参数校验等用例。
- 新增 `src/app/api/comments/route.test.ts`：覆盖新帖零评论、`USER` 顶级评论写入、`AI` 子评论 `parentId` 严格挂载、AI 回复抛错时用户评论仍保留等用例。

## 7. 评审中发现并修复的问题

- 架构负责人在校验 Stage 1 方案时指出：`generateMockComments` 原本在 `analyzeChatImage` 之后、`chatPost.update` 之前调用，删除时必须保持 update / 响应 / `catch (aiError)` 三块原有顺序，否则会连带改变评价失败分支的行为——已写入实施子 issue（WS-5）的「必须保持不变」清单并落实。
- Stage 2 spike 阶段修正了原技术路线里「顶层 `await import()`」表述不严谨的问题：仓库非 ESM，`tsx` 转 CJS 后顶层 await 不可用，改为 `before()` 钩子内动态 import，mock 建立时机的约束（先于路由加载）未被破坏。
- 代码评审助手在 PR #2 head `0e85f2e` 上独立复跑测试、构建、lint，确认 lint 保持基线 `9 problems (3 errors, 6 warnings)` 无新增，非仅采信自述。
- 评审过程中发现 `.env.example` 提交了形似真实密钥的值，判定为已泄露并推动人工吊销/重新签发（见「决策」表）；同时发现该文件占位符值与 `bailian.ts` 的哨兵字符串不一致，派生为独立任务 WS-7。

## 8. 遗留项与后续建议

- 测试脚本依赖 `--experimental-test-module-mocks`，要求 Node ≥ 22.3，但仓库未设置 `engines` 字段、无 `.nvmrc`、无 CI 配置固定 Node 版本；在 Node 20 环境下 `npm test` 会因未知 flag 直接失败。建议后续单独立项固定 Node 版本。
- 现有 3 个 lint error / 6 个 warning 为存量问题，本需求明确不处理，建议另开前端专项任务。
- `GET /api/comments` 的「只返回顶级评论」过滤目前只被空数组用例覆盖，真实的多层嵌套结构组装未被断言。
- 测试里 `generateCommentReply` 的 mock 只声明 2 个参数，真实路由传 3 个（含人设），当前断言未覆盖「AI 回复必须使用帖子对应人设」这条契约。
- Stage 2（WS-6）使用的是独立分支 `ws-6-comment-flow-tests` 而非需求级统一集成分支——本需求在「一条需求一条集成分支」规范生效前已按两阶段分支推进（`ws-5-remove-mock-comments` → 合并 → `ws-6-comment-flow-tests`），与 WS-5/PR #1 同一路径，属历史遗留的既定做法，仅作记录，不建议为此单独返工。
- WS-7（`.env.example` 占位符对齐，分支 `ws-7-align-env-example-placeholder`，提交 `9350be5`）与本需求核心范围无关，其子 issue 编号与最终验收状态未能在父 issue 的任务树中追踪到：`[信息缺失：WS-7 的子 issue 编号、指派对象与最终验收/PR 状态]`。
- `.env.example` 中曾经泄露的密钥格式内容仅按人工确认「手工注销key已完成」记录，本文档未对该密钥的实际吊销结果做二次核实（不在归档助手权限范围内）。
