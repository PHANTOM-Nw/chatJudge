import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// GET - 获取所有AI人设
export async function GET() {
  try {
    const personas = await prisma.aIPersona.findMany({
      orderBy: { sort: 'asc' },
    });
    return NextResponse.json({ personas });
  } catch (error) {
    console.error('获取人设列表失败:', error);
    return NextResponse.json({ error: '获取人设列表失败' }, { status: 500 });
  }
}

// POST - 创建AI人设
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, description, personality, systemPrompt, avatarEmoji } = body;

    if (!name || !personality || !systemPrompt) {
      return NextResponse.json({ error: '名称、性格和系统提示词为必填项' }, { status: 400 });
    }

    const persona = await prisma.aIPersona.create({
      data: {
        name,
        description: description || null,
        personality,
        systemPrompt,
        avatarEmoji: avatarEmoji || '🤖',
        avatarUrl: null,
        isActive: true,
      },
    });

    return NextResponse.json({ persona });
  } catch (error) {
    console.error('创建人设失败:', error);
    return NextResponse.json({ error: '创建人设失败' }, { status: 500 });
  }
}

// PUT - 更新AI人设
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, name, description, personality, systemPrompt, avatarEmoji, isActive } = body;

    if (!id) {
      return NextResponse.json({ error: '缺少人设ID' }, { status: 400 });
    }

    const persona = await prisma.aIPersona.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(personality !== undefined && { personality }),
        ...(systemPrompt !== undefined && { systemPrompt }),
        ...(avatarEmoji !== undefined && { avatarEmoji }),
        ...(isActive !== undefined && { isActive }),
      },
    });

    return NextResponse.json({ persona });
  } catch (error) {
    console.error('更新人设失败:', error);
    return NextResponse.json({ error: '更新人设失败' }, { status: 500 });
  }
}

// DELETE - 删除AI人设
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: '缺少人设ID' }, { status: 400 });
    }

    await prisma.aIPersona.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('删除人设失败:', error);
    return NextResponse.json({ error: '删除人设失败' }, { status: 500 });
  }
}
