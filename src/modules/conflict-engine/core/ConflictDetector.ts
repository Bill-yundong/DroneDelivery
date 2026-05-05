import { v4 as uuidv4 } from 'uuid'
import { GeometryUtils } from '../utils/geometryUtils'
import {
  ConflictInfo,
  ConflictEngineConfig,
  DroneStateSnapshot,
  PredictedPath,
  PredictedPosition,
  ResolutionActionInfo,
  DEFAULT_ENGINE_CONFIG,
} from '../types/messages'
import {
  Vector3D,
  LatLngAlt,
  AirspaceZone,
  NoFlyZone,
  GeometryType,
  ResolutionType,
  ConflictType,
  ConflictSeverity,
  ConflictStatus,
  RestrictionSeverity,
} from '@/types'

interface DroneTrack {
  snapshot: DroneStateSnapshot
  predictedPath?: PredictedPath
}

function convertRestrictionSeverity(severity: RestrictionSeverity): ConflictSeverity {
  switch (severity) {
    case RestrictionSeverity.CRITICAL:
      return ConflictSeverity.IMMEDIATE
    case RestrictionSeverity.HIGH:
      return ConflictSeverity.HIGH
    case RestrictionSeverity.MEDIUM:
      return ConflictSeverity.MEDIUM
    case RestrictionSeverity.LOW:
      return ConflictSeverity.LOW
    default:
      return ConflictSeverity.MEDIUM
  }
}

export class ConflictDetector {
  private config: ConflictEngineConfig
  private droneTracks: Map<string, DroneTrack> = new Map()
  private airspaceZones: Map<string, AirspaceZone> = new Map()
  private noFlyZones: Map<string, NoFlyZone> = new Map()
  private referencePoint: LatLngAlt = { lat: 0, lng: 0, alt: 0 }

  constructor(config?: Partial<ConflictEngineConfig>) {
    this.config = { ...DEFAULT_ENGINE_CONFIG, ...config }
  }

  public updateDrone(snapshot: DroneStateSnapshot): void {
    this.droneTracks.set(snapshot.droneId, {
      snapshot,
      predictedPath: this.predictPath(snapshot),
    })
  }

  public removeDrone(droneId: string): boolean {
    return this.droneTracks.delete(droneId)
  }

  public addAirspaceZone(zone: AirspaceZone): void {
    this.airspaceZones.set(zone.id, zone)
  }

  public removeAirspaceZone(zoneId: string): boolean {
    return this.airspaceZones.delete(zoneId)
  }

  public addNoFlyZone(zone: NoFlyZone): void {
    this.noFlyZones.set(zone.id, zone)
  }

  public removeNoFlyZone(zoneId: string): boolean {
    return this.noFlyZones.delete(zoneId)
  }

  public setConfig(config: Partial<ConflictEngineConfig>): void {
    this.config = { ...this.config, ...config }
  }

  public getConfig(): ConflictEngineConfig {
    return { ...this.config }
  }

  public getDroneCount(): number {
    return this.droneTracks.size
  }

  public getAirspaceZoneCount(): number {
    return this.airspaceZones.size
  }

  public getNoFlyZoneCount(): number {
    return this.noFlyZones.size
  }

  public setReferencePoint(point: LatLngAlt): void {
    this.referencePoint = point
  }

  public detectAllConflicts(): ConflictInfo[] {
    const conflicts: ConflictInfo[] = []
    
    if (this.config.enableDroneDroneDetection) {
      conflicts.push(...this.detectDroneDroneConflicts())
    }
    
    if (this.config.enableNoFlyZoneDetection) {
      conflicts.push(...this.detectNoFlyZoneConflicts())
    }
    
    if (this.config.enableAirspaceZoneDetection) {
      conflicts.push(...this.detectAirspaceZoneConflicts())
    }
    
    return this.deduplicateConflicts(conflicts)
  }

  private detectDroneDroneConflicts(): ConflictInfo[] {
    const conflicts: ConflictInfo[] = []
    const droneIds = Array.from(this.droneTracks.keys())
    
    for (let i = 0; i < droneIds.length; i++) {
      for (let j = i + 1; j < droneIds.length; j++) {
        const trackA = this.droneTracks.get(droneIds[i])!
        const trackB = this.droneTracks.get(droneIds[j])!
        
        const conflict = this.checkDroneDroneConflict(trackA, trackB)
        if (conflict) {
          conflicts.push(conflict)
        }
      }
    }
    
    return conflicts
  }

