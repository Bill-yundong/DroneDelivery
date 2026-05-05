import { LatLngAlt, Vector3D, BoundingSphere, BoundingBox } from '@/types'

const EARTH_RADIUS = 6371000
const DEG_TO_RAD = Math.PI / 180

export class GeometryUtils {
  
  static distance3D(a: Vector3D, b: Vector3D): number {
    const dx = b.x - a.x
    const dy = b.y - a.y
    const dz = b.z - a.z
    return Math.sqrt(dx * dx + dy * dy + dz * dz)
  }

  static distance2D(a: Vector3D, b: Vector3D): number {
    const dx = b.x - a.x
    const dz = b.z - a.z
    return Math.sqrt(dx * dx + dz * dz)
  }

  static verticalDistance(a: Vector3D, b: Vector3D): number {
    return Math.abs(b.y - a.y)
  }

  static latLngToVector3D(point: LatLngAlt, reference?: LatLngAlt): Vector3D {
    const ref = reference || { lat: 0, lng: 0, alt: 0 }
    
    const dLat = (point.lat - ref.lat) * DEG_TO_RAD
    const dLng = (point.lng - ref.lng) * DEG_TO_RAD
    
    const latMid = (point.lat + ref.lat) * DEG_TO_RAD / 2
    const cosLat = Math.cos(latMid)
    
    const x = dLng * EARTH_RADIUS * cosLat
    const z = dLat * EARTH_RADIUS
    const y = point.alt - ref.alt
    
    return { x, y, z }
  }

  static vector3DToLatLngAlt(vector: Vector3D, reference?: LatLngAlt): LatLngAlt {
    const ref = reference || { lat: 0, lng: 0, alt: 0 }
    
    const latMid = ref.lat * DEG_TO_RAD
    const cosLat = Math.cos(latMid)
    
    const dLat = vector.z / EARTH_RADIUS
    const dLng = vector.x / (EARTH_RADIUS * cosLat)
    
    const RAD_TO_DEG = 180 / Math.PI
    
    return {
      lat: ref.lat + dLat * RAD_TO_DEG,
      lng: ref.lng + dLng * RAD_TO_DEG,
      alt: ref.alt + vector.y,
    }
  }

