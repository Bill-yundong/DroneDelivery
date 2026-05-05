'use client'

import React from 'react'
import { WidgetProps } from '../types/plugins'

export const ConflictAlertWidget: React.FC<WidgetProps> = ({
  settings,
  onSettingsChange,
  isEditing,
  onRemove,
}) => {
  const showResolved = (settings.showResolved as boolean) ?? false
  const autoHide = (settings.autoHide as boolean) ?? true
  const autoHideDuration = (settings.autoHideDuration as number) ?? 30

  const mockConflicts = [
    {
      id: 'conflict-001',
      type: 'drone-drone',
      severity: 'high',
      drones: ['drone-001', 'drone-003'],
      distance: 85,
      altitude: 115,
      timestamp: Date.now() - 10000,
      status: 'active',
      suggestions: ['drone-001 向左规避', 'drone-003 向右规避'],
    },
    {
      id: 'conflict-002',
      type: 'drone-no-fly-zone',
      severity: 'medium',
      drones: ['drone-002'],
      zoneName: '机场保护区',
      timestamp: Date.now() - 30000,
      status: 'active',
      suggestions: ['立即转向离开禁飞区', '提升高度至安全空域'],
    },
    {
      id: 'conflict-003',
      type: 'drone-obstacle',
      severity: 'low',
      drones: ['drone-004'],
      obstacleType: '建筑物',
      distance: 150,
      timestamp: Date.now() - 60000,
      status: 'resolved',
      suggestions: ['已成功规避'],
    },
  ]

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'high':
        return 'bg-red-500'
      case 'medium':
        return 'bg-yellow-500'
      case 'low':
        return 'bg-blue-500'
      default:
        return 'bg-gray-500'
    }
  }

  const getSeverityText = (severity: string) => {
    switch (severity) {
      case 'high':
        return '高风险'
      case 'medium':
        return '中风险'
      case 'low':
        return '低风险'
      default:
        return severity
    }
  }

  const getConflictTypeText = (type: string) => {
    switch (type) {
      case 'drone-drone':
        return '无人机冲突'
      case 'drone-no-fly-zone':
        return '禁飞区越界'
      case 'drone-obstacle':
        return '障碍物预警'
      default:
        return type
    }
  }

  const formatTime = (timestamp: number) => {
    const diff = Date.now() - timestamp
    if (diff < 60000) {
      return `${Math.floor(diff / 1000)}秒前`
    }
    if (diff < 3600000) {
      return `${Math.floor(diff / 60000)}分钟前`
    }
    return new Date(timestamp).toLocaleTimeString('zh-CN')
  }

  const filteredConflicts = mockConflicts.filter(
    (c) => showResolved || c.status === 'active'
  )

  const activeCount = mockConflicts.filter((c) => c.status === 'active').length

  return (
    <div className="bg-white rounded-lg shadow-md p-4 h-full flex flex-col">
      {isEditing && (
        <div className="flex justify-between items-center mb-3 pb-2 border-b">
          <h3 className="text-lg font-semibold text-gray-800">冲突告警</h3>
          <button
            onClick={onRemove}
            className="text-red-500 hover:text-red-700 text-sm"
          >
            移除
          </button>
        </div>
      )}
      
      {!isEditing && (
        <div className="flex justify-between items-center mb-3">
          <h3 className="text-lg font-semibold text-gray-800">冲突告警</h3>
          {activeCount > 0 && (
            <span className="bg-red-500 text-white text-xs px-2 py-1 rounded-full">
              {activeCount} 个活动
            </span>
          )}
        </div>
      )}

      <div className="flex-1 overflow-auto">
        {filteredConflicts.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-400">
            <span className="text-4xl mb-2">✓</span>
            <p className="text-sm">暂无冲突</p>
          </div>
        ) : (
          filteredConflicts.map((conflict) => (
            <div
              key={conflict.id}
              className={`p-3 mb-2 rounded-lg border ${
                conflict.status === 'resolved'
                  ? 'bg-gray-50 border-gray-200 opacity-60'
                  : 'bg-red-50 border-red-200'
              }`}
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center space-x-2">
                  <div
                    className={`w-3 h-3 rounded-full ${getSeverityColor(
                      conflict.severity
                    )}`}
                  />
                  <span className="text-sm font-medium text-gray-900">
                    {getConflictTypeText(conflict.type)}
                  </span>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-xs text-gray-500">
                    {formatTime(conflict.timestamp)}
                  </span>
                  {conflict.status === 'resolved' && (
                    <span className="text-xs bg-green-100 text-green-700 px-1.5 py-0.5 rounded">
                      已解决
                    </span>
                  )}
                </div>
              </div>

              <p className="text-xs text-gray-600 mb-2">
                涉及: {conflict.drones.join(', ')}
              </p>

              {conflict.suggestions && conflict.suggestions.length > 0 && (
                <div className="mt-2 pt-2 border-t border-gray-200">
                  <p className="text-xs font-medium text-gray-700 mb-1">规避建议:</p>
                  <ul className="text-xs text-gray-600 space-y-0.5">
                    {conflict.suggestions.map((s, i) => (
                      <li key={i}>• {s}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {isEditing && (
        <div className="mt-3 pt-3 border-t space-y-2">
          <label className="flex items-center justify-between text-sm">
            <span className="text-gray-600">显示已解决告警</span>
            <input
              type="checkbox"
              checked={showResolved}
              onChange={(e) => onSettingsChange({ showResolved: e.target.checked })}
              className="rounded"
            />
          </label>
          <label className="flex items-center justify-between text-sm">
            <span className="text-gray-600">自动隐藏已解决</span>
            <input
              type="checkbox"
              checked={autoHide}
              onChange={(e) => onSettingsChange({ autoHide: e.target.checked })}
              className="rounded"
            />
          </label>
          {autoHide && (
            <label className="flex items-center justify-between text-sm">
              <span className="text-gray-600">自动隐藏时间(秒)</span>
              <input
                type="number"
                value={autoHideDuration}
                min={10}
                max={120}
                onChange={(e) =>
                  onSettingsChange({ autoHideDuration: parseInt(e.target.value) })
                }
                className="w-16 text-right border rounded px-1"
              />
            </label>
          )}
        </div>
      )}
    </div>
  )
}
