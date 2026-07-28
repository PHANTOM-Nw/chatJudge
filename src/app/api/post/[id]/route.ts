import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// GET /api/post/[id] - 获取单个帖子详情
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    const post = await prisma.chatPost.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            comments: true,
            interactions: true,
          }
        }
      }
    });

    if (!post) {
      return NextResponse.json({ error: '帖子不存在' }, { status: 404 });
    }

    return NextResponse.json({ post });
  } catch (error) {
    console.error('获取帖子详情失败:', error);
    return NextResponse.json({ error: '获取帖子详情失败' }, { status: 500 });
  }
}
