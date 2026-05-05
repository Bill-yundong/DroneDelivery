import { LatLngAlt, BoundingBox, Vector3D } from './geometry'

export enum AirspaceClass {
  CLASS_A = 'A',
  CLASS_B = 'B',
  CLASS_C = 'C',
  CLASS_D = 'D',
  CLASS_E = 'E',
  CLASS_G = 'G',
  RESTRICTED = 'restricted',
  PROHIBITED = 'prohibited',
  WARNING = 'warning',
  DANGER = 'danger',
}

export enum AirspaceType {
  CONTROLLED = 'controlled',
  UNCONTROLLED = 'uncontrolled',
  SPECIAL_USE = 'special_use',
  TEMPORARY = 'temporary',
}

export enum AirspaceRestriction {
  NO_ENTRY = 'no_entry',
  RESTRICTED_ENTRY = 'restricted_entry',
  AUTHORIZATION_REQUIRED = 'authorization_required',
  TRANSPONDER_REQUIRED = 'transponder_required',
  COMMUNICATION_REQUIRED = 'communication_required',
}

export interface AirspaceZone {
  id: string
  name: string
  type: AirspaceType
  class?: AirspaceClass
  restrictions: AirspaceRestriction[]
  effectiveFrom: number
  effectiveUntil?: number
  altitudeFloor: number
  altitudeCeiling: number
  geometry: AirspaceGeometry
  isActive: boolean
  source: AirspaceDataSource
}

export interface AirspaceGeometry {
  type: GeometryType
  coordinates: LatLngAlt[]
  boundingBox: BoundingBox
  center: Vector3D
}

export enum GeometryType {
  POLYGON = 'polygon',
  CIRCLE = 'circle',
  RECTANGLE = 'rectangle',
  CORRIDOR = 'corridor',
}

export interface AirspaceDataSource {
  provider: string
  dataType: AirspaceDataType
  lastUpdate: number
}

export enum AirspaceDataType {
  PERMANENT = 'permanent',
  TEMPORARY = 'temporary',
  DYNAMIC = 'dynamic',
}

export interface NoFlyZone {
  id: string
  name: string
  reason: NoFlyZoneReason
  severity: RestrictionSeverity
  geometry: AirspaceGeometry
  altitudeConstraints: {
    min: number
    max: number
  }
  effectiveFrom: number
  effectiveUntil?: number
  isPermanent: boolean
  activationStatus: ActivationStatus
}

export enum NoFlyZoneReason {
  AIRPORT = 'airport',
  MILITARY = 'military',
  GOVERNMENT = 'government',
  CRITICAL_INFRASTRUCTURE = 'critical_infrastructure',
  NATURAL_RESERVE = 'natural_reserve',
  EVENT = 'event',
  EMERGENCY = 'emergency',
}

export enum RestrictionSeverity {
  CRITICAL = 'critical',
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low',
}

export enum ActivationStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  SCHEDULED = 'scheduled',
}

export interface AirspaceAlert {
  id: string
  timestamp: number
  type: AirspaceAlertType
  severity: AlertSeverity
  affectedZoneId: string
  droneIds: string[]
  message: string
  isAcknowledged: boolean
}

export enum AirspaceAlertType {
  ZONE_VIOLATION = 'zone_violation',
  TEMPORARY_RESTRICTION = 'temporary_restriction',
  AIRSPACE_CLOSURE = 'airspace_closure',
  CONFLICT_WARNING = 'conflict_warning',
  WEATHER_ADVISORY = 'weather_advisory',
}

export enum AlertSeverity {
  EMERGENCY = 'emergency',
  ALERT = 'alert',
  WARNING = 'warning',
  ADVISORY = 'advisory',
}

export interface AirspaceVolume {
  id: string
  boundingBox: BoundingBox
  altitudeRange: {
    min: number
    max: number
  }
  clearanceLevel: ClearanceLevel
  densityScore: number
  trafficCount: number
}

export enum ClearanceLevel {
  UNRESTRICTED = 'unrestricted',
  RESTRICTED = 'restricted',
  PROHIBITED = 'prohibited',
  AUTHORIZATION_ONLY = 'authorization_only',
}

export interface AirspaceSnapshot {
  timestamp: number
  activeZones: string[]
  activeRestrictions: string[]
  dronePositions: Map<string, LatLngAlt>
  alertCount: number
}