  private checkDroneDroneConflict(
    trackA: DroneTrack,
    trackB: DroneTrack
  ): ConflictInfo | null {
    const posA = GeometryUtils.latLngToVector3D(trackA.snapshot.position, this.referencePoint)
    const posB = GeometryUtils.latLngToVector3D(trackB.snapshot.position, this.referencePoint)
    
    const velA = GeometryUtils.velocityToVector3D(
      trackA.snapshot.velocity,
      trackA.snapshot.heading
    )
    const velB = GeometryUtils.velocityToVector3D(
      trackB.snapshot.velocity,
      trackB.snapshot.heading
    )
    
    const currentDistance = GeometryUtils.distance3D(posA, posB)
    const currentHorizontalDistance = GeometryUtils.distance2D(posA, posB)
    const currentVerticalDistance = GeometryUtils.verticalDistance(posA, posB)
    
    if (
      currentHorizontalDistance <= this.config.horizontalSeparation &&
      currentVerticalDistance <= this.config.verticalSeparation
    ) {
      return this.createDroneDroneConflict(
        trackA,
        trackB,
        posA,
        posB,
        0,
        currentDistance,
        ConflictSeverity.IMMEDIATE
      )
    }
    
    const prediction = GeometryUtils.sphereWillIntersectSphere(
      posA,
      velA,
      trackA.snapshot.boundingSphere.radius,
      posB,
      velB,
      trackB.snapshot.boundingSphere.radius,
      this.config.lookaheadTime
    )
    
    if (prediction.willIntersect || prediction.distanceAtClosest < this.config.minimumSeparationDistance) {
      const severity = this.calculateSeverity(prediction.timeToCollision)
      
      return this.createDroneDroneConflict(
        trackA,
        trackB,
        posA,
        posB,
        prediction.timeToCollision,
        prediction.distanceAtClosest,
        severity,
        prediction.closestPoint
      )
    }
    
    return null
  }

  private createDroneDroneConflict(
    trackA: DroneTrack,
    trackB: DroneTrack,
    posA: Vector3D,
    posB: Vector3D,
    timeToConflict: number,
    distanceAtClosest: number,
    severity: ConflictSeverity,
    closestPoint?: Vector3D
  ): ConflictInfo {
    const primaryDrone = trackA.snapshot.priority >= trackB.snapshot.priority 
      ? trackA.snapshot.droneId 
      : trackB.snapshot.droneId
    const secondaryDrone = primaryDrone === trackA.snapshot.droneId 
      ? trackB.snapshot.droneId 
      : trackA.snapshot.droneId
    
    const primaryTrack = primaryDrone === trackA.snapshot.droneId ? trackA : trackB
    const secondaryTrack = primaryDrone === trackA.snapshot.droneId ? trackB : trackA
    
    let closestPosition: LatLngAlt
    if (closestPoint) {
      closestPosition = GeometryUtils.vector3DToLatLngAlt(closestPoint, this.referencePoint)
    } else {
      closestPosition = {
        lat: (primaryTrack.snapshot.position.lat + secondaryTrack.snapshot.position.lat) / 2,
        lng: (primaryTrack.snapshot.position.lng + secondaryTrack.snapshot.position.lng) / 2,
        alt: (primaryTrack.snapshot.position.alt + secondaryTrack.snapshot.position.alt) / 2,
      }
    }
    
    const resolutionAction: ResolutionActionInfo | undefined = this.config.resolutionEnabled
      ? this.generateResolutionAction(primaryTrack, secondaryTrack, severity)
      : undefined
    
    return {
      id: uuidv4(),
      type: ConflictType.DRONE_DRONE,
      severity,
      status: ConflictStatus.DETECTED,
      primaryDrone,
      secondaryDrone,
      estimatedTimeToConflict: timeToConflict,
      distanceAtClosestPoint: distanceAtClosest,
      closestPointPosition: closestPosition,
      primaryVelocity: primaryTrack.snapshot.velocity,
      secondaryVelocity: secondaryTrack.snapshot.velocity,
      resolutionAction,
      detectedAt: Date.now(),
    }
  }

