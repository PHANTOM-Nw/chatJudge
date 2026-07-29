/**
 * 评价生成接口回归测试。
 *
 * 核心目标：评价成功链路不再写入任何评论(Stage 1 移除的 3 条顶级 AI 模拟评论不会回归)。
 * 通过 mock.module 替换 Prisma 与百炼封装,不访问真实数据库、不调用真实上游、不依赖任何密钥。
 */
import assert from 'node:assert/strict';
import { before, beforeEach, describe, it, mock } from 'node:test';
import type { NextRequest } from 'next/server';

// @types/node 20 尚未收录 Node 24 的 exports 选项(namedExports 已废弃),收窄后转发
interface ModuleMockOptions {
  exports: Record<string, unknown>;
}
const mockModule = mock.module.bind(mock) as unknown as (
  specifier: string,
  options: ModuleMockOptions,
) => void;

// 仅描述被测路由真正用到的字段
interface PersonaRecord {
  id: string;
  name: string;
  systemPrompt: string;
  personality: string;
  avatarEmoji: string | null;
  isActive: boolean;
  sort: number;
}

interface PostRecord {
  id: string;
  imageUrl: string;
  description: string | null;
  background: string | null;
  personaId: string | null;
  personaName: string | null;
  ocrText: string | null;
  aiEvaluation: string | null;
  status: string;
}

interface CommentCreateData {
  postId: string;
  content: string;
  authorType: string;
  authorName: string;
  authorAvatar: string | null;
  parentId: string | null;
}

interface AnalyzeResult {
  evaluation: string;
  ocrText: string;
}

const PERSONA: PersonaRecord = {
  id: 'persona-1',
  name: '毒舌评委',
  systemPrompt: '你是一个毒舌评委',
  personality: '毒舌',
  avatarEmoji: '🔥',
  isActive: true,
  sort: 0,
};

const state = {
  posts: [] as PostRecord[],
  commentCreates: [] as CommentCreateData[],
  postSeq: 0,
};

// 模块在同一文件内只加载一次,用例之间靠重置这两个可变实现来隔离
let analyzeImpl: () => Promise<AnalyzeResult>;

const prismaMock = {
  aIPersona: {
    findUnique: async ({ where }: { where: { id: string } }) =>
      where.id === PERSONA.id ? PERSONA : null,
    findFirst: async () => PERSONA,
  },
  chatPost: {
    create: async ({ data }: { data: Partial<PostRecord> }) => {
      state.postSeq += 1;
      const post: PostRecord = {
        id: `post-${state.postSeq}`,
        imageUrl: '',
        description: null,
        background: null,
        personaId: null,
        personaName: null,
        ocrText: null,
        aiEvaluation: null,
        status: 'pending',
        ...data,
      };
      state.posts.push(post);
      return { ...post };
    },
    update: async ({ where, data }: { where: { id: string }; data: Partial<PostRecord> }) => {
      const post = state.posts.find((item) => item.id === where.id);
      if (!post) {
        throw new Error(`未知帖子: ${where.id}`);
      }
      Object.assign(post, data);
      return { ...post };
    },
  },
  comment: {
    create: async ({ data }: { data: CommentCreateData }) => {
      state.commentCreates.push(data);
      return { id: `comment-${state.commentCreates.length}`, ...data };
    },
  },
};

// mock 必须在动态 import 路由之前建立
mockModule('@/lib/prisma', { exports: { prisma: prismaMock } });
mockModule('@/lib/bailian', { exports: { analyzeChatImage: () => analyzeImpl() } });

// 路由必须在 mock 建立之后再动态载入,顶层静态 import 会先加载真实模块
let POST: typeof import('./route').POST;

before(async () => {
  ({ POST } = await import('./route'));
});

function jsonRequest(body: unknown): NextRequest {
  return new Request('http://localhost/api/generate-evaluation', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }) as unknown as NextRequest;
}

describe('POST /api/generate-evaluation', () => {
  beforeEach(() => {
    state.posts = [];
    state.commentCreates = [];
    state.postSeq = 0;
    analyzeImpl = async () => ({
      evaluation: '这段聊天槽点很多',
      ocrText: 'A: 在吗\nB: 不在',
    });
  });

  it('评价成功时返回 { postId, post },帖子写入评价内容,且不创建任何评论', async () => {
    const res = await POST(
      jsonRequest({
        imageUrl: '/uploads/chat.png',
        description: '评评理',
        personaId: PERSONA.id,
      }),
    );

    assert.equal(res.status, 200);

    const body = (await res.json()) as { postId: string; post: PostRecord };
    assert.equal(typeof body.postId, 'string');
    assert.equal(body.post.id, body.postId);
    assert.equal(body.post.status, 'completed');
    assert.equal(body.post.ocrText, 'A: 在吗\nB: 不在');
    assert.equal(body.post.aiEvaluation, '这段聊天槽点很多');

    // 关键回归断言:新帖完成评价后评论数为 0
    assert.equal(state.commentCreates.length, 0);
  });

  it('图片评价失败时帖子置为 failed 并返回 500,同样不创建评论', async () => {
    analyzeImpl = async () => {
      throw new Error('上游超时');
    };

    const res = await POST(jsonRequest({ imageUrls: ['/uploads/a.png', '/uploads/b.png'] }));

    assert.equal(res.status, 500);

    const body = (await res.json()) as { postId: string; error: string };
    const post = state.posts.find((item) => item.id === body.postId);
    assert.equal(post?.status, 'failed');
    assert.equal(state.commentCreates.length, 0);
  });

  it('缺少图片时返回 400,不创建帖子也不创建评论', async () => {
    const res = await POST(jsonRequest({ description: '评评理' }));

    assert.equal(res.status, 400);
    assert.equal(state.posts.length, 0);
    assert.equal(state.commentCreates.length, 0);
  });
});
