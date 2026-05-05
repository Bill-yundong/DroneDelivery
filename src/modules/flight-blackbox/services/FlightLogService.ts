import { v4 as uuidv4 } from 'uuid'
import { IDBPDatabase, IDBPTransaction } from 'idb'
import { dbManager } from '../database/DatabaseManager'
import { FlightBlackboxDBSchema } from '../database/schema'
import { FlightLogEntry, FlightSummary, FlightPhase, DroneStatus, FlightPlanStatus } from '@/types'

function convertDroneStatusToFlightPlanStatus(status: DroneStatus): FlightPlanStatus {
  switch (status) {
    case DroneStatus.CRUISING:
    case DroneStatus.TAKEOFF:
    case DroneStatus.LANDING:
    case DroneStatus.HOVERING:
      return FlightPlanStatus.ACTIVE
    case DroneStatus.EMERGENCY:
      return FlightPlanStatus.ABORTED
    case DroneStatus.IDLE:
    case DroneStatus.OFFLINE:
    default:
      return FlightPlanStatus.COMPLETED
  }
}

export interface FlightLogQueryOptions {
  droneId?: string
  startTime?: number
  endTime?: number
  status?: DroneStatus
  flightPhase?: FlightPhase
  isCritical?: boolean
  limit?: number
  offset?: number
  orderBy?: 'timestamp' | 'droneId'
  orderDirection?: 'asc' | 'desc'
}

export interface PagedResult<T> {
  data: T[]
  total: number
  page: number
  pageSize: number
  hasMore: boolean
}

export class FlightLogService {
  private db: IDBPDatabase<FlightBlackboxDBSchema> | null = null

  constructor() {}

  private async getDB(): Promise<IDBPDatabase<FlightBlackboxDBSchema>> {
    if (!this.db) {
      this.db = await dbManager.getDB()
    }
    return this.db
  }

  public async addLog(entry: Omit<FlightLogEntry, 'id'>): Promise<string> {
    const db = await this.getDB()
    
    const logEntry: FlightLogEntry = {
      ...entry,
      id: uuidv4(),
    }
    
    await db.put('flightLogs', logEntry)
    return logEntry.id
  }

  public async addLogs(entries: Omit<FlightLogEntry, 'id'>[]): Promise<string[]> {
    const db = await this.getDB()
    
    const tx = db.transaction('flightLogs', 'readwrite')
    const store = tx.objectStore('flightLogs')
    
    const ids: string[] = []
    
    for (const entry of entries) {
      const logEntry: FlightLogEntry = {
        ...entry,
        id: uuidv4(),
      }
      await store.put(logEntry)
      ids.push(logEntry.id)
    }
    
    await tx.done
    return ids
  }

  public async getLog(id: string): Promise<FlightLogEntry | undefined> {
    const db = await this.getDB()
    return db.get('flightLogs', id)
  }

  public async queryLogs(options: FlightLogQueryOptions): Promise<FlightLogEntry[]> {
    const db = await this.getDB()
    
    let results: FlightLogEntry[] = []
    
    if (options.droneId && options.startTime !== undefined) {
      const index = db.transaction('flightLogs').store.index('by-droneAndTimestamp')
      const range = IDBKeyRange.bound(
        [options.droneId, options.startTime],
        [options.droneId, options.endTime || Date.now()]
      )
      
      let cursor = await index.openCursor(range, this.getDirection(options))
      let count = 0
      const limit = options.limit || Infinity
      const offset = options.offset || 0
      
      while (cursor && count < offset + limit) {
        if (count >= offset) {
          results.push(cursor.value)
        }
        count++
        cursor = await cursor.continue()
      }
      
      return results
    }
    
    if (options.droneId) {
      const index = db.transaction('flightLogs').store.index('by-droneId')
      const range = IDBKeyRange.only(options.droneId)
      
      let cursor = await index.openCursor(range, this.getDirection(options))
      let count = 0
      const limit = options.limit || Infinity
      const offset = options.offset || 0
      
      while (cursor && count < offset + limit) {
        const entry = cursor.value
        
        if (this.matchesFilters(entry, options)) {
          if (count >= offset) {
            results.push(entry)
          }
          count++
        }
        
        cursor = await cursor.continue()
      }
      
      return results
    }
    
    if (options.startTime !== undefined) {
      const index = db.transaction('flightLogs').store.index('by-timestamp')
      const range = IDBKeyRange.bound(
        options.startTime,
        options.endTime || Date.now()
      )
      
      let cursor = await index.openCursor(range, this.getDirection(options))
      let count = 0
      const limit = options.limit || Infinity
      const offset = options.offset || 0
      
      while (cursor && count < offset + limit) {
        const entry = cursor.value
        
        if (this.matchesFilters(entry, options)) {
          if (count >= offset) {
            results.push(entry)
          }
          count++
        }
        
        cursor = await cursor.continue()
      }
      
      return results
    }
    
    const allLogs = await db.getAll('flightLogs')
    return allLogs
      .filter(entry => this.matchesFilters(entry, options))
      .slice(options.offset || 0, (options.offset || 0) + (options.limit || Infinity))
  }

  public async queryLogsPaged(options: FlightLogQueryOptions): Promise<PagedResult<FlightLogEntry>> {
    const allResults = await this.queryLogs({
      ...options,
      limit: undefined,
      offset: undefined,
    })
    
    const pageSize = options.limit || 50
    const page = Math.floor((options.offset || 0) / pageSize) + 1
    
    const start = (page - 1) * pageSize
    const end = start + pageSize
    
    return {
      data: allResults.slice(start, end),
      total: allResults.length,
      page,
      pageSize,
      hasMore: end < allResults.length,
    }
  }

