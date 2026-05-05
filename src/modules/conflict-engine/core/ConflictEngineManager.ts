import { v4 as uuidv4 } from 'uuid'
import {
  WorkerMessage,
  WorkerMessageType,
  WorkerResponse,
  InitPayload,
  UpdateDronePayload,
  RemoveDronePayload,
  AddAirspaceZonePayload,
  RemoveAirspaceZonePayload,
  AddNoFlyZonePayload,
  RemoveNoFlyZonePayload,
  SetConfigPayload,
  ConflictDetectionResult,
  ConflictInfo,
  DroneStateSnapshot,
  EngineStatus,
  ConflictEngineConfig,
  DEFAULT_ENGINE_CONFIG,
} from '../types/messages'
import { AirspaceZone, NoFlyZone } from '@/types'

type ConflictCallback = (conflicts: ConflictInfo[]) => void
type StatusCallback = (status: EngineStatus) => void
type ErrorCallback = (error: string) => void

export class ConflictEngineManager {
  private worker: Worker | null = null
  private config: ConflictEngineConfig
  private isInitialized = false
  private conflictCallbacks: Map<string, ConflictCallback> = new Map()
  private statusCallbacks: Map<string, StatusCallback> = new Map()
  private errorCallbacks: Map<string, ErrorCallback> = new Map()
  private pendingMessages: Map<string, (response: WorkerResponse) => void> = new Map()

  constructor(config?: Partial<ConflictEngineConfig>) {
    this.config = { ...DEFAULT_ENGINE_CONFIG, ...config }
  }

  public async initialize(): Promise<void> {
    if (this.isInitialized) {
      console.warn('ConflictEngineManager already initialized')
      return
    }
    
    try {
      const WorkerClass = require('../workers/conflictDetector.worker.ts').default
      this.worker = new WorkerClass()
      
      if (this.worker) {
        this.worker.onmessage = this.handleWorkerMessage.bind(this)
        this.worker.onerror = this.handleWorkerError.bind(this)
      }
      
      const payload: InitPayload = { config: this.config }
      await this.sendMessage(WorkerMessageType.INIT, payload)
      
      this.isInitialized = true
      
    } catch (error) {
      console.error('Failed to initialize ConflictEngineManager:', error)
      throw error
    }
  }

  public isReady(): boolean {
    return this.isInitialized && this.worker !== null
  }

  public updateDrone(state: DroneStateSnapshot): Promise<void> {
    this.checkInitialized()
    
    const payload: UpdateDronePayload = {
      droneId: state.droneId,
      state,
    }
    
    return this.sendMessage(WorkerMessageType.UPDATE_DRONE, payload).then(() => {})
  }

  public updateDrones(states: DroneStateSnapshot[]): Promise<void[]> {
    return Promise.all(states.map(state => this.updateDrone(state)))
  }

  public removeDrone(droneId: string): Promise<boolean> {
    this.checkInitialized()
    
    const payload: RemoveDronePayload = { droneId }
    
    return this.sendMessage(WorkerMessageType.REMOVE_DRONE, payload)
      .then(response => response.success)
  }

  public addAirspaceZone(zone: AirspaceZone): Promise<void> {
    this.checkInitialized()
    
    const payload: AddAirspaceZonePayload = { zone }
    
    return this.sendMessage(WorkerMessageType.ADD_AIRSPACE_ZONE, payload).then(() => {})
  }

  public removeAirspaceZone(zoneId: string): Promise<boolean> {
    this.checkInitialized()
    
    const payload: RemoveAirspaceZonePayload = { zoneId }
    
    return this.sendMessage(WorkerMessageType.REMOVE_AIRSPACE_ZONE, payload)
      .then(response => response.success)
  }

  public addNoFlyZone(zone: NoFlyZone): Promise<void> {
    this.checkInitialized()
    
    const payload: AddNoFlyZonePayload = { zone }
    
    return this.sendMessage(WorkerMessageType.ADD_NO_FLY_ZONE, payload).then(() => {})
  }

  public removeNoFlyZone(zoneId: string): Promise<boolean> {
    this.checkInitialized()
    
    const payload: RemoveNoFlyZonePayload = { zoneId }
    
    return this.sendMessage(WorkerMessageType.REMOVE_NO_FLY_ZONE, payload)
      .then(response => response.success)
  }

