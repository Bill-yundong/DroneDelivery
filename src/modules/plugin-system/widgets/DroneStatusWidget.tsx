'use client'

import React from 'react'
import { WidgetProps } from '../types/plugins'
import { usePluginManager } from '../context/PluginContext'

export const DroneStatusWidget: React.FC<WidgetProps> = ({
  settings,
  onSettingsChange,
  isEditing,
  onRemove,
}) => {
  const { plugins, platform } = usePluginManager()
  const autoRefresh = (settings.autoRefresh as boolean) ?? true
  const showInactive = (settings.showInactive as boolean) ?? false

  const mockDrones = [
    { id: 'drone-001', status: 'flying', battery: 85, altitude: 120 },
    { id: 'drone-002', status: 'idle', battery: 100, altitude: 0 },
    { id: 'drone-003', status: 'flying', battery: 45, altitude: 95 },
    { id: 'drone-004', status: 'landing', battery: 62, altitude: 15 },
  ]

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'flying':
        return 'bg-green-500'
      case 'idle':
        return 'bg-blue-500'
      case 'landing':
        return 'bg-yellow-500'
      case 'charging':
        return 'bg-purple-500'
      default:
        return 'bg-gray-500'
    }
  }

  const getStatusText = (status: string) => {
    switch (status) {
      case 'flying':
        return '飞行中'
      case 'idle':
        return '待命'
      case 'landing':
        return '降落中'
      case 'charging':
        return '充电中'
      default:
        return status
    }
  }

  const getBatteryColor = (battery: number) => {
    if (battery > 70) return 'text-green-500'
    if (battery > 30) return 'text-yellow-500'
    return 'text-red-500'
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-4 h-full flex flex-col">
      {isEditing && (
        <div className="flex justify-between items-center mb-3 pb-2 border-b">
          <h3 className="text-lg font-semibold text-gray-800">无人机状态</h3>
          <button
            onClick={onRemove}
            className="text-red-500 hover:text-red-700 text-sm"
          >
            移除
          </button>
        </div>
      )}
      
      {!isEditing && (
        <h3 className="text-lg font-semibold text-gray-800 mb-3">无人机状态</h3>
      )}

      <div className="flex-1 overflow-auto">
        {mockDrones.map((drone) => (
          <div
            key={drone.id}
            className="flex items-center justify-between p-3 mb-2 bg-gray-50 rounded-lg"
          >
            <div className="flex items-center space-x-3">
              <div className={`w-3 h-3 rounded-full ${getStatusColor(drone.status)}`} />
              <div>
                <p className="text-sm font-medium text-gray-900">{drone.id}</p>
                <p className="text-xs text-gray-500">{getStatusText(drone.status)}</p>
              </div>
            </div>
            <div className="text-right">
              <p className={`text-sm font-medium ${getBatteryColor(drone.battery)}`}>
                🔋 {drone.battery}%
              </p>
              <p className="text-xs text-gray-500">
                {drone.altitude > 0 ? `📍 ${drone.altitude}m` : '📍 地面'}
              </p>
            </div>
          </div>
        ))}
      </div>

      {isEditing && (
        <div className="mt-3 pt-3 border-t space-y-2">
          <label className="flex items-center justify-between text-sm">
            <span className="text-gray-600">自动刷新</span>
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => onSettingsChange({ autoRefresh: e.target.checked })}
              className="rounded"
            />
          </label>
          <label className="flex items-center justify-between text-sm">
            <span className="text-gray-600">显示非活动无人机</span>
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => onSettingsChange({ showInactive: e.target.checked })}
              className="rounded"
            />
          </label>
        </div>
      )}
    </div>
  )
}