  static normalize(v: Vector3D): Vector3D {
    const len = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z)
    if (len === 0) return { x: 0, y: 0, z: 0 }
    return {
      x: v.x / len,
      y: v.y / len,
      z: v.z / len,
    }
  }

  static dot(a: Vector3D, b: Vector3D): number {
    return a.x * b.x + a.y * b.y + a.z * b.z
  }

  static cross(a: Vector3D, b: Vector3D): Vector3D {
    return {
      x: a.y * b.z - a.z * b.y,
      y: a.z * b.x - a.x * b.z,
      z: a.x * b.y - a.y * b.x,
    }
  }

  static add(a: Vector3D, b: Vector3D): Vector3D {
    return {
      x: a.x + b.x,
      y: a.y + b.y,
      z: a.z + b.z,
    }
  }

  static subtract(a: Vector3D, b: Vector3D): Vector3D {
    return {
      x: a.x - b.x,
      y: a.y - b.y,
      z: a.z - b.z,
    }
  }

  static scale(v: Vector3D, scalar: number): Vector3D {
    return {
      x: v.x * scalar,
      y: v.y * scalar,
      z: v.z * scalar,
    }
  }

  static magnitude(v: Vector3D): number {
    return Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z)
  }

  static velocityToVector3D(velocity: Vector3D, heading: number): Vector3D {
    const headingRad = heading * DEG_TO_RAD
    const speed = this.magnitude(velocity)
    
    return {
      x: speed * Math.sin(headingRad),
      y: velocity.y,
      z: speed * Math.cos(headingRad),
    }
  }

  static predictPosition(
    position: Vector3D,
    velocity: Vector3D,
    timeDelta: number
  ): Vector3D {
    return {
      x: position.x + velocity.x * timeDelta,
      y: position.y + velocity.y * timeDelta,
      z: position.z + velocity.z * timeDelta,
    }
  }

  static closestPointOnLine(
    point: Vector3D,
    lineStart: Vector3D,
    lineEnd: Vector3D
  ): { position: Vector3D; t: number } {
    const line = this.subtract(lineEnd, lineStart)
    const lineLenSq = this.dot(line, line)
    
    if (lineLenSq === 0) {
      return { position: lineStart, t: 0 }
    }
    
    const t = Math.max(0, Math.min(1, 
      this.dot(this.subtract(point, lineStart), line) / lineLenSq
    ))
    
    return {
      position: this.add(lineStart, this.scale(line, t)),
      t,
    }
  }

  static distanceToLineSegment(
    point: Vector3D,
    lineStart: Vector3D,
    lineEnd: Vector3D
  ): { distance: number; closestPoint: Vector3D } {
    const { position } = this.closestPointOnLine(point, lineStart, lineEnd)
    return {
      distance: this.distance3D(point, position),
      closestPoint: position,
    }
  }

  static sphereIntersectsSphere(
    a: BoundingSphere,
    b: BoundingSphere
  ): boolean {
    const distance = this.distance3D(a.center, b.center)
    return distance <= a.radius + b.radius
  }

  static sphereWillIntersectSphere(
    posA: Vector3D,
    velA: Vector3D,
    radiusA: number,
    posB: Vector3D,
    velB: Vector3D,
    radiusB: number,
    lookaheadTime: number
  ): { willIntersect: boolean; timeToCollision: number; distanceAtClosest: number; closestPoint: Vector3D } {
    const relativeVel = this.subtract(velB, velA)
    const relativePos = this.subtract(posB, posA)
    
    const totalRadius = radiusA + radiusB
    const radiusSq = totalRadius * totalRadius
    
    const a = this.dot(relativeVel, relativeVel)
    const b = 2 * this.dot(relativePos, relativeVel)
    const c = this.dot(relativePos, relativePos) - radiusSq
    
    if (a === 0) {
      const distance = Math.sqrt(this.dot(relativePos, relativePos))
      return {
        willIntersect: distance <= totalRadius,
        timeToCollision: distance <= totalRadius ? 0 : Infinity,
        distanceAtClosest: distance,
        closestPoint: posA,
      }
    }
    
    const discriminant = b * b - 4 * a * c
    
    if (discriminant < 0) {
      const t = -b / (2 * a)
      const clampedT = Math.max(0, Math.min(lookaheadTime, t))
      const closestPos = this.predictPosition(posA, velA, clampedT)
      const closestPosB = this.predictPosition(posB, velB, clampedT)
      const distance = this.distance3D(closestPos, closestPosB)
      
      return {
        willIntersect: false,
        timeToCollision: Infinity,
        distanceAtClosest: distance,
        closestPoint: this.add(closestPos, this.scale(this.subtract(closestPosB, closestPos), 0.5)),
      }
    }
    
    const sqrtDisc = Math.sqrt(discriminant)
    const t1 = (-b - sqrtDisc) / (2 * a)
    const t2 = (-b + sqrtDisc) / (2 * a)
    
    let collisionTime = Infinity
    
    if (t1 >= 0 && t1 <= lookaheadTime) {
      collisionTime = t1
    } else if (t2 >= 0 && t2 <= lookaheadTime) {
      collisionTime = t2
    }
    
    const closestTime = collisionTime < Infinity ? collisionTime : Math.max(0, Math.min(lookaheadTime, -b / (2 * a)))
    const closestPosA = this.predictPosition(posA, velA, closestTime)
    const closestPosB = this.predictPosition(posB, velB, closestTime)
    const distanceAtClosest = this.distance3D(closestPosA, closestPosB)
    
    return {
      willIntersect: collisionTime < Infinity,
      timeToCollision: collisionTime,
      distanceAtClosest,
      closestPoint: this.add(closestPosA, this.scale(this.subtract(closestPosB, closestPosA), 0.5)),
    }
  }

  static pointInPolygon(point: Vector3D, polygon: Vector3D[]): boolean {
    if (polygon.length < 3) return false
    
    let inside = false
    const len = polygon.length
    
    for (let i = 0, j = len - 1; i < len; j = i++) {
      const xi = polygon[i].x
      const zi = polygon[i].z
      const xj = polygon[j].x
      const zj = polygon[j].z
      
      if (((zi > point.z) !== (zj > point.z)) &&
          (point.x < (xj - xi) * (point.z - zi) / (zj - zi) + xi)) {
        inside = !inside
      }
    }
    
    return inside
  }

  static distanceToPolygon(point: Vector3D, polygon: Vector3D[]): number {
    if (polygon.length < 3) return Infinity
    
    if (this.pointInPolygon(point, polygon)) {
      return 0
    }
    
    let minDistance = Infinity
    
    for (let i = 0; i < polygon.length; i++) {
      const j = (i + 1) % polygon.length
      const { distance } = this.distanceToLineSegment(
        point,
        polygon[i],
        polygon[j]
      )
      minDistance = Math.min(minDistance, distance)
    }
    
    return minDistance
  }

  static pointInBoundingBox(point: Vector3D, box: BoundingBox): boolean {
    return (
      point.x >= box.min.x && point.x <= box.max.x &&
      point.y >= box.min.y && point.y <= box.max.y &&
      point.z >= box.min.z && point.z <= box.max.z
    )
  }

  static pointInCircle(point: Vector3D, center: Vector3D, radius: number): boolean {
    const distance = this.distance2D(point, center)
    return distance <= radius
  }

  static calculateRelativeVelocity(
    velA: Vector3D,
    velB: Vector3D
  ): Vector3D {
    return this.subtract(velB, velA)
  }

  static calculateClosestApproachTime(
    posA: Vector3D,
    velA: Vector3D,
    posB: Vector3D,
    velB: Vector3D
  ): number {
    const relativeVel = this.subtract(velB, velA)
    const relativePos = this.subtract(posB, posA)
    
    const a = this.dot(relativeVel, relativeVel)
    if (a === 0) return 0
    
    return -this.dot(relativePos, relativeVel) / a
  }

  static linearInterpolate(
    start: Vector3D,
    end: Vector3D,
    t: number
  ): Vector3D {
    return {
      x: start.x + (end.x - start.x) * t,
      y: start.y + (end.y - start.y) * t,
      z: start.z + (end.z - start.z) * t,
    }
  }

  static calculateMidpoint(a: Vector3D, b: Vector3D): Vector3D {
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      z: (a.z + b.z) / 2,
    }
  }

  static headingToDirectionVector(heading: number): Vector3D {
    const headingRad = heading * DEG_TO_RAD
    return {
      x: Math.sin(headingRad),
      y: 0,
      z: Math.cos(headingRad),
    }
  }

  static directionVectorToHeading(direction: Vector3D): number {
    const normalized = this.normalize(direction)
    let heading = Math.atan2(normalized.x, normalized.z) * (180 / Math.PI)
    if (heading < 0) heading += 360
    return heading
  }
}
