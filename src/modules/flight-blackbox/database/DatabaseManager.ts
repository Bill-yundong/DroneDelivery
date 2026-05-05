import { openDB, IDBPDatabase } from 'idb'
import { 
  FlightBlackboxDBSchema, 
  DB_NAME, 
  DB_VERSION,
  INDEXES
} from './schema'

export class DatabaseManager {
  private db: IDBPDatabase<FlightBlackboxDBSchema> | null = null
  private isInitializing = false
  private initPromise: Promise<IDBPDatabase<FlightBlackboxDBSchema>> | null = null

  constructor() {}

  public async getDB(): Promise<IDBPDatabase<FlightBlackboxDBSchema>> {
    if (this.db) {
      return this.db
    }

    if (this.isInitializing && this.initPromise) {
      return this.initPromise
    }

    this.isInitializing = true
    this.initPromise = this.initializeDatabase()
    
    try {
      this.db = await this.initPromise
      return this.db
    } finally {
      this.isInitializing = false
    }
  }

  private async initializeDatabase(): Promise<IDBPDatabase<FlightBlackboxDBSchema>> {
    return openDB<FlightBlackboxDBSchema>(DB_NAME, DB_VERSION, {
      upgrade: (db, oldVersion, newVersion, transaction) => {
        this.createStoresAndIndexes(db)
      },
      blocked: () => {
        console.warn('Database upgrade is blocked by another tab')
      },
      blocking: () => {
        console.warn('This database is blocking another tab from upgrading')
        if (this.db) {
          this.db.close()
          this.db = null
        }
      },
      terminated: () => {
        console.warn('Database connection was terminated')
        this.db = null
      },
    })
  }

  private createStoresAndIndexes(db: IDBPDatabase<FlightBlackboxDBSchema>): void {
    if (!db.objectStoreNames.contains('flightLogs')) {
      const flightLogsStore = db.createObjectStore('flightLogs', { keyPath: 'id' })
      
      flightLogsStore.createIndex('by-droneId', INDEXES.flightLogs['by-droneId'], { unique: false })
      flightLogsStore.createIndex('by-timestamp', INDEXES.flightLogs['by-timestamp'], { unique: false })
      flightLogsStore.createIndex('by-droneAndTimestamp', INDEXES.flightLogs['by-droneAndTimestamp'], { unique: false })
      flightLogsStore.createIndex('by-status', INDEXES.flightLogs['by-status'], { unique: false })
      flightLogsStore.createIndex('by-flightPhase', INDEXES.flightLogs['by-flightPhase'], { unique: false })
      flightLogsStore.createIndex('by-isCritical', INDEXES.flightLogs['by-isCritical'], { unique: false })
    }

    if (!db.objectStoreNames.contains('flightSummaries')) {
      const flightSummariesStore = db.createObjectStore('flightSummaries', { keyPath: 'flightId' })
      
      flightSummariesStore.createIndex('by-droneId', INDEXES.flightSummaries['by-droneId'], { unique: false })
      flightSummariesStore.createIndex('by-startTime', INDEXES.flightSummaries['by-startTime'], { unique: false })
      flightSummariesStore.createIndex('by-status', INDEXES.flightSummaries['by-status'], { unique: false })
      flightSummariesStore.createIndex('by-hasIncidents', INDEXES.flightSummaries['by-hasIncidents'], { unique: false })
    }

    if (!db.objectStoreNames.contains('syncMetadata')) {
      const syncMetadataStore = db.createObjectStore('syncMetadata', { keyPath: 'id' })
      
      syncMetadataStore.createIndex('by-lastSync', INDEXES.syncMetadata['by-lastSync'], { unique: false })
      syncMetadataStore.createIndex('by-droneId', INDEXES.syncMetadata['by-droneId'], { unique: true })
    }

    if (!db.objectStoreNames.contains('conflictHistory')) {
      const conflictHistoryStore = db.createObjectStore('conflictHistory', { keyPath: 'id' })
      
      conflictHistoryStore.createIndex('by-droneId', INDEXES.conflictHistory['by-droneId'], { unique: false })
      conflictHistoryStore.createIndex('by-timestamp', INDEXES.conflictHistory['by-timestamp'], { unique: false })
      conflictHistoryStore.createIndex('by-severity', INDEXES.conflictHistory['by-severity'], { unique: false })
      conflictHistoryStore.createIndex('by-status', INDEXES.conflictHistory['by-status'], { unique: false })
    }

    if (!db.objectStoreNames.contains('dataCache')) {
      const dataCacheStore = db.createObjectStore('dataCache', { keyPath: 'id' })
      
      dataCacheStore.createIndex('by-expiry', INDEXES.dataCache['by-expiry'], { unique: false })
      dataCacheStore.createIndex('by-type', INDEXES.dataCache['by-type'], { unique: false })
    }
  }

  public async isAvailable(): Promise<boolean> {
    try {
      const db = await this.getDB()
      return !!db
    } catch {
      return false
    }
  }

  public async getDatabaseInfo(): Promise<{
    name: string
    version: number
    objectStores: string[]
  }> {
    const db = await this.getDB()
    return {
      name: db.name,
      version: db.version,
      objectStores: Array.from(db.objectStoreNames),
    }
  }

  public async clearAll(): Promise<void> {
    const db = await this.getDB()
    
    const tx = db.transaction([
      'flightLogs',
      'flightSummaries',
      'syncMetadata',
      'conflictHistory',
      'dataCache',
    ], 'readwrite')
    
    await tx.objectStore('flightLogs').clear()
    await tx.objectStore('flightSummaries').clear()
    await tx.objectStore('syncMetadata').clear()
    await tx.objectStore('conflictHistory').clear()
    await tx.objectStore('dataCache').clear()
    
    await tx.done
  }

  public async close(): Promise<void> {
    if (this.db) {
      this.db.close()
      this.db = null
    }
  }

  public async deleteDatabase(): Promise<void> {
    await this.close()
    
    if (typeof indexedDB !== 'undefined') {
      return new Promise((resolve, reject) => {
        const request = indexedDB.deleteDatabase(DB_NAME)
        
        request.onsuccess = () => resolve()
        request.onerror = () => reject(request.error)
        request.onblocked = () => reject(new Error('Database deletion is blocked'))
      })
    }
  }
}

export const dbManager = new DatabaseManager()