  public async getCriticalLogs(droneId?: string, limit?: number): Promise<FlightLogEntry[]> {
    return this.queryLogs({
      droneId,
      isCritical: true,
      limit,
      orderBy: 'timestamp',
      orderDirection: 'desc',
    })
  }

  public async getLogsByPhase(droneId: string, phase: FlightPhase, limit?: number): Promise<FlightLogEntry[]> {
    return this.queryLogs({
      droneId,
      flightPhase: phase,
      limit,
      orderBy: 'timestamp',
      orderDirection: 'desc',
    })
  }

  public async getLogCount(droneId?: string): Promise<number> {
    const db = await this.getDB()
    
    if (droneId) {
      const index = db.transaction('flightLogs').store.index('by-droneId')
      const range = IDBKeyRange.only(droneId)
      return index.count(range)
    }
    
    return db.count('flightLogs')
  }

  public async deleteLogsByTimeRange(droneId: string, startTime: number, endTime: number): Promise<number> {
    const db = await this.getDB()
    
    const tx = db.transaction('flightLogs', 'readwrite')
    const index = tx.store.index('by-droneAndTimestamp')
    const range = IDBKeyRange.bound(
      [droneId, startTime],
      [droneId, endTime]
    )
    
    let deletedCount = 0
    let cursor = await index.openCursor(range)
    
    while (cursor) {
      await cursor.delete()
      deletedCount++
      cursor = await cursor.continue()
    }
    
    await tx.done
    return deletedCount
  }

  public async deleteOldLogs(droneId: string, olderThan: number): Promise<number> {
    return this.deleteLogsByTimeRange(droneId, 0, olderThan)
  }

  public async generateFlightSummary(
    droneId: string,
    flightId: string,
    startTime: number,
    endTime?: number
  ): Promise<FlightSummary> {
    const db = await this.getDB()
    
    const logs = await this.queryLogs({
      droneId,
      startTime,
      endTime: endTime || Date.now(),
      orderBy: 'timestamp',
      orderDirection: 'asc',
    })
    
    if (logs.length === 0) {
      throw new Error('No flight logs found for the specified time range')
    }
    
    const firstLog = logs[0]
    const lastLog = logs[logs.length - 1]
    
    let totalDistance = 0
    let maxAltitude = -Infinity
    let maxSpeed = -Infinity
    let totalSpeed = 0
    let incidentCount = 0
    
    for (let i = 0; i < logs.length; i++) {
      const log = logs[i]
      
      maxAltitude = Math.max(maxAltitude, log.altitude)
      maxSpeed = Math.max(maxSpeed, log.speed)
      totalSpeed += log.speed
      
      if (log.isCritical) {
        incidentCount++
      }
      
      if (i > 0) {
        const prevLog = logs[i - 1]
        
        const dx = log.position.lng - prevLog.position.lng
        const dy = log.position.lat - prevLog.position.lat
        
        const distance = Math.sqrt(dx * dx + dy * dy) * 111000
        totalDistance += distance
      }
    }
    
    const summary: FlightSummary = {
      flightId,
      droneId,
      startTime: firstLog.timestamp,
      endTime: lastLog.timestamp,
      duration: lastLog.timestamp - firstLog.timestamp,
      distance: totalDistance,
      maxAltitude,
      avgSpeed: totalSpeed / logs.length,
      maxSpeed,
      waypointsVisited: 0,
      totalWaypoints: 0,
      batteryStart: firstLog.batteryLevel,
      batteryEnd: lastLog.batteryLevel,
      batteryUsed: firstLog.batteryLevel - lastLog.batteryLevel,
      status: convertDroneStatusToFlightPlanStatus(lastLog.status),
      priority: 1,
      hasIncidents: incidentCount > 0,
      incidentCount,
    }
    
    await db.put('flightSummaries', summary)
    
    return summary
  }

  public async getFlightSummary(flightId: string): Promise<FlightSummary | undefined> {
    const db = await this.getDB()
    return db.get('flightSummaries', flightId)
  }

  public async getFlightSummariesByDrone(
    droneId: string,
    limit?: number
  ): Promise<FlightSummary[]> {
    const db = await this.getDB()
    
    const index = db.transaction('flightSummaries').store.index('by-droneId')
    const range = IDBKeyRange.only(droneId)
    
    const results: FlightSummary[] = []
    let cursor = await index.openCursor(range, 'prev')
    let count = 0
    
    while (cursor && (!limit || count < limit)) {
      results.push(cursor.value)
      count++
      cursor = await cursor.continue()
    }
    
    return results
  }

  public async deleteFlightSummary(flightId: string): Promise<boolean> {
    const db = await this.getDB()
    await db.delete('flightSummaries', flightId)
    return true
  }

  private getDirection(options: FlightLogQueryOptions): IDBCursorDirection {
    if (options.orderDirection === 'asc') {
      return 'next'
    }
    return 'prev'
  }

  private matchesFilters(entry: FlightLogEntry, options: FlightLogQueryOptions): boolean {
    if (options.status !== undefined && entry.status !== options.status) {
      return false
    }
    
    if (options.flightPhase !== undefined && entry.flightPhase !== options.flightPhase) {
      return false
    }
    
    if (options.isCritical !== undefined && entry.isCritical !== options.isCritical) {
      return false
    }
    
    if (options.startTime !== undefined && entry.timestamp < options.startTime) {
      return false
    }
    
    if (options.endTime !== undefined && entry.timestamp > options.endTime) {
      return false
    }
    
    return true
  }
}

export const flightLogService = new FlightLogService()
