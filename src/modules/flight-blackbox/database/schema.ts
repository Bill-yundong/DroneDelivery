import { 
  FlightLogEntry, 
  FlightSummary, 
  SyncStatus,
  ConflictDetection
} from '@/types'

export interface FlightBlackboxDBSchema {
  flightLogs: {
    key: string
    value: FlightLogEntry
    indexes: {
      'by-droneId': string
      'by-timestamp': number
      'by-droneAndTimestamp': [string, number]
      'by-status': string
      'by-flightPhase': string
      'by-isCritical': boolean
    }
  }
  
  flightSummaries: {
    key: string
    value: FlightSummary
    indexes: {
      'by-droneId': string
      'by-startTime': number
      'by-status': string
      'by-hasIncidents': boolean
    }
  }
  
  syncMetadata: {
    key: string
    value: SyncMetadata
    indexes: {
      'by-lastSync': number
      'by-droneId': string
    }
  }
  
  conflictHistory: {
    key: string
    value: ConflictRecord
    indexes: {
      'by-droneId': string
      'by-timestamp': number
      'by-severity': string
      'by-status': string
    }
  }
  
  dataCache: {
    key: string
    value: CachedData
    indexes: {
      'by-expiry': number
      'by-type': string
    }
  }
}

export interface SyncMetadata {
  id: string
  droneId: string
  lastSyncTime: number
  lastLocalTimestamp: number
  lastRemoteTimestamp: number
  pendingSyncCount: number
  failedSyncCount: number
  syncStatus: 'idle' | 'syncing' | 'error'
  lastError?: string
  syncInterval: number
  isConnected: boolean
}

export interface ConflictRecord extends ConflictDetection {
  resolvedAt?: number
  resolutionResult?: string
  isAcknowledged: boolean
  acknowledgedBy?: string
  acknowledgedAt?: number
}

export interface CachedData {
  id: string
  type: 'flight-log' | 'flight-summary' | 'conflict' | 'sync-metadata'
  data: unknown
  createdAt: number
  expiresAt: number
  source: 'local' | 'remote'
}

export const DB_VERSION = 1
export const DB_NAME = 'drone-flight-blackbox'

export const OBJECT_STORES = {
  FLIGHT_LOGS: 'flightLogs',
  FLIGHT_SUMMARIES: 'flightSummaries',
  SYNC_METADATA: 'syncMetadata',
  CONFLICT_HISTORY: 'conflictHistory',
  DATA_CACHE: 'dataCache',
}

export const INDEXES: {
  flightLogs: Record<string, string | string[]>
  flightSummaries: Record<string, string | string[]>
  syncMetadata: Record<string, string | string[]>
  conflictHistory: Record<string, string | string[]>
  dataCache: Record<string, string | string[]>
} = {
  flightLogs: {
    'by-droneId': 'droneId',
    'by-timestamp': 'timestamp',
    'by-droneAndTimestamp': ['droneId', 'timestamp'],
    'by-status': 'status',
    'by-flightPhase': 'flightPhase',
    'by-isCritical': 'isCritical',
  },
  flightSummaries: {
    'by-droneId': 'droneId',
    'by-startTime': 'startTime',
    'by-status': 'status',
    'by-hasIncidents': 'hasIncidents',
  },
  syncMetadata: {
    'by-lastSync': 'lastSyncTime',
    'by-droneId': 'droneId',
  },
  conflictHistory: {
    'by-droneId': 'primaryDrone',
    'by-timestamp': 'detectedAt',
    'by-severity': 'severity',
    'by-status': 'status',
  },
  dataCache: {
    'by-expiry': 'expiresAt',
    'by-type': 'type',
  },
}
