'use client'

import React, { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react'
import { PluginManager, PluginManagerConfig } from '../core/PluginManager'
import {
  PluginRuntimeInfo,
  WidgetDefinition,
  PluginNotification,
  PlatformType,
  PluginLoadOptions,
} from '../types/plugins'
import {
  Drone,
  DroneState,
  ConflictInfo,
  FlightLogEntry,
} from '@/types'

interface PluginContextType {
  pluginManager: PluginManager | null
  platform: PlatformType
  plugins: PluginRuntimeInfo[]
  widgets: WidgetDefinition[]
  notifications: PluginNotification[]
  
  loadPlugin: (options: PluginLoadOptions) => Promise<string>
  unloadPlugin: (pluginId: string) => Promise<void>
  pausePlugin: (pluginId: string) => Promise<void>
  resumePlugin: (pluginId: string) => Promise<void>
  
  getWidget: (widgetId: string) => WidgetDefinition | undefined
  addNotification: (notification: Omit<PluginNotification, 'id'>) => string
  clearNotifications: () => void
  
  isInitialized: boolean
  error: string | null
}

const PluginContext = createContext<PluginContextType | null>(null)

interface PluginProviderProps {
  children: ReactNode
  platform: PlatformType
  config?: Partial<PluginManagerConfig>
  dataSources: {
    getDrones: () => Promise<Drone[]>
    getDroneState: (droneId: string) => Promise<DroneState | undefined>
    getActiveConflicts: () => Promise<ConflictInfo[]>
    getFlightLogs: (options: {
      droneId?: string
      startTime?: number
      endTime?: number
      limit?: number
    }) => Promise<FlightLogEntry[]>
  }
}

export function PluginProvider({
  children,
  platform,
  config,
  dataSources,
}: PluginProviderProps) {
  const [pluginManager, setPluginManager] = useState<PluginManager | null>(null)
  const [plugins, setPlugins] = useState<PluginRuntimeInfo[]>([])
  const [widgets, setWidgets] = useState<WidgetDefinition[]>([])
  const [notifications, setNotifications] = useState<PluginNotification[]>([])
  const [isInitialized, setIsInitialized] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const managerConfig: PluginManagerConfig = {
      platform,
      ...config,
    }
    
    const manager = new PluginManager(managerConfig)
    manager.setDataSources(dataSources)
    
    setPluginManager(manager)
    setIsInitialized(true)
    
    return () => {
      manager.shutdown().catch((err) => {
        console.error('Error during plugin manager shutdown:', err)
      })
    }
  }, [platform, config, dataSources])

  useEffect(() => {
    if (!pluginManager) return
    
    const interval = setInterval(() => {
      setPlugins(pluginManager.getAllPlugins())
      setWidgets(pluginManager.getRegisteredWidgets())
      setNotifications(pluginManager.getNotifications())
    }, 500)
    
    return () => clearInterval(interval)
  }, [pluginManager])

  const loadPlugin = useCallback(
    async (options: PluginLoadOptions): Promise<string> => {
      if (!pluginManager) {
        throw new Error('Plugin manager not initialized')
      }
      return pluginManager.loadPlugin(options)
    },
    [pluginManager]
  )

  const unloadPlugin = useCallback(
    async (pluginId: string): Promise<void> => {
      if (!pluginManager) {
        throw new Error('Plugin manager not initialized')
      }
      return pluginManager.unloadPlugin(pluginId)
    },
    [pluginManager]
  )

  const pausePlugin = useCallback(
    async (pluginId: string): Promise<void> => {
      if (!pluginManager) {
        throw new Error('Plugin manager not initialized')
      }
      return pluginManager.pausePlugin(pluginId)
    },
    [pluginManager]
  )

  const resumePlugin = useCallback(
    async (pluginId: string): Promise<void> => {
      if (!pluginManager) {
        throw new Error('Plugin manager not initialized')
      }
      return pluginManager.resumePlugin(pluginId)
    },
    [pluginManager]
  )

  const getWidget = useCallback(
    (widgetId: string): WidgetDefinition | undefined => {
      if (!pluginManager) return undefined
      return pluginManager.getWidget(widgetId)
    },
    [pluginManager]
  )

  const addNotification = useCallback(
    (notification: Omit<PluginNotification, 'id'>): string => {
      const id = `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      const fullNotification: PluginNotification = {
        ...notification,
        id,
      }
      setNotifications((prev) => [...prev, fullNotification])
      return id
    },
    []
  )

  const clearNotifications = useCallback(() => {
    if (pluginManager) {
      pluginManager.clearNotifications()
    }
    setNotifications([])
  }, [pluginManager])

  const value: PluginContextType = {
    pluginManager,
    platform,
    plugins,
    widgets,
    notifications,
    loadPlugin,
    unloadPlugin,
    pausePlugin,
    resumePlugin,
    getWidget,
    addNotification,
    clearNotifications,
    isInitialized,
    error,
  }

  return (
    <PluginContext.Provider value={value}>
      {children}
    </PluginContext.Provider>
  )
}

export function usePluginManager(): PluginContextType {
  const context = useContext(PluginContext)
  if (!context) {
    throw new Error('usePluginManager must be used within a PluginProvider')
  }
  return context
}

export function useWidget(widgetId: string): WidgetDefinition | undefined {
  const { getWidget, widgets } = usePluginManager()
  return getWidget(widgetId) || widgets.find((w) => w.id === widgetId)
}

export function usePlugins(): PluginRuntimeInfo[] {
  const { plugins } = usePluginManager()
  return plugins
}

export function usePlatformType(): PlatformType {
  const { platform } = usePluginManager()
  return platform
}
