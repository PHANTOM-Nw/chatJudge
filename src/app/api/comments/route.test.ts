/**
 * 评论接口回归测试。
 *
 * 覆盖:新帖初始零评论、真实用户评论写入、AI 嵌套回复的 parentId 指向、
 * 以及 AI 回复生成失败时用户评论仍然保留。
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
}

interface PostRecord {
  id: string;
  personaId: string | null;
  ocrText: string | null;
  aiEvaluation: string | null;
}

interface CommentCreateData {
  postId: string;
  content: string;
  authorType: string;
  authorName: string;
  authorAvatar: string | null;
  parentId: string | null;
}

type CommentRecord = CommentCreateData & { id: string };

const PERSONA: PersonaRecord = {
  id: 'persona-1',
  name: '毒舌评委',
  systemPrompt: '你是一个毒舌评委',
  personality: '毒舌',
  avatarEmoji: '🔥',
  isActive: true,
};

const POST_ID = 'post-1';

const POST_RECORD: PostRecord = {
  id: POST_ID,
  personaId: PERSONA.id,
  ocrText: 'A: 在吗\nB: 不在',
  aiEvaluation: '这段聊天槽点很多',
};

const state = {
  comments: [] as CommentRecord[],
};

// 模块在同一文件内只加载一次,用例之间靠重置这个可变实现来隔离
let replyImpl: (evaluation: string, userContent: string) => Promise<string>;

const prismaMock = {
  aIPersona: {
    findUnique: async ({ where }: { where: { id: string } }) =>
      where.id === PERSONA.id ? PERSONA : null,
    findFirst: async () => PERSONA,
  },
  chatPost: {
    findUnique: async ({ where }: { where: { id: string } }) =>
      where.id === POST_RECORD.id ? POST_RECORD : null,
  },
  comment: {
    findMany: async ({ where }: { where: { postId: string } }) =>
      state.comments
        .filter((item) => item.postId === where.postId)
        .map((item) => ({ ...item, replies: [] })),
    create: async ({ data }: { data: CommentCreateData }) => {
      const comment: CommentRecord = { id: `comment-${state.comments.length + 1}`, ...data };
      state.comments.push(comment);
      return { ...comment };
    },
  },
};

// mock 必须在动态 import 路由之前建立
mockModule('@/lib/prisma', { exports: { prisma: prismaMock } });
mockModule('@/lib/bailian', {
  exports: {
    generateCommentReply: (evaluation: string, userContent: string) =>
      replyImpl(evaluation, userContent),
  },
});

// 路由必须在 mock 建立之后再动态载入,顶层静态 import 会先加载真实模块
let GET: typeof import('./route').GET;
let POST: typeof import('./route').POST;

before(async () => {
  ({ GET, POST } = await import('./route'));
});

function getRequest(query: string): NextRequest {
  return new Request(`http://localhost/api/comments${query}`) as unknown as NextRequest;
}

function postRequest(body: unknown): NextRequest {
  return new Request('http://localhost/api/comments', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }) as unknown as NextRequest;
}

beforeEach(() => {
  state.comments = [];
  replyImpl = async () => '你俩这聊天记录我看笑了';
});

describe('GET /api/comments', () => {
  it('新帖子没有任何评论时返回空数组', async () => {
    const res = await GET(getRequest(`?postId=${POST_ID}`));

    assert.equal(res.status, 200);
    const body = (await res.json()) as { comments: CommentRecord[] };
    assert.deepEqual(body.comments, []);
  });

  it('缺少 postId 时返回 400', async () => {
    const res = await GET(getRequest(''));

    assert.equal(res.status, 400);
  });
});

describe('POST /api/comments', () => {
  it('用户评论写入为 authorType=USER 的顶级评论', async () => {
    const res = await POST(
      postRequest({
        postId: POST_ID,
        content: '这也太真实了',
        authorName: '路人甲',
        triggerAiReply: false,
      }),
    );

    assert.equal(res.status, 200);
    assert.equal(state.comments.length, 1);

    const [userComment] = state.comments;
    assert.equal(userComment.postId, POST_ID);
    assert.equal(userComment.content, '这也太真实了');
    assert.equal(userComment.authorType, 'USER');
    assert.equal(userComment.authorName, '路人甲');
    assert.equal(userComment.parentId, null);

    const body = (await res.json()) as { comment: CommentRecord };
    assert.equal(body.comment.id, userComment.id);
  });

  it('启用 AI 回复时,AI 评论作为该用户评论的子评论写入', async () => {
    const res = await POST(postRequest({ postId: POST_ID, content: '这也太真实了' }));

    assert.equal(res.status, 200);
    assert.equal(state.comments.length, 2);

    const [userComment, aiComment] = state.comments;
    assert.equal(userComment.authorType, 'USER');
    assert.equal(userComment.parentId, null);

    assert.equal(aiComment.authorType, 'AI');
    assert.equal(aiComment.postId, POST_ID);
    assert.equal(aiComment.content, '你俩这聊天记录我看笑了');
    assert.equal(aiComment.authorName, PERSONA.name);
    // 关键回归断言:AI 回复必须嵌套在用户评论下
    assert.equal(aiComment.parentId, userComment.id);
  });

  it('AI 回复生成抛错时用户评论仍保留,接口仍返回该用户评论', async () => {
    replyImpl = async () => {
      throw new Error('百炼调用失败');
    };

    const res = await POST(postRequest({ postId: POST_ID, content: '这也太真实了' }));

    assert.equal(res.status, 200);
    assert.equal(state.comments.length, 1);
    assert.equal(state.comments[0].authorType, 'USER');

    const body = (await res.json()) as { comment: CommentRecord };
    assert.equal(body.comment.id, state.comments[0].id);
    assert.equal(body.comment.authorType, 'USER');
  });

  it('缺少 postId 或 content 时返回 400 且不写入评论', async () => {
    const res = await POST(postRequest({ postId: POST_ID }));

    assert.equal(res.status, 400);
    assert.equal(state.comments.length, 0);
  });
});
