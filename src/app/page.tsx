'use client'

import { useState } from 'react'
import dynamic from 'next/dynamic'
import { PluginProvider, PlatformType, DroneStatusWidget, ConflictAlertWidget } from '@/modules/plugin-system'
import {
  Drone,
  DroneState,
  ConflictInfo,
  FlightLogEntry,
  DroneStatus,
  ConflictType,
  ConflictSeverity,
  ConflictStatus,
} from '@/types'

const ThreeDScene = dynamic(() => import('@/components/ThreeDScene'), {
  ssr: false,
})

const mockDrones: Drone[] = [
  {
    id: 'drone-001',
    name: '配送机-001',
    model: 'DJI M300',
    maxPayload: 2.5,
    maxFlightTime: 40,
    maxSpeed: 15,
  },
  {
    id: 'drone-002',
    name: '配送机-002',
    model: 'DJI M300',
    maxPayload: 2.5,
    maxFlightTime: 40,
    maxSpeed: 15,
  },
  {
    id: 'drone-003',
    name: '配送机-003',
    model: 'DJI Mini 3',
    maxPayload: 1.0,
    maxFlightTime: 47,
    maxSpeed: 16,
  },
]

const mockDroneStates: Record<string, DroneState> = {
  'drone-001': {
    droneId: 'drone-001',
    position: {
      lat: 39.9042,
      lng: 116.4074,
      alt: 120,
    },
    velocity: { x: 8, y: 2, z: 0 },
    heading: 45,
    batteryLevel: 85,
    status: DroneStatus.CRUISING,
    currentWaypoint: 3,
    totalWaypoints: 8,
    estimatedArrival: Date.now() + 1800000,
    timestamp: Date.now(),
  },
  'drone-002': {
    droneId: 'drone-002',
    position: {
      lat: 39.9052,
      lng: 116.4084,
      alt: 0,
    },
    velocity: { x: 0, y: 0, z: 0 },
    heading: 0,
    batteryLevel: 100,
    status: DroneStatus.IDLE,
    currentWaypoint: 0,
    totalWaypoints: 0,
    estimatedArrival: undefined,
    timestamp: Date.now(),
  },
  'drone-003': {
    droneId: 'drone-003',
    position: {
      lat: 39.9032,
      lng: 116.4064,
      alt: 95,
    },
    velocity: { x: 6, y: -1, z: -2 },
    heading: 300,
    batteryLevel: 45,
    status: DroneStatus.LANDING,
    currentWaypoint: 5,
    totalWaypoints: 6,
    estimatedArrival: Date.now() + 300000,
    timestamp: Date.now(),
  },
}

const mockConflicts: ConflictInfo[] = [
  {
    id: 'conflict-001',
    type: ConflictType.DRONE_DRONE,
    severity: ConflictSeverity.HIGH,
    status: ConflictStatus.DETECTED,
    primaryDrone: 'drone-001',
    secondaryDrone: 'drone-003',
    estimatedTimeToConflict: 12,
    distanceAtClosestPoint: 85,
    closestPointPosition: { lat: 39.904, lng: 116.407, alt: 110 },
    primaryVelocity: { x: 8, y: 0, z: 2 },
    secondaryVelocity: { x: 6, y: -1, z: -2 },
    detectedAt: Date.now() - 10000,
  },
]

