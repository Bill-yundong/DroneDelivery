import { v4 as uuidv4 } from 'uuid'
import {
  PluginManifest,
  PluginSettings,
  PluginRuntimeInfo,
  PluginStatus,
  PluginType,
  PlatformType,
  PluginContext,
  PluginAPI,
  PluginLogger,
  PluginEvent,
  PluginEventListener,
  PluginLoadOptions,
  WidgetDefinition,
  PluginNotification,
  IPlugin,
} from '../types/plugins'
import {
  Drone,
  DroneState,
  ConflictInfo,
  FlightLogEntry,
} from '@/types'

export interface PluginManagerConfig {
  platform: PlatformType
  pluginDirectory?: string
  autoLoadPlugins?: boolean
}

interface LoadedPlugin {
  manifest: PluginManifest
  instance?: IPlugin
  settings: PluginSettings
  status: PluginStatus
  loadedAt?: number
  startedAt?: number
  error?: string
}

type EventCallback = (data: unknown) => void

export class PluginManager {
  private config: PluginManagerConfig
  private plugins: Map<string, LoadedPlugin> = new Map()
  private widgets: Map<string, WidgetDefinition> = new Map()
  private eventListeners: Map<string, Set<EventCallback>> = new Map()
  private notificationQueue: PluginNotification[] = []

  private dataSources: {
    getDrones: () => Promise<Drone[]>
    getDroneState: (droneId: string) => Promise<DroneState | undefined>
    getActiveConflicts: () => Promise<ConflictInfo[]>
    getFlightLogs: (options: {
      droneId?: string
      startTime?: number
      endTime?: number
      limit?: number
    }) => Promise<FlightLogEntry[]>
  } | null = null

  constructor(config: PluginManagerConfig) {
    this.config = config
  }

  public setDataSources(dataSources: {
    getDrones: () => Promise<Drone[]>
    getDroneState: (droneId: string) => Promise<DroneState | undefined>
    getActiveConflicts: () => Promise<ConflictInfo[]>
    getFlightLogs: (options: {
      droneId?: string
      startTime?: number
      endTime?: number
      limit?: number
    }) => Promise<FlightLogEntry[]>
  }): void {
    this.dataSources = dataSources
  }

  public async loadPlugin(options: PluginLoadOptions): Promise<string> {
    const { manifest, initialSettings, enabled = true } = options
    
    if (this.plugins.has(manifest.id)) {
      throw new Error(`Plugin with id '${manifest.id}' is already loaded`)
    }
    
    if (!this.isPlatformCompatible(manifest)) {
      throw new Error(`Plugin '${manifest.id}' is not compatible with current platform '${this.config.platform}'`)
    }
    
    const settings = this.getDefaultSettings(manifest, initialSettings)
    
    const loadedPlugin: LoadedPlugin = {
      manifest,
      settings,
      status: PluginStatus.LOADED,
      loadedAt: Date.now(),
    }
    
    this.plugins.set(manifest.id, loadedPlugin)
    
    if (enabled) {
      await this.initializePlugin(manifest.id)
      await this.startPlugin(manifest.id)
    }
    
    return manifest.id
  }

  public async unloadPlugin(pluginId: string): Promise<void> {
    const plugin = this.plugins.get(pluginId)
    if (!plugin) {
      throw new Error(`Plugin '${pluginId}' not found`)
    }
    
    if (plugin.status === PluginStatus.RUNNING || plugin.status === PluginStatus.PAUSED) {
      await this.stopPlugin(pluginId)
    }
    
    if (plugin.instance) {
      await plugin.instance.destroy()
    }
    
    if (plugin.manifest.type === PluginType.DASHBOARD_WIDGET) {
      this.unregisterWidgetsForPlugin(pluginId)
    }
    
    this.plugins.delete(pluginId)
  }

  private async initializePlugin(pluginId: string): Promise<void> {
    const plugin = this.plugins.get(pluginId)
    if (!plugin) {
      throw new Error(`Plugin '${pluginId}' not found`)
    }
    
    if (plugin.status !== PluginStatus.LOADED) {
      throw new Error(`Plugin '${pluginId}' must be in LOADED state to initialize`)
    }
    
    const context = this.createPluginContext(plugin.manifest, plugin.settings)
    const pluginInstance = this.createPluginInstance(plugin.manifest)
    
    try {
      await pluginInstance.init(context)
      plugin.instance = pluginInstance
      plugin.status = PluginStatus.INITIALIZED
    } catch (error) {
      plugin.status = PluginStatus.ERROR
      plugin.error = error instanceof Error ? error.message : String(error)
      throw error
    }
  }

