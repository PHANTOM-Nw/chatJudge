// API路径前缀,兼容basePath配置
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '/chatjudge';

export function api(path: string): string {
  // 如果path已经是完整路径(含basePath),直接返回
  if (path.startsWith(BASE_PATH + '/')) return path;
  // 加上basePath前缀
  return `${BASE_PATH}${path.startsWith('/') ? '' : '/'}${path}`;
}
