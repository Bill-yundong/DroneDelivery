import { ConflictDetector } from '../core/ConflictDetector'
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
  DetectConflictsPayload,
  SetConfigPayload,
  ConflictDetectionResult,
  EngineStatus,
} from '../types/messages'

let detector: ConflictDetector | null = null
let detectionInterval: number | null = null
let isPaused = false
let isRunning = false
let totalDetections = 0
let lastDetectionTime = 0
let detectionTimes: number[] = []

const ctx: Worker = self as unknown as Worker

ctx.addEventListener('message', (event: MessageEvent<WorkerMessage>) => {
  handleMessage(event.data)
})

function handleMessage(message: WorkerMessage): void {
  try {
    switch (message.type) {
      case WorkerMessageType.INIT:
        handleInit(message.payload as InitPayload)
        break
      case WorkerMessageType.UPDATE_DRONE:
        handleUpdateDrone(message.payload as UpdateDronePayload)
        break
      case WorkerMessageType.REMOVE_DRONE:
        handleRemoveDrone(message.payload as RemoveDronePayload)
        break
      case WorkerMessageType.ADD_AIRSPACE_ZONE:
        handleAddAirspaceZone(message.payload as AddAirspaceZonePayload)
        break
      case WorkerMessageType.REMOVE_AIRSPACE_ZONE:
        handleRemoveAirspaceZone(message.payload as RemoveAirspaceZonePayload)
        break
      case WorkerMessageType.ADD_NO_FLY_ZONE:
        handleAddNoFlyZone(message.payload as AddNoFlyZonePayload)
        break
      case WorkerMessageType.REMOVE_NO_FLY_ZONE:
        handleRemoveNoFlyZone(message.payload as RemoveNoFlyZonePayload)
        break
      case WorkerMessageType.DETECT_CONFLICTS:
        handleDetectConflicts(message.payload as DetectConflictsPayload)
        break
      case WorkerMessageType.SET_CONFIG:
        handleSetConfig(message.payload as SetConfigPayload)
        break
      case WorkerMessageType.GET_STATUS:
        handleGetStatus()
        break
      case WorkerMessageType.PAUSE:
        handlePause()
        break
      case WorkerMessageType.RESUME:
        handleResume()
        break
      case WorkerMessageType.RESET:
        handleReset()
        break
      default:
        sendResponse({
          type: 'error',
          success: false,
          error: `Unknown message type: ${message.type}`,
          timestamp: Date.now(),
        })
    }
  } catch (error) {
    sendResponse({
      type: 'error',
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: Date.now(),
    })
  }
}

function handleInit(payload: InitPayload): void {
  detector = new ConflictDetector(payload.config)
  isRunning = true
  isPaused = false
  totalDetections = 0
  detectionTimes = []
  
  if (payload.config.detectionInterval > 0) {
    startPeriodicDetection(payload.config.detectionInterval)
  }
  
  sendResponse({
    type: 'init_complete',
    success: true,
    timestamp: Date.now(),
  })
}

function handleUpdateDrone(payload: UpdateDronePayload): void {
  if (!detector) {
    sendResponse({
      type: 'update_drone_complete',
      success: false,
      error: 'Detector not initialized',
      timestamp: Date.now(),
    })
    return
  }
  
  detector.updateDrone(payload.state)
  
  sendResponse({
    type: 'update_drone_complete',
    success: true,
    timestamp: Date.now(),
  })
}

function handleRemoveDrone(payload: RemoveDronePayload): void {
  if (!detector) {
    sendResponse({
      type: 'remove_drone_complete',
      success: false,
      error: 'Detector not initialized',
      timestamp: Date.now(),
    })
    return
  }
  
  const removed = detector.removeDrone(payload.droneId)
  
  sendResponse({
    type: 'remove_drone_complete',
    success: removed,
    timestamp: Date.now(),
  })
}

function handleAddAirspaceZone(payload: AddAirspaceZonePayload): void {
  if (!detector) {
    sendResponse({
      type: 'add_airspace_zone_complete',
      success: false,
      error: 'Detector not initialized',
      timestamp: Date.now(),
    })
    return
  }
  
  detector.addAirspaceZone(payload.zone)
  
  sendResponse({
    type: 'add_airspace_zone_complete',
    success: true,
    timestamp: Date.now(),
  })
}

function handleRemoveAirspaceZone(payload: RemoveAirspaceZonePayload): void {
  if (!detector) {
    sendResponse({
      type: 'remove_airspace_zone_complete',
      success: false,
      error: 'Detector not initialized',
      timestamp: Date.now(),
    })
    return
  }
  
  const removed = detector.removeAirspaceZone(payload.zoneId)
  
  sendResponse({
    type: 'remove_airspace_zone_complete',
    success: removed,
    timestamp: Date.now(),
  })
}

