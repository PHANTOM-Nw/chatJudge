// 图片URL辅助函数 - 处理basePath前缀
// 数据库中存储的图片URL格式: /uploads/xxx.png
// 但Next.js basePath为/chatjudge, 静态文件访问需要: /chatjudge/uploads/xxx.png

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '/chatjudge';

/**
 * 将数据库中的图片URL转为可访问的完整路径
 * 例: /uploads/xxx.png -> /chatjudge/uploads/xxx.png
 */
export function imageUrl(url: string): string {
  if (!url) return '';
  // 已经是完整URL(http/https开头)
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  // 已经有basePath前缀
  if (url.startsWith(BASE_PATH + '/')) {
    return url;
  }
  // 加上basePath前缀
  return `${BASE_PATH}${url.startsWith('/') ? '' : '/'}${url}`;
}

/**
 * 解析图片字段(兼容单图字符串和多图JSON数组)
 * 返回处理过basePath的URL数组
 */
export function parseImageUrls(imageUrlField: string): string[] {
  if (!imageUrlField) return [];
  if (imageUrlField.startsWith('[')) {
    try {
      const arr = JSON.parse(imageUrlField);
      if (Array.isArray(arr)) {
        return arr.map((u: string) => imageUrl(u));
      }
    } catch {
      return [imageUrl(imageUrlField)];
    }
  }
  return [imageUrl(imageUrlField)];
}

/**
 * 获取第一张图片的URL(用于缩略图)
 */
export function getFirstImage(imageUrlField: string): string {
  if (!imageUrlField) return '';
  if (imageUrlField.startsWith('[')) {
    try {
      const arr = JSON.parse(imageUrlField);
      if (Array.isArray(arr) && arr.length > 0) {
        return imageUrl(arr[0]);
      }
    } catch {
      return imageUrl(imageUrlField);
    }
  }
  return imageUrl(imageUrlField);
}