  private detectNoFlyZoneConflicts(): ConflictInfo[] {
    const conflicts: ConflictInfo[] = []
    
    this.droneTracks.forEach((track, droneId) => {
      this.noFlyZones.forEach((zone, zoneId) => {
        const conflict = this.checkNoFlyZoneConflict(track, zone)
        if (conflict) {
          conflicts.push({
            ...conflict,
            primaryDrone: droneId,
            zoneId,
          })
        }
      })
    })
    
    return conflicts
  }

  private checkNoFlyZoneConflict(
    track: DroneTrack,
    zone: NoFlyZone
  ): Omit<ConflictInfo, 'primaryDrone' | 'zoneId'> | null {
    const pos = GeometryUtils.latLngToVector3D(track.snapshot.position, this.referencePoint)
    const zoneCoords = zone.geometry.coordinates.map(c => 
      GeometryUtils.latLngToVector3D(c, this.referencePoint)
    )
    
    const insideZone = this.isPointInZone(pos, zone.geometry.type, zoneCoords)
    const inAltitudeRange = 
      pos.y >= zone.altitudeConstraints.min && 
      pos.y <= zone.altitudeConstraints.max
    
    if (insideZone && inAltitudeRange) {
      return {
        id: uuidv4(),
        type: ConflictType.DRONE_NO_FLY_ZONE,
        severity: convertRestrictionSeverity(zone.severity),
        status: ConflictStatus.DETECTED,
        estimatedTimeToConflict: 0,
        distanceAtClosestPoint: 0,
        closestPointPosition: track.snapshot.position,
        primaryVelocity: track.snapshot.velocity,
        detectedAt: Date.now(),
      }
    }
    
    if (track.predictedPath) {
      const predictedConflict = this.checkPredictedNoFlyZoneConflict(track, zone, zoneCoords)
      if (predictedConflict) {
        return predictedConflict
      }
    }
    
    return null
  }

  private checkPredictedNoFlyZoneConflict(
    track: DroneTrack,
    zone: NoFlyZone,
    zoneCoords: Vector3D[]
  ): Omit<ConflictInfo, 'primaryDrone' | 'zoneId'> | null {
    if (!track.predictedPath) return null
    
    let earliestConflict: { time: number; position: PredictedPosition } | null = null
    
    for (const predictedPos of track.predictedPath.predictedPositions) {
      const pos = GeometryUtils.latLngToVector3D(predictedPos.position, this.referencePoint)
      const inZone = this.isPointInZone(pos, zone.geometry.type, zoneCoords)
      const inAltitude = 
        pos.y >= zone.altitudeConstraints.min && 
        pos.y <= zone.altitudeConstraints.max
      
      if (inZone && inAltitude) {
        if (!earliestConflict || predictedPos.timeOffset < earliestConflict.time) {
          earliestConflict = { time: predictedPos.timeOffset, position: predictedPos }
        }
      }
    }
    
    if (earliestConflict) {
      const severity = this.calculateSeverity(earliestConflict.time)
      
      return {
        id: uuidv4(),
        type: ConflictType.DRONE_NO_FLY_ZONE,
        severity,
        status: ConflictStatus.DETECTED,
        estimatedTimeToConflict: earliestConflict.time,
        distanceAtClosestPoint: 0,
        closestPointPosition: earliestConflict.position.position,
        primaryVelocity: track.snapshot.velocity,
        detectedAt: Date.now(),
      }
    }
    
    return null
  }

  private detectAirspaceZoneConflicts(): ConflictInfo[] {
    const conflicts: ConflictInfo[] = []
    
    this.droneTracks.forEach((track, droneId) => {
      this.airspaceZones.forEach((zone, zoneId) => {
        const conflict = this.checkAirspaceZoneConflict(track, zone)
        if (conflict) {
          conflicts.push({
            ...conflict,
            primaryDrone: droneId,
            zoneId,
          })
        }
      })
    })
    
    return conflicts
  }

