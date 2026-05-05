import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { PlatformType } from '@/modules/plugin-system'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'DroneDelivery - 无人机配送指挥系统',
  description: '基于 Next.js + TypeScript 的无人机配送指挥系统，支持 3D 航迹渲染、多机避障冲突检测、飞行黑匣子同步中枢',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="zh-CN">
      <body className={inter.className}>{children}</body>
    </html>
  )
}
