import { NextRequest, NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const files = formData.getAll('file') as File[];

    if (!files || files.length === 0) {
      return NextResponse.json({ error: '请上传图片文件' }, { status: 400 });
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    const maxSize = 5 * 1024 * 1024;
    const uploadDir = path.join(process.cwd(), 'public', 'uploads');
    await mkdir(uploadDir, { recursive: true });

    const results: { url: string; filename: string; size: number; type: string }[] = [];

    for (const file of files) {
      if (!allowedTypes.includes(file.type)) {
        return NextResponse.json({ error: `文件 ${file.name} 格式不支持,仅支持 JPG、PNG、GIF、WebP` }, { status: 400 });
      }
      if (file.size > maxSize) {
        return NextResponse.json({ error: `图片 ${file.name} 超过5MB限制` }, { status: 400 });
      }

      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);
      const ext = path.extname(file.name) || '.jpg';
      const filename = `${uuidv4()}${ext}`;
      const filepath = path.join(uploadDir, filename);
      await writeFile(filepath, buffer);

      results.push({
        url: `/uploads/${filename}`,
        filename,
        size: file.size,
        type: file.type,
      });
    }

    // 返回兼容格式: 单图返回url, 多图返回urls数组
    if (results.length === 1) {
      return NextResponse.json({ url: results[0].url, urls: [results[0].url], filename: results[0].filename, size: results[0].size, type: results[0].type });
    }
    return NextResponse.json({ urls: results.map(r => r.url), files: results });
  } catch (error) {
    console.error('上传失败:', error);
    return NextResponse.json({ error: '上传失败,请稍后重试' }, { status: 500 });
  }
}
