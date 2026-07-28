import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { generateCommentReply } from '@/lib/bailian';

// GET - 获取帖子的评论
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const postId = searchParams.get('postId');

    if (!postId) {
      return NextResponse.json({ error: '缺少帖子ID' }, { status: 400 });
    }

    const comments = await prisma.comment.findMany({
      where: { postId },
      orderBy: { createdAt: 'asc' },
      include: {
        replies: {
          orderBy: { createdAt: 'asc' },
          include: {
            replies: {
              orderBy: { createdAt: 'asc' }
            }
          }
        }
      }
    });

    // 只返回顶级评论(没有parentId的)
    const topLevelComments = comments.filter(c => !c.parentId);

    return NextResponse.json({ comments: topLevelComments });
  } catch (error) {
    console.error('获取评论失败:', error);
    return NextResponse.json({ error: '获取评论失败' }, { status: 500 });
  }
}

// POST - 创建评论
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { postId, content, authorName, parentId, triggerAiReply } = body;

    if (!postId || !content) {
      return NextResponse.json({ error: '缺少必要参数' }, { status: 400 });
    }

    // 创建用户评论
    const comment = await prisma.comment.create({
      data: {
        postId,
        content,
        authorType: 'USER',
        authorName: authorName || '匿名用户',
        authorAvatar: '👤',
        parentId: parentId || null,
      },
    });

    // 如果触发AI回复
    if (triggerAiReply !== false) {
      try {
        // 获取帖子信息
        const post = await prisma.chatPost.findUnique({ where: { id: postId } });
        
        // 获取人设
        let persona;
        if (post?.personaId) {
          persona = await prisma.aIPersona.findUnique({ where: { id: post.personaId } });
        }
        if (!persona) {
          persona = await prisma.aIPersona.findFirst({ where: { isActive: true } });
        }

        if (persona && post) {
          // 生成AI回复
          const aiReply = await generateCommentReply(
            post.aiEvaluation || post.ocrText || '',
            content,
            {
              id: persona.id,
              name: persona.name,
              systemPrompt: persona.systemPrompt,
              personality: persona.personality,
            }
          );

          // 创建AI回复评论
          await prisma.comment.create({
            data: {
              postId,
              content: aiReply,
              authorType: 'AI',
              authorName: persona.name,
              authorAvatar: persona.avatarEmoji || '🤖',
              parentId: comment.id,
            },
          });
        }
      } catch (aiError) {
        console.error('AI回复生成失败:', aiError);
        // AI回复失败不影响用户评论
      }
    }

    return NextResponse.json({ comment });
  } catch (error) {
    console.error('评论创建失败:', error);
    return NextResponse.json({ error: '评论创建失败' }, { status: 500 });
  }
}
