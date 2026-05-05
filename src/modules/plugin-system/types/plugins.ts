import { ReactNode } from 'react'
import { Drone, DroneState, ConflictInfo, FlightLogEntry } from '@/types'

export enum PluginType {
  DASHBOARD_WIDGET = 'dashboard_widget',
  DATA_SOURCE = 'data_source',
  RENDERER = 'renderer',
  NOTIFICATION = 'notification',
  ANALYTICS = 'analytics',
  INTEGRATION = 'integration',
}

export enum PlatformType {
  DASHBOARD = 'dashboard',
  MOBILE = 'mobile',
  EDGE = 'edge',
  ALL = 'all',
}

export enum PluginStatus {
  UNLOADED = 'unloaded',
  LOADED = 'loaded',
  INITIALIZED = 'initialized',
  RUNNING = 'running',
  PAUSED = 'paused',
  ERROR = 'error',
}

export interface PluginManifest {
  id: string
  name: string
  version: string
  description: string
  author: string
  type: PluginType
  platform: PlatformType
  dependencies: string[]
  minPlatformVersion?: string
  maxPlatformVersion?: string
  permissions: PluginPermission[]
  settingsSchema?: PluginSettingsSchema
  entryPoint: string
  icon?: string
  tags: string[]
}

export interface PluginPermission {
  name: string
  description: string
  required: boolean
}

export interface PluginSettingsSchema {
  [key: string]: {
    type: 'string' | 'number' | 'boolean' | 'select' | 'color'
    label: string
    description?: string
    default: unknown
    options?: string[]
    min?: number
    max?: number
    required?: boolean
  }
}

export interface PluginSettings {
  [key: string]: unknown
}

export interface PluginContext {
  platform: PlatformType
  settings: PluginSettings
  api: PluginAPI
  logger: PluginLogger
}

export interface PluginAPI {
  getDrones: () => Promise<Drone[]>
  getDroneState: (droneId: string) => Promise<DroneState | undefined>
  getActiveConflicts: () => Promise<ConflictInfo[]>
  getFlightLogs: (options: {
    droneId?: string
    startTime?: number
    endTime?: number
    limit?: number
  }) => Promise<FlightLogEntry[]>
  
  addEventListener: (event: string, callback: (data: unknown) => void) => void
  removeEventListener: (event: string, callback: (data: unknown) => void) => void
  
  showNotification: (notification: PluginNotification) => void
  updateSettings: (settings: Partial<PluginSettings>) => void
  
  registerWidget: (widget: WidgetDefinition) => void
  unregisterWidget: (widgetId: string) => void
}

export interface PluginLogger {
  debug: (message: string, ...args: unknown[]) => void
  info: (message: string, ...args: unknown[]) => void
  warn: (message: string, ...args: unknown[]) => void
  error: (message: string, ...args: unknown[]) => void
}

export interface PluginNotification {
  id?: string
  title: string
  message: string
  type: 'info' | 'success' | 'warning' | 'error'
  duration?: number
  actions?: {
    label: string
    onClick: () => void
  }[]
}

export interface WidgetDefinition {
  id: string
  title: string
  description?: string
  size: {
    minWidth: number
    minHeight: number
    maxWidth?: number
    maxHeight?: number
  }
  defaultSize: {
    width: number
    height: number
  }
  render: (props: WidgetProps) => ReactNode
  settingsSchema?: PluginSettingsSchema
  category?: string
  icon?: string
}

export interface WidgetProps {
  settings: PluginSettings
  onSettingsChange: (settings: Partial<PluginSettings>) => void
  isEditing: boolean
  onRemove: () => void
}

export interface PluginRuntimeInfo {
  manifest: PluginManifest
  status: PluginStatus
  settings: PluginSettings
  loadedAt?: number
  startedAt?: number
  error?: string
}

export interface PluginLoadOptions {
  manifest: PluginManifest
  initialSettings?: PluginSettings
  enabled?: boolean
}

export interface DashboardWidgetConfig {
  positions: {
    [widgetId: string]: {
      x: number
      y: number
      width: number
      height: number
    }
  }
  activeWidgets: string[]
}

export interface MobileWidgetConfig {
  activeWidgets: string[]
  widgetOrder: string[]
  compactMode: boolean
}

export interface EdgeWidgetConfig {
  enabledWidgets: string[]
  updateInterval: number
  offlineMode: boolean
}

export interface PluginEvent {
  type: string
  source: string
  data: unknown
  timestamp: number
}

export type PluginEventListener = (event: PluginEvent) => void

export interface IPlugin {
  init: (context: PluginContext) => Promise<void>
  start: () => Promise<void>
  stop: () => Promise<void>
  pause: () => Promise<void>
  resume: () => Promise<void>
  destroy: () => Promise<void>
  getStatus: () => PluginStatus
  onSettingsChange?: (settings: PluginSettings) => void
}