  private async startPlugin(pluginId: string): Promise<void> {
    const plugin = this.plugins.get(pluginId)
    if (!plugin) {
      throw new Error(`Plugin '${pluginId}' not found`)
    }
    
    if (plugin.status !== PluginStatus.INITIALIZED) {
      throw new Error(`Plugin '${pluginId}' must be in INITIALIZED state to start`)
    }
    
    if (!plugin.instance) {
      throw new Error(`Plugin '${pluginId}' instance not initialized`)
    }
    
    try {
      await plugin.instance.start()
      plugin.status = PluginStatus.RUNNING
      plugin.startedAt = Date.now()
    } catch (error) {
      plugin.status = PluginStatus.ERROR
      plugin.error = error instanceof Error ? error.message : String(error)
      throw error
    }
  }

  private async stopPlugin(pluginId: string): Promise<void> {
    const plugin = this.plugins.get(pluginId)
    if (!plugin) {
      throw new Error(`Plugin '${pluginId}' not found`)
    }
    
    if (!plugin.instance) {
      return
    }
    
    if (plugin.status === PluginStatus.RUNNING || plugin.status === PluginStatus.PAUSED) {
      try {
        await plugin.instance.stop()
        plugin.status = PluginStatus.INITIALIZED
      } catch (error) {
        plugin.status = PluginStatus.ERROR
        plugin.error = error instanceof Error ? error.message : String(error)
        throw error
      }
    }
  }

  public async pausePlugin(pluginId: string): Promise<void> {
    const plugin = this.plugins.get(pluginId)
    if (!plugin) {
      throw new Error(`Plugin '${pluginId}' not found`)
    }
    
    if (!plugin.instance || plugin.status !== PluginStatus.RUNNING) {
      return
    }
    
    try {
      await plugin.instance.pause()
      plugin.status = PluginStatus.PAUSED
    } catch (error) {
      plugin.status = PluginStatus.ERROR
      plugin.error = error instanceof Error ? error.message : String(error)
      throw error
    }
  }

  public async resumePlugin(pluginId: string): Promise<void> {
    const plugin = this.plugins.get(pluginId)
    if (!plugin) {
      throw new Error(`Plugin '${pluginId}' not found`)
    }
    
    if (!plugin.instance || plugin.status !== PluginStatus.PAUSED) {
      return
    }
    
    try {
      await plugin.instance.resume()
      plugin.status = PluginStatus.RUNNING
    } catch (error) {
      plugin.status = PluginStatus.ERROR
      plugin.error = error instanceof Error ? error.message : String(error)
      throw error
    }
  }

  public getPluginRuntimeInfo(pluginId: string): PluginRuntimeInfo | undefined {
    const plugin = this.plugins.get(pluginId)
    if (!plugin) return undefined
    
    return {
      manifest: plugin.manifest,
      status: plugin.status,
      settings: { ...plugin.settings },
      loadedAt: plugin.loadedAt,
      startedAt: plugin.startedAt,
      error: plugin.error,
    }
  }

  public getAllPlugins(): PluginRuntimeInfo[] {
    const infos: PluginRuntimeInfo[] = []
    this.plugins.forEach((plugin, id) => {
      infos.push({
        manifest: plugin.manifest,
        status: plugin.status,
        settings: { ...plugin.settings },
        loadedAt: plugin.loadedAt,
        startedAt: plugin.startedAt,
        error: plugin.error,
      })
    })
    return infos
  }

  public getRegisteredWidgets(): WidgetDefinition[] {
    return Array.from(this.widgets.values())
  }

  public getWidget(widgetId: string): WidgetDefinition | undefined {
    return this.widgets.get(widgetId)
  }

  private isPlatformCompatible(manifest: PluginManifest): boolean {
    return (
      manifest.platform === PlatformType.ALL ||
      manifest.platform === this.config.platform
    )
  }

  private getDefaultSettings(
    manifest: PluginManifest,
    initialSettings?: PluginSettings
  ): PluginSettings {
    const defaults: PluginSettings = {}
    
    if (manifest.settingsSchema) {
      for (const [key, schema] of Object.entries(manifest.settingsSchema)) {
        defaults[key] = schema.default
      }
    }
    
    return { ...defaults, ...initialSettings }
  }

