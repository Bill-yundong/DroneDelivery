export interface Vector3D {
  x: number
  y: number
  z: number
}

export interface LatLng {
  lat: number
  lng: number
}

export interface LatLngAlt extends LatLng {
  alt: number
}

export interface BoundingBox {
  min: Vector3D
  max: Vector3D
}

export interface BoundingSphere {
  center: Vector3D
  radius: number
}

export interface Quaternion {
  x: number
  y: number
  z: number
  w: number
}

export interface EulerAngles {
  roll: number
  pitch: number
  yaw: number
}
