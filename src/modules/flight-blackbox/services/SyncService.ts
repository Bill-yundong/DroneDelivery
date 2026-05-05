import { v4 as uuidv4 } from 'uuid'
import { IDBPDatabase } from 'idb'
import { dbManager } from '../database/DatabaseManager'
import { FlightBlackboxDBSchema, SyncMetadata } from '../database/schema'
import { flightLogService, FlightLogQueryOptions } from './FlightLogService'
import { FlightLogEntry } from '@/types'

export interface SyncConfig {
  syncEndpoint: string
  syncInterval: number
  batchSize: number
  maxRetries: number
  retryDelay: number
  syncOnConnect: boolean
}

export interface SyncBatch {
  logs: FlightLogEntry[]
  lastSyncTime: number
  syncToken?: string
}

export interface SyncResult {
  success: boolean
  syncedCount: number
  failedCount: number
  errors: string[]
  nextSyncTime: number
}

export interface SyncProgress {
  phase: 'checking' | 'sending' | 'receiving' | 'verifying' | 'complete'
  total: number
  completed: number
  currentItem?: string
}

const DEFAULT_CONFIG: SyncConfig = {
  syncEndpoint: '/api/sync',
  syncInterval: 30000,
  batchSize: 100,
  maxRetries: 3,
  retryDelay: 5000,
  syncOnConnect: true,
}

type SyncCallback = (progress: SyncProgress) => void
type SyncErrorCallback = (error: string) => void

export class SyncService {
  private db: IDBPDatabase<FlightBlackboxDBSchema> | null = null
  private config: SyncConfig
  private syncTimer: number | null = null
  private isSyncing = false
  private isOnline = true
  private progressCallbacks: Map<string, SyncCallback> = new Map()
  private errorCallbacks: Map<string, SyncErrorCallback> = new Map()

