import { Vector3D, Quaternion, EulerAngles, LatLngAlt, BoundingSphere } from './geometry'

export enum DroneStatus {
  IDLE = 'idle',
  TAKEOFF = 'takeoff',
  CRUISING = 'cruising',
  LANDING = 'landing',
  HOVERING = 'hovering',
  EMERGENCY = 'emergency',
  OFFLINE = 'offline',
}

export enum DroneType {
  DELIVERY = 'delivery',
  INSPECTION = 'inspection',
  SURVEILLANCE = 'surveillance',
  MULTIROTOR = 'multirotor',
  FIXED_WING = 'fixed_wing',
}

export interface DroneCapability {
  maxSpeed: number
  maxAltitude: number
  maxPayload: number
  maxFlightTime: number
  obstacleAvoidanceRadius: number
}

export interface DroneState {
  droneId: string
  timestamp: number
  position: LatLngAlt
  velocity: Vector3D
  heading: number
  batteryLevel: number
  status: DroneStatus
  acceleration?: Vector3D
  orientation?: EulerAngles
  attitude?: Quaternion
  altitude?: number
  speed?: number
  signalStrength?: number
  isAutonomous?: boolean
  currentWaypoint?: number
  totalWaypoints?: number
  estimatedArrival?: number
}

export interface Drone {
  id: string
  name: string
  model: string
  type?: DroneType
  capability?: DroneCapability
  currentState?: DroneState
  manufacturer?: string
  registrationNumber?: string
  homeBase?: LatLngAlt
  lastUpdate?: number
  healthStatus?: DroneHealth
  maxPayload?: number
  maxFlightTime?: number
  maxSpeed?: number
}

export interface DroneHealth {
  batteryHealth: number
  motorHealth: number
  sensorHealth: number
  overallHealth: number
  lastMaintenance: number
  maintenanceDue: boolean
}

export interface FlightPlan {
  id: string
  droneId: string
  waypoints: Waypoint[]
  estimatedStartTime: number
  estimatedEndTime: number
  actualStartTime?: number
  actualEndTime?: number
  status: FlightPlanStatus
  priority: FlightPriority
  altitudeConstraint?: AltitudeConstraint
}

export interface Waypoint {
  id: string
  index: number
  position: LatLngAlt
  speed: number
  isHoldPoint: boolean
  holdDuration?: number
  action?: WaypointAction
}

export enum WaypointAction {
  TAKEOFF = 'takeoff',
  LAND = 'land',
  HOVER = 'hover',
  WAYPOINT = 'waypoint',
}

export enum FlightPlanStatus {
  PENDING = 'pending',
  ACTIVE = 'active',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
  ABORTED = 'aborted',
}

export enum FlightPriority {
  LOW = 0,
  NORMAL = 1,
  HIGH = 2,
  EMERGENCY = 3,
}

export interface AltitudeConstraint {
  minAltitude: number
  maxAltitude: number
  preferredAltitude: number
}

export interface DroneBoundingVolume {
  droneId: string
  boundingSphere: BoundingSphere
  timestamp: number
  velocity: Vector3D
}
