import { LatLngAlt, Vector3D, Quaternion, EulerAngles } from './geometry'
import { DroneStatus, FlightPriority, FlightPlanStatus } from './drone'

export interface FlightLogEntry {
  id: string
  droneId: string
  timestamp: number
  flightPhase: FlightPhase
  position: LatLngAlt
  velocity: Vector3D
  acceleration: Vector3D
  orientation: EulerAngles
  attitude: Quaternion
  altitude: number
  speed: number
  heading: number
  batteryVoltage: number
  batteryCurrent: number
  batteryLevel: number
  signalStrength: number
  satelliteCount: number
  hdop: number
  vdop: number
  status: DroneStatus
  waypointIndex?: number
  targetWaypoint?: string
  errorCode?: string
  errorMessage?: string
  sensorData?: SensorData
  isCritical: boolean
}

export enum FlightPhase {
  PRE_FLIGHT = 'pre_flight',
  TAKEOFF = 'takeoff',
  CLIMB = 'climb',
  CRUISE = 'cruise',
  DESCENT = 'descent',
  LANDING = 'landing',
  HOVER = 'hover',
  MANEUVER = 'maneuver',
  EMERGENCY = 'emergency',
  POST_FLIGHT = 'post_flight',
}

export interface SensorData {
  gps?: GPSData
  imu?: IMUData
  barometer?: BarometerData
  compass?: CompassData
  lidar?: LIDARData
  radar?: RadarData
}

export interface GPSData {
  satellites: number
  hdop: number
  vdop: number
  fixType: GPSFixType
  timeSinceFirstFix: number
}

export enum GPSFixType {
  NO_FIX = 0,
  FIX_2D = 1,
  FIX_3D = 2,
  DIFFERENTIAL = 3,
  RTK_FLOAT = 4,
  RTK_FIXED = 5,
}

export interface IMUData {
  accelerometer: Vector3D
  gyroscope: Vector3D
  magnetometer?: Vector3D
  temperature: number
  calibrationStatus: number
}

export interface BarometerData {
  pressure: number
  temperature: number
  altitude: number
  verticalSpeed: number
}

export interface CompassData {
  heading: number
  declination: number
  calibrationQuality: number
}

export interface LIDARData {
  distanceMeasurements: DistanceMeasurement[]
  scanAngle: number
  scanRate: number
}

export interface DistanceMeasurement {
  angle: number
  distance: number
  confidence: number
  timestamp: number
}

export interface RadarData {
  tracks: RadarTrack[]
  scanCount: number
  lastScanTime: number
}

export interface RadarTrack {
  id: string
  position: Vector3D
  velocity: Vector3D
  confidence: number
  classification: ObjectClassification
}

export enum ObjectClassification {
  UNKNOWN = 'unknown',
  DRONE = 'drone',
  AIRCRAFT = 'aircraft',
  BIRD = 'bird',
  OBSTACLE = 'obstacle',
}

export interface ConflictDetection {
  id: string
  timestamp: number
  type: ConflictType
  severity: ConflictSeverity
  participants: ConflictParticipant[]
  estimatedTimeToConflict: number
  distanceAtClosestPoint: number
  isResolved: boolean
  resolutionAction?: ResolutionAction
  status: ConflictStatus
}

export enum ConflictType {
  DRONE_DRONE = 'drone_drone',
  DRONE_OBSTACLE = 'drone_obstacle',
  DRONE_NO_FLY_ZONE = 'drone_no_fly_zone',
  DRONE_AIRSPACE = 'drone_airspace',
}

export enum ConflictSeverity {
  IMMEDIATE = 'immediate',
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low',
  POTENTIAL = 'potential',
}

export interface ConflictParticipant {
  droneId: string
  position: LatLngAlt
  velocity: Vector3D
  heading: number
  role: ParticipantRole
}

export enum ParticipantRole {
  PRIMARY = 'primary',
  SECONDARY = 'secondary',
  OBSTACLE = 'obstacle',
}

export interface ResolutionAction {
  type: ResolutionType
  targetAltitude?: number
  targetHeading?: number
  targetSpeed?: number
  waypointOffset?: Vector3D
  isEmergency: boolean
  executionTime: number
}

export enum ResolutionType {
  ALTITUDE_CHANGE = 'altitude_change',
  HEADING_CHANGE = 'heading_change',
  SPEED_CHANGE = 'speed_change',
  COMBINED = 'combined',
  HOVER = 'hover',
  RETURN_TO_BASE = 'return_to_base',
  EMERGENCY_LAND = 'emergency_land',
}

export enum ConflictStatus {
  DETECTED = 'detected',
  ANALYZING = 'analyzing',
  RESOLVING = 'resolving',
  RESOLVED = 'resolved',
  ESCALATED = 'escalated',
  CLEARED = 'cleared',
}

export interface SyncStatus {
  lastSyncTime: number
  syncInterval: number
  pendingEntries: number
  failedSyncs: number
  isConnected: boolean
  latency: number
}

export interface FlightSummary {
  flightId: string
  droneId: string
  startTime: number
  endTime?: number
  duration?: number
  distance: number
  maxAltitude: number
  avgSpeed: number
  maxSpeed: number
  waypointsVisited: number
  totalWaypoints: number
  batteryStart: number
  batteryEnd: number
  batteryUsed: number
  status: FlightPlanStatus
  priority: FlightPriority
  hasIncidents: boolean
  incidentCount: number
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