  constructor(config?: Partial<SyncConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config }
    this.setupNetworkListener()
  }

  private async getDB(): Promise<IDBPDatabase<FlightBlackboxDBSchema>> {
    if (!this.db) {
      this.db = await dbManager.getDB()
    }
    return this.db
  }

  private setupNetworkListener(): void {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        this.isOnline = true
        if (this.config.syncOnConnect) {
          this.sync()
        }
      })
      
      window.addEventListener('offline', () => {
        this.isOnline = false
      })
    }
  }

  public onProgress(callback: SyncCallback): string {
    const id = uuidv4()
    this.progressCallbacks.set(id, callback)
    return id
  }

  public offProgress(id: string): boolean {
    return this.progressCallbacks.delete(id)
  }

  public onError(callback: SyncErrorCallback): string {
    const id = uuidv4()
    this.errorCallbacks.set(id, callback)
    return id
  }

  public offError(id: string): boolean {
    return this.errorCallbacks.delete(id)
  }

  private notifyProgress(progress: SyncProgress): void {
    this.progressCallbacks.forEach(callback => callback(progress))
  }

  private notifyError(error: string): void {
    this.errorCallbacks.forEach(callback => callback(error))
  }

  public async sync(droneId?: string): Promise<SyncResult> {
    if (this.isSyncing) {
      return {
        success: false,
        syncedCount: 0,
        failedCount: 0,
        errors: ['Sync already in progress'],
        nextSyncTime: Date.now() + this.config.syncInterval,
      }
    }

    if (!this.isOnline) {
      return {
        success: false,
        syncedCount: 0,
        failedCount: 0,
        errors: ['Device is offline'],
        nextSyncTime: Date.now() + this.config.syncInterval,
      }
    }

    this.isSyncing = true
    const db = await this.getDB()

    try {
      this.notifyProgress({
        phase: 'checking',
        total: 0,
        completed: 0,
      })

      const syncMetadata = await this.getOrCreateSyncMetadata(droneId || 'global')
      
      const pendingLogs = await flightLogService.queryLogs({
        droneId: droneId || undefined,
        startTime: syncMetadata.lastLocalTimestamp,
        limit: this.config.batchSize,
        orderBy: 'timestamp',
        orderDirection: 'asc',
      })

      if (pendingLogs.length === 0) {
        this.notifyProgress({
          phase: 'complete',
          total: 0,
          completed: 0,
        })

        return {
          success: true,
          syncedCount: 0,
          failedCount: 0,
          errors: [],
          nextSyncTime: Date.now() + this.config.syncInterval,
        }
      }

      this.notifyProgress({
        phase: 'sending',
        total: pendingLogs.length,
        completed: 0,
      })

      let syncedCount = 0
      let failedCount = 0
      const errors: string[] = []
      let lastSyncedTimestamp = syncMetadata.lastLocalTimestamp

      for (let i = 0; i < pendingLogs.length; i++) {
        const log = pendingLogs[i]
        
        try {
          await this.sendLogToServer(log)
          syncedCount++
          lastSyncedTimestamp = log.timestamp
          
          this.notifyProgress({
            phase: 'sending',
            total: pendingLogs.length,
            completed: syncedCount,
            currentItem: log.id,
          })
        } catch (error) {
          failedCount++
          errors.push(`Failed to sync log ${log.id}: ${error}`)
          this.notifyError(`Failed to sync log ${log.id}: ${error}`)
        }
      }

      this.notifyProgress({
        phase: 'verifying',
        total: pendingLogs.length,
        completed: syncedCount,
      })

      await this.updateSyncMetadata(syncMetadata.id, {
        lastSyncTime: Date.now(),
        lastLocalTimestamp: lastSyncedTimestamp,
        pendingSyncCount: 0,
        syncStatus: 'idle',
      })

      this.notifyProgress({
        phase: 'complete',
        total: pendingLogs.length,
        completed: syncedCount,
      })

      return {
        success: failedCount === 0,
        syncedCount,
        failedCount,
        errors,
        nextSyncTime: Date.now() + this.config.syncInterval,
      }

    } finally {
      this.isSyncing = false
    }
  }

  public async syncAllDrones(): Promise<Map<string, SyncResult>> {
    const db = await this.getDB()
    
    const droneIds = await this.getAllDroneIds()
    const results = new Map<string, SyncResult>()

    for (const droneId of droneIds) {
      const result = await this.sync(droneId)
      results.set(droneId, result)
    }

    return results
  }

  private async getAllDroneIds(): Promise<string[]> {
    const db = await this.getDB()
    
    const index = db.transaction('flightLogs').store.index('by-droneId')
    const droneIds = new Set<string>()
    
    let cursor = await index.openCursor(null, 'nextunique')
    
    while (cursor) {
      droneIds.add(cursor.key as string)
      cursor = await cursor.continue()
    }
    
    return Array.from(droneIds)
  }

  private async getOrCreateSyncMetadata(droneId: string): Promise<SyncMetadata> {
    const db = await this.getDB()
    
    const index = db.transaction('syncMetadata').store.index('by-droneId')
    const existing = await index.get(droneId)
    
    if (existing) {
      return existing
    }
    
    const metadata: SyncMetadata = {
      id: uuidv4(),
      droneId,
      lastSyncTime: 0,
      lastLocalTimestamp: 0,
      lastRemoteTimestamp: 0,
      pendingSyncCount: 0,
      failedSyncCount: 0,
      syncStatus: 'idle',
      syncInterval: this.config.syncInterval,
      isConnected: this.isOnline,
    }
    
    await db.put('syncMetadata', metadata)
    return metadata
  }

  private async updateSyncMetadata(
    id: string,
    updates: Partial<SyncMetadata>
  ): Promise<void> {
    const db = await this.getDB()
    
    const existing = await db.get('syncMetadata', id)
    if (!existing) {
      throw new Error('Sync metadata not found')
    }
    
    const updated: SyncMetadata = {
      ...existing,
      ...updates,
    }
    
    await db.put('syncMetadata', updated)
  }

  private async sendLogToServer(log: FlightLogEntry): Promise<void> {
    const response = await fetch(this.config.syncEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(log),
    })
    
    if (!response.ok) {
      throw new Error(`Server responded with ${response.status}: ${response.statusText}`)
    }
  }

  public startPeriodicSync(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer)
    }
    
    this.syncTimer = window.setInterval(() => {
      if (!this.isSyncing && this.isOnline) {
        this.sync()
      }
    }, this.config.syncInterval)
  }

  public stopPeriodicSync(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer)
      this.syncTimer = null
    }
  }

  public async getSyncStatus(droneId?: string): Promise<SyncMetadata[]> {
    const db = await this.getDB()
    
    if (droneId) {
      const index = db.transaction('syncMetadata').store.index('by-droneId')
      const metadata = await index.get(droneId)
      return metadata ? [metadata] : []
    }
    
    return db.getAll('syncMetadata')
  }

  public async getPendingSyncCount(droneId?: string): Promise<number> {
    const db = await this.getDB()
    
    if (droneId) {
      const index = db.transaction('flightLogs').store.index('by-droneAndTimestamp')
      const metadata = await this.getSyncStatus(droneId)
      
      if (metadata.length > 0) {
        const range = IDBKeyRange.lowerBound([droneId, metadata[0].lastLocalTimestamp])
        return index.count(range)
      }
      
      return index.count(IDBKeyRange.bound([droneId, 0], [droneId, Date.now()]))
    }
    
    return db.count('flightLogs')
  }

  public async clearFailedSyncs(droneId?: string): Promise<number> {
    const db = await this.getDB()
    
    const metadatas = await this.getSyncStatus(droneId)
    let clearedCount = 0
    
    for (const metadata of metadatas) {
      if (metadata.failedSyncCount > 0) {
        await this.updateSyncMetadata(metadata.id, {
          failedSyncCount: 0,
          lastError: undefined,
        })
        clearedCount += metadata.failedSyncCount
      }
    }
    
    return clearedCount
  }

  public setConfig(config: Partial<SyncConfig>): void {
    this.config = { ...this.config, ...config }
    
    if (config.syncInterval !== undefined) {
      this.stopPeriodicSync()
      if (this.syncTimer !== null) {
        this.startPeriodicSync()
      }
    }
  }

  public getConfig(): SyncConfig {
    return { ...this.config }
  }

  public isSyncingNow(): boolean {
    return this.isSyncing
  }

  public getOnlineStatus(): boolean {
    return this.isOnline
  }
}

export const syncService = new SyncService()
