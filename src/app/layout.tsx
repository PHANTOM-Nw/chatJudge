import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ChatJudge - AI聊天评价",
  description: "上传聊天截图,让AI帮你评评理!多种AI人格,犀利点评,一键生成小红书风格评价页面",
  keywords: "聊天记录,AI评价,截图识别,聊天评价,小红书风格",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="zh-CN"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* 导航栏 */}
        <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <Link href="/" className="flex items-center gap-2">
                <span className="text-2xl">💬</span>
                <span className="text-xl font-bold bg-gradient-to-r from-red-500 to-pink-500 bg-clip-text text-transparent">
                  ChatJudge
                </span>
              </Link>
              <nav className="flex items-center gap-6">
                <Link href="/" className="text-gray-600 hover:text-gray-900 transition-colors text-sm font-medium">
                  首页
                </Link>
                <Link href="/upload" className="btn-primary text-sm py-2 px-5">
                  上传截图
                </Link>
                <Link href="/admin/personas" className="text-gray-600 hover:text-gray-900 transition-colors text-sm font-medium">
                  AI人设
                </Link>
              </nav>
            </div>
          </div>
        </header>

        {/* 主内容 */}
        <main className="flex-1">
          {children}
        </main>

        {/* 底部 */}
        <footer className="border-t border-gray-100 py-8 bg-white">
          <div className="max-w-7xl mx-auto px-4 text-center text-sm text-gray-500">
            <p>ChatJudge - 让AI帮你评评理 | 仅供娱乐参考,请勿当真</p>
            <p className="mt-1">上传图片即表示您已阅读并同意我们的隐私政策</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