const dataSources = {
  getDrones: async (): Promise<Drone[]> => mockDrones,
  getDroneState: async (droneId: string): Promise<DroneState | undefined> =>
    mockDroneStates[droneId],
  getActiveConflicts: async (): Promise<ConflictInfo[]> => mockConflicts,
  getFlightLogs: async (options: {
    droneId?: string
    startTime?: number
    endTime?: number
    limit?: number
  }): Promise<FlightLogEntry[]> => [],
}

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState<'dashboard' | '3d-view' | 'logs'>('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(true)

  return (
    <PluginProvider platform={PlatformType.DASHBOARD} dataSources={dataSources}>
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
        <header className="bg-slate-900/90 backdrop-blur-sm border-b border-slate-700">
          <div className="flex items-center justify-between px-6 py-4">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-gradient-to-br from-cyan-400 to-blue-500 rounded-lg flex items-center justify-center">
                  <span className="text-white text-xl">🛸</span>
                </div>
                <div>
                  <h1 className="text-xl font-bold text-white">DroneDelivery</h1>
                  <p className="text-xs text-slate-400">无人机配送指挥系统</p>
                </div>
              </div>
            </div>

            <nav className="hidden md:flex items-center space-x-1">
              {[
                { id: 'dashboard', label: '指挥大屏', icon: '📊' },
                { id: '3d-view', label: '3D 视图', icon: '🌍' },
                { id: 'logs', label: '飞行日志', icon: '📋' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    activeTab === tab.id
                      ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30'
                      : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
                  }`}
                >
                  <span className="mr-2">{tab.icon}</span>
                  {tab.label}
                </button>
              ))}
            </nav>

            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2 px-3 py-1.5 bg-green-500/10 border border-green-500/30 rounded-full">
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                <span className="text-xs text-green-400">系统在线</span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="text-sm text-slate-400">3 架无人机</span>
                <span className="text-xs bg-cyan-500/20 text-cyan-400 px-2 py-0.5 rounded">
                  2 飞行中
                </span>
              </div>
            </div>
          </div>
        </header>

        <main className="flex h-[calc(100vh-73px)]">
          {sidebarOpen && (
            <aside className="w-80 bg-slate-900/50 border-r border-slate-700 overflow-y-auto scrollbar-thin">
              <div className="p-4 space-y-4">
                <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700">
                  <DroneStatusWidget
                    settings={{ autoRefresh: true, showInactive: true }}
                    onSettingsChange={() => {}}
                    isEditing={false}
                    onRemove={() => {}}
                  />
                </div>

                <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700">
                  <ConflictAlertWidget
                    settings={{ showResolved: false, autoHide: true, autoHideDuration: 30 }}
                    onSettingsChange={() => {}}
                    isEditing={false}
                    onRemove={() => {}}
                  />
                </div>

                <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700">
                  <h3 className="text-sm font-semibold text-slate-300 mb-3">快速统计</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-slate-700/50 p-3 rounded-lg">
                      <p className="text-xs text-slate-400">今日配送</p>
                      <p className="text-2xl font-bold text-cyan-400">47</p>
                    </div>
                    <div className="bg-slate-700/50 p-3 rounded-lg">
                      <p className="text-xs text-slate-400">完成率</p>
                      <p className="text-2xl font-bold text-green-400">98%</p>
                    </div>
                    <div className="bg-slate-700/50 p-3 rounded-lg">
                      <p className="text-xs text-slate-400">平均时长</p>
                      <p className="text-2xl font-bold text-yellow-400">12m</p>
                    </div>
                    <div className="bg-slate-700/50 p-3 rounded-lg">
                      <p className="text-xs text-slate-400">活动冲突</p>
                      <p className="text-2xl font-bold text-red-400">1</p>
                    </div>
                  </div>
                </div>
              </div>
            </aside>
          )}

          <div className="flex-1 overflow-hidden">
            {activeTab === '3d-view' ? (
              <div className="h-full">
                <ThreeDScene />
              </div>
            ) : activeTab === 'logs' ? (
              <div className="p-6 h-full overflow-y-auto scrollbar-thin">
                <div className="max-w-4xl mx-auto">
                  <h2 className="text-2xl font-bold text-white mb-6">飞行日志</h2>
                  
                  <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-6">
                    <div className="space-y-4">
                      {[1, 2, 3, 4, 5].map((i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between p-4 bg-slate-700/30 rounded-lg hover:bg-slate-700/50 transition-colors"
                        >
                          <div className="flex items-center space-x-4">
                            <div className="w-12 h-12 bg-cyan-500/20 rounded-lg flex items-center justify-center">
                              <span className="text-2xl">🛸</span>
                            </div>
                            <div>
                              <p className="text-white font-medium">drone-00{i} 配送任务</p>
                              <p className="text-sm text-slate-400">
                                从仓库 A 到站点 B · 距离 3.2km · 耗时 14 分钟
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-500/10 text-green-400">
                              已完成
                            </span>
                            <p className="text-xs text-slate-500 mt-1">
                              {new Date(Date.now() - i * 3600000).toLocaleString('zh-CN')}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-6 h-full overflow-y-auto scrollbar-thin">
                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 xl:col-span-3">
                    <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-6">
                      <h3 className="text-lg font-semibold text-white mb-4">实时空域视图</h3>
                      <div className="aspect-video bg-slate-900 rounded-lg overflow-hidden relative">
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="text-center">
                            <div className="w-16 h-16 mx-auto mb-4 bg-cyan-500/20 rounded-full flex items-center justify-center">
                              <span className="text-3xl">🌍</span>
                            </div>
                            <p className="text-slate-400 mb-2">3D 场景预览</p>
                            <p className="text-xs text-slate-500">
                              切换到"3D 视图"标签查看完整的 Three.js 渲染
                            </p>
                          </div>
                        </div>
                        
                        <div className="absolute top-4 left-4 flex space-x-2">
                          <div className="bg-slate-900/80 backdrop-blur px-3 py-1.5 rounded-lg">
                            <span className="text-xs text-slate-400">实时</span>
                            <div className="inline-block w-2 h-2 ml-2 bg-green-400 rounded-full animate-pulse" />
                          </div>
                        </div>

                        <div className="absolute bottom-4 right-4 flex space-x-2">
                          <button className="bg-slate-900/80 backdrop-blur px-3 py-1.5 rounded-lg text-xs text-slate-300 hover:bg-slate-800 transition-colors">
                            缩放 +
                          </button>
                          <button className="bg-slate-900/80 backdrop-blur px-3 py-1.5 rounded-lg text-xs text-slate-300 hover:bg-slate-800 transition-colors">
                            缩放 -
                          </button>
                          <button className="bg-slate-900/80 backdrop-blur px-3 py-1.5 rounded-lg text-xs text-slate-300 hover:bg-slate-800 transition-colors">
                            重置视图
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-6">
                    <h3 className="text-lg font-semibold text-white mb-4">系统状态</h3>
                    <div className="space-y-3">
                      {[
                        { name: '冲突检测引擎', status: 'running', type: 'engine' },
                        { name: '3D 渲染模块', status: 'running', type: 'renderer' },
                        { name: '数据同步服务', status: 'running', type: 'sync' },
                        { name: 'IndexedDB 存储', status: 'ready', type: 'storage' },
                        { name: '插件系统', status: 'active', type: 'plugin' },
                      ].map((item, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between p-3 bg-slate-700/30 rounded-lg"
                        >
                          <span className="text-sm text-slate-300">{item.name}</span>
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-500/10 text-green-400">
                            <span className="w-1.5 h-1.5 mr-1.5 bg-green-400 rounded-full" />
                            {item.status === 'running'
                              ? '运行中'
                              : item.status === 'ready'
                              ? '就绪'
                              : '活动'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-6">
                    <h3 className="text-lg font-semibold text-white mb-4">空域信息</h3>
                    <div className="space-y-4">
                      <div>
                        <p className="text-xs text-slate-400 mb-1">当前覆盖区域</p>
                        <p className="text-white font-medium">北京市朝阳区</p>
                        <p className="text-xs text-slate-500">
                          范围: 39.89°N - 39.92°N, 116.40°E - 116.42°E
                        </p>
                      </div>
                      
                      <div className="pt-3 border-t border-slate-700">
                        <p className="text-xs text-slate-400 mb-2">空域分区</p>
                        <div className="space-y-2">
                          {[
                            { type: 'delivery', name: '配送走廊', count: 3, color: 'cyan' },
                            { type: 'no-fly', name: '禁飞区', count: 2, color: 'red' },
                            { type: 'rendezvous', name: '集结点', count: 5, color: 'green' },
                          ].map((zone, i) => (
                            <div
                              key={i}
                              className="flex items-center justify-between text-sm"
                            >
                              <span className="text-slate-300">{zone.name}</span>
                              <span className={`text-${zone.color}-400`}>{zone.count} 个</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-6">
                    <h3 className="text-lg font-semibold text-white mb-4">最近活动</h3>
                    <div className="space-y-3">
                      {[
                        { time: '刚刚', action: 'drone-001 进入飞行走廊 A3', type: 'info' },
                        { time: '2 分钟前', action: '冲突检测: drone-001 与 drone-003 接近', type: 'warning' },
                        { time: '5 分钟前', action: 'drone-004 完成配送降落', type: 'success' },
                        { time: '8 分钟前', action: '数据同步: 上传 127 条飞行日志', type: 'info' },
                        { time: '12 分钟前', action: 'drone-002 从仓库 A 起飞', type: 'info' },
                      ].map((activity, i) => (
                        <div key={i} className="flex items-start space-x-3">
                          <div
                            className={`w-2 h-2 mt-1.5 rounded-full flex-shrink-0 ${
                              activity.type === 'warning'
                                ? 'bg-yellow-400'
                                : activity.type === 'success'
                                ? 'bg-green-400'
                                : 'bg-slate-400'
                            }`}
                          />
                          <div>
                            <p className="text-sm text-slate-200">{activity.action}</p>
                            <p className="text-xs text-slate-500">{activity.time}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </PluginProvider>
  )
}
