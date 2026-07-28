import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { analyzeChatImage, generateMockComments } from '@/lib/bailian';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { imageUrl, imageUrls, description, background, personaId } = body;

    // 兼容单图和多图
    const urls: string[] = imageUrls && imageUrls.length > 0
      ? imageUrls
      : imageUrl ? [imageUrl] : [];

    if (urls.length === 0) {
      return NextResponse.json({ error: '请提供图片URL' }, { status: 400 });
    }

    // 获取AI人设
    let persona;
    if (personaId) {
      persona = await prisma.aIPersona.findUnique({ where: { id: personaId } });
    }
    
    if (!persona) {
      // 使用第一个活跃的人设
      persona = await prisma.aIPersona.findFirst({
        where: { isActive: true },
        orderBy: { sort: 'asc' }
      });
    }

    if (!persona) {
      return NextResponse.json({ error: '未找到可用的AI人设,请先在人设管理中创建' }, { status: 400 });
    }

    // 创建帖子记录 (多图存储为JSON数组字符串)
    const storedImageUrl = urls.length === 1 ? urls[0] : JSON.stringify(urls);
    const post = await prisma.chatPost.create({
      data: {
        imageUrl: storedImageUrl,
        description: description || null,
        background: background || null,
        personaId: persona.id,
        personaName: persona.name,
        status: 'processing',
      },
    });

    // 调用AI分析图片(传递所有图片URL)
    try {
      const result = await analyzeChatImage(urls, {
        id: persona.id,
        name: persona.name,
        systemPrompt: persona.systemPrompt,
        personality: persona.personality,
      }, description, background);

      // 生成模拟评论
      const mockComments = await generateMockComments(
        result.evaluation,
        {
          id: persona.id,
          name: persona.name,
          systemPrompt: persona.systemPrompt,
          personality: persona.personality,
        },
        3
      );

      // 更新帖子
      const updatedPost = await prisma.chatPost.update({
        where: { id: post.id },
        data: {
          ocrText: result.ocrText,
          aiEvaluation: result.evaluation,
          status: 'completed',
        },
      });

      // 创建AI评论
      for (const commentText of mockComments) {
        await prisma.comment.create({
          data: {
            postId: post.id,
            content: commentText,
            authorType: 'AI',
            authorName: persona.name,
            authorAvatar: persona.avatarEmoji || '🤖',
          },
        });
      }

      return NextResponse.json({
        postId: post.id,
        post: updatedPost,
      });
    } catch (aiError) {
      // AI调用失败,更新状态
      await prisma.chatPost.update({
        where: { id: post.id },
        data: {
          status: 'failed',
          aiEvaluation: `AI分析失败: ${aiError instanceof Error ? aiError.message : '未知错误'}`,
        },
      });

      return NextResponse.json({
        postId: post.id,
        error: 'AI分析失败,请稍后重试',
      }, { status: 500 });
    }
  } catch (error) {
    console.error('评价生成失败:', error);
    return NextResponse.json({ error: '服务器错误,请稍后重试' }, { status: 500 });
  }
}
