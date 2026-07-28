import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// GET - 获取帖子列表
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '12');
    const sort = searchParams.get('sort') || 'newest';
    const search = searchParams.get('search') || '';

    const skip = (page - 1) * limit;

    // 构建查询条件
    const where = {
      status: 'completed',
      ...(search && {
        OR: [
          { description: { contains: search } },
          { aiEvaluation: { contains: search } },
          { personaName: { contains: search } },
        ]
      })
    };

    // 排序
    const orderBy: Record<string, 'asc' | 'desc'> = sort === 'popular' 
      ? { likes: 'desc' } 
      : { createdAt: 'desc' };

    const [posts, total] = await Promise.all([
      prisma.chatPost.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: {
          _count: {
            select: {
              comments: true,
              interactions: true,
            }
          }
        }
      }),
      prisma.chatPost.count({ where })
    ]);

    return NextResponse.json({
      posts,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      }
    });
  } catch (error) {
    console.error('获取帖子列表失败:', error);
    return NextResponse.json({ error: '获取帖子列表失败' }, { status: 500 });
  }
}

// POST - 点赞/分享
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { postId, action } = body;

    if (!postId) {
      return NextResponse.json({ error: '缺少帖子ID' }, { status: 400 });
    }

    if (action === 'like') {
      await prisma.chatPost.update({
        where: { id: postId },
        data: { likes: { increment: 1 } }
      });
      await prisma.interaction.create({
        data: { postId, type: 'like' }
      });
    } else if (action === 'share') {
      await prisma.chatPost.update({
        where: { id: postId },
        data: { shares: { increment: 1 } }
      });
      await prisma.interaction.create({
        data: { postId, type: 'share' }
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('操作失败:', error);
    return NextResponse.json({ error: '操作失败' }, { status: 500 });
  }
}
