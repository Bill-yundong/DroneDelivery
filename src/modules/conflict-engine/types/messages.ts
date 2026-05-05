import { Vector3D, LatLngAlt, BoundingSphere } from '@/types'
import { 
  ConflictType, 
  ConflictSeverity, 
  ConflictStatus,
  ResolutionType,
  DroneStatus,
  AirspaceZone,
  NoFlyZone
} from '@/types'

export enum WorkerMessageType {
  INIT = 'init',
  UPDATE_DRONE = 'update_drone',
  REMOVE_DRONE = 'remove_drone',
  ADD_AIRSPACE_ZONE = 'add_airspace_zone',
  REMOVE_AIRSPACE_ZONE = 'remove_airspace_zone',
  ADD_NO_FLY_ZONE = 'add_no_fly_zone',
  REMOVE_NO_FLY_ZONE = 'remove_no_fly_zone',
  DETECT_CONFLICTS = 'detect_conflicts',
  SET_CONFIG = 'set_config',
  GET_STATUS = 'get_status',
  PAUSE = 'pause',
  RESUME = 'resume',
  RESET = 'reset',
}

export interface WorkerMessage {
  type: WorkerMessageType
  id?: string
  payload?: unknown
  timestamp: number
}

export interface InitPayload {
  config: ConflictEngineConfig
}

export interface UpdateDronePayload {
  droneId: string
  state: DroneStateSnapshot
}

export interface RemoveDronePayload {
  droneId: string
}

export interface AddAirspaceZonePayload {
  zone: AirspaceZone
}

export interface RemoveAirspaceZonePayload {
  zoneId: string
}

export interface AddNoFlyZonePayload {
  zone: NoFlyZone
}

export interface RemoveNoFlyZonePayload {
  zoneId: string
}

export interface DetectConflictsPayload {
  lookaheadTime?: number
}

export interface SetConfigPayload {
  config: Partial<ConflictEngineConfig>
}

export interface WorkerResponse {
  type: string
  success: boolean
  payload?: unknown
  error?: string
  timestamp: number
}

export interface ConflictDetectionResult {
  conflicts: ConflictInfo[]
  detectionTime: number
  processTime: number
  droneCount: number
}

export interface ConflictInfo {
  id: string
  type: ConflictType
  severity: ConflictSeverity
  status: ConflictStatus
  primaryDrone: string
  secondaryDrone?: string
  obstacleId?: string
  zoneId?: string
  estimatedTimeToConflict: number
  distanceAtClosestPoint: number
  closestPointPosition: LatLngAlt
  primaryVelocity: Vector3D
  secondaryVelocity?: Vector3D
  resolutionAction?: ResolutionActionInfo
  detectedAt: number
}

export interface ResolutionActionInfo {
  type: ResolutionType
  targetAltitude?: number
  targetHeading?: number
  targetSpeed?: number
  isEmergency: boolean
  executionTime?: number
}

export interface DroneStateSnapshot {
  droneId: string
  position: LatLngAlt
  velocity: Vector3D
  heading: number
  status: DroneStatus
  boundingSphere: BoundingSphere
  timestamp: number
  priority: number
}

export interface ConflictEngineConfig {
  detectionInterval: number
  lookaheadTime: number
  minimumSeparationDistance: number
  horizontalSeparation: number
  verticalSeparation: number
  warningDistanceMultiplier: number
  alertDistanceMultiplier: number
  maxPredictionTime: number
  positionHistorySize: number
  enableDroneDroneDetection: boolean
  enableDroneObstacleDetection: boolean
  enableNoFlyZoneDetection: boolean
  enableAirspaceZoneDetection: boolean
  resolutionEnabled: boolean
  defaultResolutionType: ResolutionType
  emergencyLandingAltitude: number
}

export const DEFAULT_ENGINE_CONFIG: ConflictEngineConfig = {
  detectionInterval: 100,
  lookaheadTime: 30,
  minimumSeparationDistance: 50,
  horizontalSeparation: 30,
  verticalSeparation: 15,
  warningDistanceMultiplier: 2,
  alertDistanceMultiplier: 1.5,
  maxPredictionTime: 60,
  positionHistorySize: 100,
  enableDroneDroneDetection: true,
  enableDroneObstacleDetection: true,
  enableNoFlyZoneDetection: true,
  enableAirspaceZoneDetection: true,
  resolutionEnabled: true,
  defaultResolutionType: ResolutionType.ALTITUDE_CHANGE,
  emergencyLandingAltitude: 50,
}

export interface EngineStatus {
  isRunning: boolean
  isPaused: boolean
  droneCount: number
  airspaceZoneCount: number
  noFlyZoneCount: number
  activeConflictCount: number
  totalDetections: number
  lastDetectionTime: number
  avgDetectionTime: number
}

export interface PositionHistory {
  droneId: string
  positions: LatLngAlt[]
  velocities: Vector3D[]
  timestamps: number[]
  maxSize: number
}

export interface PredictedPath {
  droneId: string
  predictedPositions: PredictedPosition[]
  predictionTime: number
  lookaheadTime: number
}

export interface PredictedPosition {
  position: LatLngAlt
  velocity: Vector3D
  timeOffset: number
  confidence: number
}