  public detectConflicts(lookaheadTime?: number): Promise<ConflictDetectionResult> {
    this.checkInitialized()
    
    const payload = lookaheadTime !== undefined ? { lookaheadTime } : undefined
    
    return this.sendMessage(WorkerMessageType.DETECT_CONFLICTS, payload)
      .then(response => response.payload as ConflictDetectionResult)
  }

  public async setConfig(config: Partial<ConflictEngineConfig>): Promise<void> {
    this.config = { ...this.config, ...config }
    
    if (this.isInitialized) {
      const payload: SetConfigPayload = { config }
      await this.sendMessage(WorkerMessageType.SET_CONFIG, payload)
    }
  }

  public getConfig(): ConflictEngineConfig {
    return { ...this.config }
  }

  public async getStatus(): Promise<EngineStatus> {
    this.checkInitialized()
    
    const response = await this.sendMessage(WorkerMessageType.GET_STATUS)
    return response.payload as EngineStatus
  }

  public async pause(): Promise<void> {
    this.checkInitialized()
    await this.sendMessage(WorkerMessageType.PAUSE)
  }

  public async resume(): Promise<void> {
    this.checkInitialized()
    await this.sendMessage(WorkerMessageType.RESUME)
  }

  public async reset(): Promise<void> {
    this.checkInitialized()
    await this.sendMessage(WorkerMessageType.RESET)
    this.isInitialized = false
  }

  public onConflicts(callback: ConflictCallback): string {
    const id = uuidv4()
    this.conflictCallbacks.set(id, callback)
    return id
  }

  public offConflicts(id: string): boolean {
    return this.conflictCallbacks.delete(id)
  }

  public onStatus(callback: StatusCallback): string {
    const id = uuidv4()
    this.statusCallbacks.set(id, callback)
    return id
  }

  public offStatus(id: string): boolean {
    return this.statusCallbacks.delete(id)
  }

  public onError(callback: ErrorCallback): string {
    const id = uuidv4()
    this.errorCallbacks.set(id, callback)
    return id
  }

  public offError(id: string): boolean {
    return this.errorCallbacks.delete(id)
  }

  private handleWorkerMessage(event: MessageEvent<WorkerResponse>): void {
    const response = event.data
    
    const pendingCallback = this.pendingMessages.get(response.type)
    if (pendingCallback) {
      this.pendingMessages.delete(response.type)
      pendingCallback(response)
    }
    
    switch (response.type) {
      case 'conflict_detection_result':
        if (response.success && response.payload) {
          const result = response.payload as ConflictDetectionResult
          this.conflictCallbacks.forEach(callback => {
            callback(result.conflicts)
          })
        }
        break
      
      case 'engine_status':
        if (response.success && response.payload) {
          const status = response.payload as EngineStatus
          this.statusCallbacks.forEach(callback => {
            callback(status)
          })
        }
        break
      
      case 'error':
        this.errorCallbacks.forEach(callback => {
          callback(response.error || 'Unknown error')
        })
        break
    }
  }

  private handleWorkerError(event: ErrorEvent): void {
    const errorMessage = event.message || 'Worker error'
    
    this.errorCallbacks.forEach(callback => {
      callback(errorMessage)
    })
    
    console.error('ConflictEngine Worker error:', event)
  }

  private sendMessage(
    type: WorkerMessageType,
    payload?: unknown
  ): Promise<WorkerResponse> {
    return new Promise((resolve, reject) => {
      if (!this.worker) {
        reject(new Error('Worker not initialized'))
        return
      }
      
      const message: WorkerMessage = {
        type,
        payload,
        timestamp: Date.now(),
      }
      
      this.pendingMessages.set(type, (response) => {
        if (response.success) {
          resolve(response)
        } else {
          reject(new Error(response.error || `Command ${type} failed`))
        }
      })
      
      this.worker.postMessage(message)
      
      setTimeout(() => {
        if (this.pendingMessages.has(type)) {
          this.pendingMessages.delete(type)
          reject(new Error(`Timeout waiting for ${type} response`))
        }
      }, 5000)
    })
  }

  private checkInitialized(): void {
    if (!this.isInitialized || !this.worker) {
      throw new Error('ConflictEngineManager not initialized. Call initialize() first.')
    }
  }

  public dispose(): void {
    this.conflictCallbacks.clear()
    this.statusCallbacks.clear()
    this.errorCallbacks.clear()
    this.pendingMessages.clear()
    
    if (this.worker) {
      this.worker.terminate()
      this.worker = null
    }
    
    this.isInitialized = false
  }
}