  private checkAirspaceZoneConflict(
    track: DroneTrack,
    zone: AirspaceZone
  ): Omit<ConflictInfo, 'primaryDrone' | 'zoneId'> | null {
    if (!zone.isActive) return null
    
    const pos = GeometryUtils.latLngToVector3D(track.snapshot.position, this.referencePoint)
    const zoneCoords = zone.geometry.coordinates.map(c => 
      GeometryUtils.latLngToVector3D(c, this.referencePoint)
    )
    
    const insideZone = this.isPointInZone(pos, zone.geometry.type, zoneCoords)
    const inAltitudeRange = 
      pos.y >= zone.altitudeFloor && 
      pos.y <= zone.altitudeCeiling
    
    if (insideZone && inAltitudeRange) {
      const hasRestriction = zone.restrictions.some(r => 
        r === 'no_entry' || r === 'restricted_entry'
      )
      
      if (hasRestriction) {
        return {
          id: uuidv4(),
          type: ConflictType.DRONE_AIRSPACE,
          severity: ConflictSeverity.MEDIUM,
          status: ConflictStatus.DETECTED,
          estimatedTimeToConflict: 0,
          distanceAtClosestPoint: 0,
          closestPointPosition: track.snapshot.position,
          primaryVelocity: track.snapshot.velocity,
          detectedAt: Date.now(),
        }
      }
    }
    
    return null
  }

  private isPointInZone(
    point: Vector3D,
    geometryType: GeometryType,
    coords: Vector3D[]
  ): boolean {
    switch (geometryType) {
      case GeometryType.POLYGON:
      case GeometryType.CORRIDOR:
        return GeometryUtils.pointInPolygon(point, coords)
      
      case GeometryType.CIRCLE:
        if (coords.length < 2) return false
        const radius = GeometryUtils.distance2D(coords[0], coords[1])
        return GeometryUtils.pointInCircle(point, coords[0], radius)
      
      case GeometryType.RECTANGLE:
        if (coords.length < 2) return false
        const minX = Math.min(coords[0].x, coords[1].x)
        const maxX = Math.max(coords[0].x, coords[1].x)
        const minZ = Math.min(coords[0].z, coords[1].z)
        const maxZ = Math.max(coords[0].z, coords[1].z)
        return (
          point.x >= minX && point.x <= maxX &&
          point.z >= minZ && point.z <= maxZ
        )
      
      default:
        return false
    }
  }

  private predictPath(snapshot: DroneStateSnapshot): PredictedPath {
    const positions: PredictedPosition[] = []
    const velocity = GeometryUtils.magnitude(snapshot.velocity)
    
    for (let t = 0; t <= this.config.lookaheadTime; t += 1) {
      const pos = this.predictPosition(snapshot, t)
      const confidence = Math.max(0, 1 - (t / this.config.maxPredictionTime))
      
      positions.push({
        position: pos,
        velocity: snapshot.velocity,
        timeOffset: t,
        confidence,
      })
    }
    
    return {
      droneId: snapshot.droneId,
      predictedPositions: positions,
      predictionTime: Date.now(),
      lookaheadTime: this.config.lookaheadTime,
    }
  }

  private predictPosition(snapshot: DroneStateSnapshot, timeDelta: number): LatLngAlt {
    const velocity = GeometryUtils.magnitude(snapshot.velocity)
    const distance = velocity * timeDelta
    
    const headingRad = snapshot.heading * (Math.PI / 180)
    const latDelta = (distance * Math.cos(headingRad)) / 111000
    const lngDelta = (distance * Math.sin(headingRad)) / (111000 * Math.cos(snapshot.position.lat * (Math.PI / 180)))
    
    return {
      lat: snapshot.position.lat + latDelta,
      lng: snapshot.position.lng + lngDelta,
      alt: snapshot.position.alt + snapshot.velocity.y * timeDelta,
    }
  }

  private calculateSeverity(timeToConflict: number): ConflictSeverity {
    if (timeToConflict <= 0) {
      return ConflictSeverity.IMMEDIATE
    } else if (timeToConflict <= 5) {
      return ConflictSeverity.HIGH
    } else if (timeToConflict <= 15) {
      return ConflictSeverity.MEDIUM
    } else {
      return ConflictSeverity.LOW
    }
  }