function handleAddNoFlyZone(payload: AddNoFlyZonePayload): void {
  if (!detector) {
    sendResponse({
      type: 'add_no_fly_zone_complete',
      success: false,
      error: 'Detector not initialized',
      timestamp: Date.now(),
    })
    return
  }
  
  detector.addNoFlyZone(payload.zone)
  
  sendResponse({
    type: 'add_no_fly_zone_complete',
    success: true,
    timestamp: Date.now(),
  })
}

function handleRemoveNoFlyZone(payload: RemoveNoFlyZonePayload): void {
  if (!detector) {
    sendResponse({
      type: 'remove_no_fly_zone_complete',
      success: false,
      error: 'Detector not initialized',
      timestamp: Date.now(),
    })
    return
  }
  
  const removed = detector.removeNoFlyZone(payload.zoneId)
  
  sendResponse({
    type: 'remove_no_fly_zone_complete',
    success: removed,
    timestamp: Date.now(),
  })
}

function handleDetectConflicts(payload?: DetectConflictsPayload): void {
  if (!detector) {
    sendResponse({
      type: 'conflict_detection_result',
      success: false,
      error: 'Detector not initialized',
      timestamp: Date.now(),
    })
    return
  }
  
  if (isPaused) {
    sendResponse({
      type: 'conflict_detection_result',
      success: true,
      payload: {
        conflicts: [],
        detectionTime: Date.now(),
        processTime: 0,
        droneCount: detector.getDroneCount(),
      } as ConflictDetectionResult,
      timestamp: Date.now(),
    })
    return
  }
  
  const startTime = performance.now()
  const conflicts = detector.detectAllConflicts()
  const processTime = performance.now() - startTime
  
  totalDetections++
  lastDetectionTime = Date.now()
  detectionTimes.push(processTime)
  
  if (detectionTimes.length > 100) {
    detectionTimes.shift()
  }
  
  const result: ConflictDetectionResult = {
    conflicts,
    detectionTime: lastDetectionTime,
    processTime,
    droneCount: detector.getDroneCount(),
  }
  
  sendResponse({
    type: 'conflict_detection_result',
    success: true,
    payload: result,
    timestamp: Date.now(),
  })
}

function handleSetConfig(payload: SetConfigPayload): void {
  if (!detector) {
    sendResponse({
      type: 'set_config_complete',
      success: false,
      error: 'Detector not initialized',
      timestamp: Date.now(),
    })
    return
  }
  
  detector.setConfig(payload.config)
  
  if (payload.config.detectionInterval !== undefined) {
    if (detectionInterval) {
      clearInterval(detectionInterval)
      detectionInterval = null
    }
    
    if (payload.config.detectionInterval > 0) {
      startPeriodicDetection(payload.config.detectionInterval)
    }
  }
  
  sendResponse({
    type: 'set_config_complete',
    success: true,
    timestamp: Date.now(),
  })
}

function handleGetStatus(): void {
  if (!detector) {
    sendResponse({
      type: 'engine_status',
      success: false,
      error: 'Detector not initialized',
      timestamp: Date.now(),
    })
    return
  }
  
  const avgDetectionTime = detectionTimes.length > 0
    ? detectionTimes.reduce((a, b) => a + b, 0) / detectionTimes.length
    : 0
  
  const status: EngineStatus = {
    isRunning,
    isPaused,
    droneCount: detector.getDroneCount(),
    airspaceZoneCount: detector.getAirspaceZoneCount(),
    noFlyZoneCount: detector.getNoFlyZoneCount(),
    activeConflictCount: 0,
    totalDetections,
    lastDetectionTime,
    avgDetectionTime,
  }
  
  sendResponse({
    type: 'engine_status',
    success: true,
    payload: status,
    timestamp: Date.now(),
  })
}

function handlePause(): void {
  isPaused = true
  
  sendResponse({
    type: 'pause_complete',
    success: true,
    timestamp: Date.now(),
  })
}

function handleResume(): void {
  isPaused = false
  
  sendResponse({
    type: 'resume_complete',
    success: true,
    timestamp: Date.now(),
  })
}

function handleReset(): void {
  if (detectionInterval) {
    clearInterval(detectionInterval)
    detectionInterval = null
  }
  
  if (detector) {
    detector.clearAll()
  }
  
  isRunning = false
  isPaused = false
  totalDetections = 0
  detectionTimes = []
  lastDetectionTime = 0
  
  sendResponse({
    type: 'reset_complete',
    success: true,
    timestamp: Date.now(),
  })
}

function startPeriodicDetection(interval: number): void {
  if (detectionInterval) {
    clearInterval(detectionInterval)
  }
  
  detectionInterval = window.setInterval(() => {
    if (!isPaused && detector) {
      handleDetectConflicts()
    }
  }, interval)
}

function sendResponse(response: WorkerResponse): void {
  ctx.postMessage(response)
}

export {}