  private createPluginContext(
    manifest: PluginManifest,
    settings: PluginSettings
  ): PluginContext {
    const api: PluginAPI = {
      getDrones: async () => {
        if (!this.dataSources) return []
        return this.dataSources.getDrones()
      },
      getDroneState: async (droneId: string) => {
        if (!this.dataSources) return undefined
        return this.dataSources.getDroneState(droneId)
      },
      getActiveConflicts: async () => {
        if (!this.dataSources) return []
        return this.dataSources.getActiveConflicts()
      },
      getFlightLogs: async (options) => {
        if (!this.dataSources) return []
        return this.dataSources.getFlightLogs(options)
      },
      addEventListener: (event: string, callback: (data: unknown) => void) => {
        if (!this.eventListeners.has(event)) {
          this.eventListeners.set(event, new Set())
        }
        this.eventListeners.get(event)!.add(callback)
      },
      removeEventListener: (event: string, callback: (data: unknown) => void) => {
        const listeners = this.eventListeners.get(event)
        if (listeners) {
          listeners.delete(callback)
        }
      },
      showNotification: (notification: PluginNotification) => {
        const id = notification.id || uuidv4()
        this.notificationQueue.push({ ...notification, id })
        this.emitEvent('notification', { notification: { ...notification, id } })
      },
      updateSettings: (newSettings: Partial<PluginSettings>) => {
        const plugin = this.plugins.get(manifest.id)
        if (plugin) {
          plugin.settings = { ...plugin.settings, ...newSettings }
          if (plugin.instance?.onSettingsChange) {
            plugin.instance.onSettingsChange(plugin.settings)
          }
        }
      },
      registerWidget: (widget: WidgetDefinition) => {
        this.widgets.set(widget.id, widget)
        this.emitEvent('widget_registered', { widgetId: widget.id })
      },
      unregisterWidget: (widgetId: string) => {
        this.widgets.delete(widgetId)
        this.emitEvent('widget_unregistered', { widgetId })
      },
    }
    
    const logger: PluginLogger = {
      debug: (message: string, ...args: unknown[]) => {
        console.debug(`[Plugin:${manifest.id}] ${message}`, ...args)
      },
      info: (message: string, ...args: unknown[]) => {
        console.info(`[Plugin:${manifest.id}] ${message}`, ...args)
      },
      warn: (message: string, ...args: unknown[]) => {
        console.warn(`[Plugin:${manifest.id}] ${message}`, ...args)
      },
      error: (message: string, ...args: unknown[]) => {
        console.error(`[Plugin:${manifest.id}] ${message}`, ...args)
      },
    }
    
    return {
      platform: this.config.platform,
      settings: { ...settings },
      api,
      logger,
    }
  }

  private createPluginInstance(manifest: PluginManifest): IPlugin {
    const stubPlugin: IPlugin = {
      init: async () => {},
      start: async () => {},
      stop: async () => {},
      pause: async () => {},
      resume: async () => {},
      destroy: async () => {},
      getStatus: () => PluginStatus.LOADED,
    }
    
    return stubPlugin
  }

  private unregisterWidgetsForPlugin(pluginId: string): void {
    const widgetsToRemove: string[] = []
    this.widgets.forEach((widget, widgetId) => {
      if (widgetId.startsWith(pluginId + '_')) {
        widgetsToRemove.push(widgetId)
      }
    })
    
    widgetsToRemove.forEach((widgetId) => {
      this.widgets.delete(widgetId)
    })
  }

  private emitEvent(event: string, data: unknown): void {
    const listeners = this.eventListeners.get(event)
    if (listeners) {
      listeners.forEach((callback) => {
        try {
          callback(data)
        } catch (error) {
          console.error(`Error in event listener for '${event}':`, error)
        }
      })
    }
  }

  public emitPluginEvent(event: string, data: unknown): void {
    const pluginEvent: PluginEvent = {
      type: event,
      source: 'platform',
      data,
      timestamp: Date.now(),
    }
    this.emitEvent(event, pluginEvent)
  }

  public getNotifications(): PluginNotification[] {
    return [...this.notificationQueue]
  }

  public clearNotifications(): void {
    this.notificationQueue = []
  }

  public async shutdown(): Promise<void> {
    const pluginIds = Array.from(this.plugins.keys())
    
    for (const pluginId of pluginIds) {
      try {
        await this.unloadPlugin(pluginId)
      } catch (error) {
        console.error(`Error unloading plugin '${pluginId}':`, error)
      }
    }
    
    this.eventListeners.clear()
    this.widgets.clear()
    this.notificationQueue = []
  }
}