  private generateResolutionAction(
    primary: DroneTrack,
    secondary: DroneTrack,
    severity: ConflictSeverity
  ): ResolutionActionInfo {
    const isEmergency = severity === ConflictSeverity.IMMEDIATE
    
    switch (this.config.defaultResolutionType) {
      case ResolutionType.ALTITUDE_CHANGE:
        const targetAlt = this.findSafeAltitude(primary)
        return {
          type: ResolutionType.ALTITUDE_CHANGE,
          targetAltitude: targetAlt,
          isEmergency,
          executionTime: Date.now(),
        }
      
      case ResolutionType.HEADING_CHANGE:
        return {
          type: ResolutionType.HEADING_CHANGE,
          targetHeading: this.findSafeHeading(primary, secondary),
          isEmergency,
          executionTime: Date.now(),
        }
      
      case ResolutionType.HOVER:
        return {
          type: ResolutionType.HOVER,
          isEmergency,
          executionTime: Date.now(),
        }
      
      case ResolutionType.RETURN_TO_BASE:
        return {
          type: ResolutionType.RETURN_TO_BASE,
          isEmergency,
          executionTime: Date.now(),
        }
      
      case ResolutionType.EMERGENCY_LAND:
        return {
          type: ResolutionType.EMERGENCY_LAND,
          targetAltitude: this.config.emergencyLandingAltitude,
          isEmergency: true,
          executionTime: Date.now(),
        }
      
      default:
        return {
          type: ResolutionType.ALTITUDE_CHANGE,
          targetAltitude: this.findSafeAltitude(primary),
          isEmergency,
          executionTime: Date.now(),
        }
    }
  }

  private findSafeAltitude(track: DroneTrack): number {
    const currentAlt = track.snapshot.position.alt
    const step = this.config.verticalSeparation * 2
    
    let altUp = currentAlt + step
    let altDown = Math.max(0, currentAlt - step)
    
    while (altUp < 5000) {
      if (this.isAltitudeSafe(altUp, track.snapshot.droneId)) {
        return altUp
      }
      altUp += step
    }
    
    while (altDown > 0) {
      if (this.isAltitudeSafe(altDown, track.snapshot.droneId)) {
        return altDown
      }
      altDown -= step
    }
    
    return currentAlt + step
  }

  private isAltitudeSafe(altitude: number, excludeDroneId: string): boolean {
    for (const [droneId, track] of this.droneTracks) {
      if (droneId === excludeDroneId) continue
      
      const droneAlt = track.snapshot.position.alt
      if (Math.abs(droneAlt - altitude) < this.config.verticalSeparation) {
        return false
      }
    }
    return true
  }

  private findSafeHeading(primary: DroneTrack, secondary: DroneTrack): number {
    const primaryPos = GeometryUtils.latLngToVector3D(primary.snapshot.position, this.referencePoint)
    const secondaryPos = GeometryUtils.latLngToVector3D(secondary.snapshot.position, this.referencePoint)
    
    const direction = GeometryUtils.subtract(secondaryPos, primaryPos)
    const awayDirection = {
      x: -direction.x,
      y: direction.y,
      z: -direction.z,
    }
    
    return GeometryUtils.directionVectorToHeading(awayDirection)
  }

  private deduplicateConflicts(conflicts: ConflictInfo[]): ConflictInfo[] {
    const seen = new Set<string>()
    const result: ConflictInfo[] = []
    
    for (const conflict of conflicts) {
      let key: string
      
      if (conflict.type === ConflictType.DRONE_DRONE && conflict.secondaryDrone) {
        const drones = [conflict.primaryDrone, conflict.secondaryDrone].sort()
        key = `${conflict.type}:${drones[0]}:${drones[1]}`
      } else {
        key = `${conflict.type}:${conflict.primaryDrone}:${conflict.zoneId || 'unknown'}`
      }
      
      if (!seen.has(key)) {
        seen.add(key)
        result.push(conflict)
      }
    }
    
    return result
  }

  public clearAll(): void {
    this.droneTracks.clear()
    this.airspaceZones.clear()
    this.noFlyZones.clear()
  }
}
