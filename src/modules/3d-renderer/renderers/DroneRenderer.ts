import * as THREE from 'three'
import { CoordinateConverter } from '../utils/coordinateConverter'
import { Drone, DroneState, DroneStatus, Vector3D, EulerAngles, Quaternion, LatLngAlt } from '@/types'

export interface DroneRenderConfig {
  showTrail?: boolean
  trailLength?: number
  showBoundingSphere?: boolean
  showLabel?: boolean
  labelOffset?: number
  scale?: number
}

const DEFAULT_CONFIG: Required<DroneRenderConfig> = {
  showTrail: true,
  trailLength: 50,
  showBoundingSphere: false,
  showLabel: true,
  labelOffset: 5,
  scale: 1,
}

export class DroneRenderer {
  private drone: Drone
  private config: Required<DroneRenderConfig>
  private coordinateConverter: CoordinateConverter
  
  public droneGroup: THREE.Group
  private droneBody: THREE.Mesh
  private droneArms: THREE.Mesh[]
  private propellers: THREE.Mesh[]
  private trailPoints: THREE.Vector3[] = []
  private trailLine?: THREE.Line
  private boundingSphereMesh?: THREE.Mesh
  private labelCanvas?: HTMLCanvasElement
  private labelSprite?: THREE.Sprite
  private statusIndicator?: THREE.Mesh
  
  private currentStatus: DroneStatus = DroneStatus.IDLE
  private animationTime: number = 0

  constructor(drone: Drone, coordinateConverter: CoordinateConverter, config?: DroneRenderConfig) {
    this.drone = drone
    this.config = { ...DEFAULT_CONFIG, ...config }
    this.coordinateConverter = coordinateConverter
    
    this.droneGroup = new THREE.Group()
    this.droneGroup.name = `drone_${drone.id}`
    
    this.droneBody = this.createDroneBody()
    this.droneArms = this.createDroneArms()
    this.propellers = this.createPropellers()
    
    this.droneGroup.add(this.droneBody)
    this.droneArms.forEach(arm => this.droneGroup.add(arm))
    this.propellers.forEach(prop => this.droneGroup.add(prop))
    
    if (this.config.showTrail) {
      this.createTrail()
    }
    
    if (this.config.showBoundingSphere) {
      this.createBoundingSphere()
    }
    
    if (this.config.showLabel) {
      this.createLabel()
    }
    
    this.createStatusIndicator()
    if (drone.currentState) {
      this.updatePosition(drone.currentState)
    }
  }

  private createDroneBody(): THREE.Mesh {
    const geometry = new THREE.CapsuleGeometry(0.8, 1.5, 4, 8)
    const material = new THREE.MeshPhongMaterial({
      color: 0x3498db,
      shininess: 100,
      specular: 0x222222,
    })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.castShadow = true
    mesh.receiveShadow = true
    return mesh
  }

  private createDroneArms(): THREE.Mesh[] {
    const arms: THREE.Mesh[] = []
    const armGeometry = new THREE.CylinderGeometry(0.1, 0.1, 2, 8)
    const armMaterial = new THREE.MeshPhongMaterial({
      color: 0x2c3e50,
      shininess: 50,
    })
    
    const armPositions = [
      { x: 1.5, z: 1.5, rotation: Math.PI / 4 },
      { x: -1.5, z: 1.5, rotation: -Math.PI / 4 },
      { x: 1.5, z: -1.5, rotation: Math.PI * 3 / 4 },
      { x: -1.5, z: -1.5, rotation: -Math.PI * 3 / 4 },
    ]
    
    armPositions.forEach(pos => {
      const arm = new THREE.Mesh(armGeometry, armMaterial)
      arm.position.set(pos.x, 0, pos.z)
      arm.rotation.z = pos.rotation
      arm.rotation.x = Math.PI / 2
      arm.castShadow = true
      arms.push(arm)
    })
    
    return arms
  }

  private createPropellers(): THREE.Mesh[] {
    const propellers: THREE.Mesh[] = []
    const propellerGeometry = new THREE.BoxGeometry(1.2, 0.05, 0.3)
    const propellerMaterial = new THREE.MeshPhongMaterial({
      color: 0x7f8c8d,
      transparent: true,
      opacity: 0.8,
    })
    
    const propellerPositions = [
      { x: 1.5, z: 1.5 },
      { x: -1.5, z: 1.5 },
      { x: 1.5, z: -1.5 },
      { x: -1.5, z: -1.5 },
    ]
    
    propellerPositions.forEach((pos, index) => {
      const propeller = new THREE.Mesh(propellerGeometry, propellerMaterial)
      propeller.position.set(pos.x, 0.5, pos.z)
      propeller.name = `propeller_${index}`
      propellers.push(propeller)
    })
    
    return propellers
  }

  private createTrail(): void {
    this.trailPoints = []
    const trailGeometry = new THREE.BufferGeometry()
    const trailMaterial = new THREE.LineBasicMaterial({
      color: 0x3498db,
      transparent: true,
      opacity: 0.6,
      linewidth: 2,
    })
    this.trailLine = new THREE.Line(trailGeometry, trailMaterial)
    this.droneGroup.add(this.trailLine)
  }

  private createBoundingSphere(): void {
    const defaultRadius = 50
    const radius = (this.drone.capability?.obstacleAvoidanceRadius || defaultRadius) * this.coordinateConverter.getScale()
    const geometry = new THREE.SphereGeometry(radius, 16, 16)
    const material = new THREE.MeshBasicMaterial({
      color: 0x27ae60,
      transparent: true,
      opacity: 0.2,
      wireframe: true,
    })
    this.boundingSphereMesh = new THREE.Mesh(geometry, material)
    this.droneGroup.add(this.boundingSphereMesh)
  }

  private createLabel(): void {
    this.labelCanvas = document.createElement('canvas')
    this.labelCanvas.width = 256
    this.labelCanvas.height = 64
    
    const context = this.labelCanvas.getContext('2d')
    if (context) {
      context.font = 'bold 24px Arial'
      context.textAlign = 'center'
      context.fillStyle = 'white'
      context.fillText(this.drone.name, 128, 30)
      context.font = '18px Arial'
      context.fillStyle = '#aaa'
      context.fillText(`ID: ${this.drone.id.slice(0, 8)}`, 128, 55)
    }
    
    const texture = new THREE.CanvasTexture(this.labelCanvas)
    const material = new THREE.SpriteMaterial({ map: texture })
    this.labelSprite = new THREE.Sprite(material)
    this.labelSprite.scale.set(15, 4, 1)
    this.labelSprite.position.y = this.config.labelOffset
    this.droneGroup.add(this.labelSprite)
  }

  private createStatusIndicator(): void {
    const geometry = new THREE.SphereGeometry(0.3, 16, 16)
    const material = new THREE.MeshBasicMaterial({
      color: this.getStatusColor(DroneStatus.IDLE),
    })
    this.statusIndicator = new THREE.Mesh(geometry, material)
    this.statusIndicator.position.y = 2
    this.droneGroup.add(this.statusIndicator)
  }

  private getStatusColor(status: DroneStatus): number {
    const colors: Record<DroneStatus, number> = {
      [DroneStatus.IDLE]: 0x95a5a6,
      [DroneStatus.TAKEOFF]: 0xf39c12,
      [DroneStatus.CRUISING]: 0x27ae60,
      [DroneStatus.LANDING]: 0xe67e22,
      [DroneStatus.HOVERING]: 0x3498db,
      [DroneStatus.EMERGENCY]: 0xe74c3c,
      [DroneStatus.OFFLINE]: 0x7f8c8d,
    }
    return colors[status]
  }

  public updatePosition(state: DroneState): void {
    const worldPos = this.coordinateConverter.latLngAltToWorld(state.position)
    
    this.droneGroup.position.set(
      worldPos.x * this.config.scale,
      worldPos.y * this.config.scale,
      worldPos.z * this.config.scale
    )
    
    this.droneGroup.rotation.z = -state.heading * (Math.PI / 180)
    if (state.orientation) {
      this.droneGroup.rotation.x = (state.orientation.pitch || 0) * (Math.PI / 180)
      this.droneGroup.rotation.y = (state.orientation.roll || 0) * (Math.PI / 180)
    }
    
    if (this.config.showTrail && this.trailLine) {
      const trailPos = new THREE.Vector3(
        worldPos.x * this.config.scale,
        worldPos.y * this.config.scale,
        worldPos.z * this.config.scale
      )
      this.trailPoints.push(trailPos)
      
      if (this.trailPoints.length > this.config.trailLength) {
        this.trailPoints.shift()
      }
      
      const positions = new Float32Array(this.trailPoints.length * 3)
      this.trailPoints.forEach((p, i) => {
        positions[i * 3] = p.x
        positions[i * 3 + 1] = p.y
        positions[i * 3 + 2] = p.z
      })
      this.trailLine.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
      this.trailLine.geometry.computeBoundingSphere()
    }
    
    if (state.status !== this.currentStatus) {
      this.updateStatus(state.status)
    }
    
    if (this.statusIndicator) {
      const material = this.statusIndicator.material as THREE.MeshBasicMaterial
      material.color.setHex(this.getStatusColor(state.status))
    }
  }

  private updateStatus(status: DroneStatus): void {
    this.currentStatus = status
    
    if (this.labelCanvas) {
      const context = this.labelCanvas.getContext('2d')
      if (context) {
        context.clearRect(0, 0, 256, 64)
        context.font = 'bold 24px Arial'
        context.textAlign = 'center'
        context.fillStyle = 'white'
        context.fillText(this.drone.name, 128, 30)
        context.font = '18px Arial'
        context.fillStyle = this.getStatusColorHex(status)
        context.fillText(status.toUpperCase(), 128, 55)
      }
      
      if (this.labelSprite) {
        const material = this.labelSprite.material as THREE.SpriteMaterial
        material.map?.needsUpdate && (material.map.needsUpdate = true)
      }
    }
  }

  private getStatusColorHex(status: DroneStatus): string {
    const colors: Record<DroneStatus, string> = {
      [DroneStatus.IDLE]: '#95a5a6',
      [DroneStatus.TAKEOFF]: '#f39c12',
      [DroneStatus.CRUISING]: '#27ae60',
      [DroneStatus.LANDING]: '#e67e22',
      [DroneStatus.HOVERING]: '#3498db',
      [DroneStatus.EMERGENCY]: '#e74c3c',
      [DroneStatus.OFFLINE]: '#7f8c8d',
    }
    return colors[status]
  }

  public animate(deltaTime: number): void {
    this.animationTime += deltaTime
    
    const propellerSpeed = this.currentStatus === DroneStatus.IDLE ? 0 : 
                           this.currentStatus === DroneStatus.HOVERING ? 5 : 10
    
    this.propellers.forEach((prop, index) => {
      const direction = index % 2 === 0 ? 1 : -1
      prop.rotation.y += propellerSpeed * deltaTime * direction
    })
    
    if (this.statusIndicator) {
      const pulse = Math.sin(this.animationTime * 3) * 0.2 + 0.8
      const material = this.statusIndicator.material as THREE.MeshBasicMaterial
      material.opacity = pulse
      material.transparent = true
    }
  }

  public setConfig(config: Partial<DroneRenderConfig>): void {
    this.config = { ...this.config, ...config }
    
    if (config.showTrail !== undefined && config.showTrail) {
      if (!this.trailLine) {
        this.createTrail()
      }
    }
    
    if (config.showBoundingSphere !== undefined) {
      if (config.showBoundingSphere && !this.boundingSphereMesh) {
        this.createBoundingSphere()
      } else if (!config.showBoundingSphere && this.boundingSphereMesh) {
        this.droneGroup.remove(this.boundingSphereMesh)
        this.boundingSphereMesh = undefined
      }
    }
    
    if (config.showLabel !== undefined) {
      if (config.showLabel && !this.labelSprite) {
        this.createLabel()
      } else if (!config.showLabel && this.labelSprite) {
        this.droneGroup.remove(this.labelSprite)
        this.labelSprite = undefined
        this.labelCanvas = undefined
      }
    }
  }

  public getDroneGroup(): THREE.Group {
    return this.droneGroup
  }

  public getDroneId(): string {
    return this.drone.id
  }

  public getCurrentStatus(): DroneStatus {
    return this.currentStatus
  }

  public dispose(): void {
    this.droneArms.forEach(arm => {
      arm.geometry.dispose()
      ;(arm.material as THREE.Material).dispose()
    })
    
    this.propellers.forEach(prop => {
      prop.geometry.dispose()
      ;(prop.material as THREE.Material).dispose()
    })
    
    this.droneBody.geometry.dispose()
    ;(this.droneBody.material as THREE.Material).dispose()
    
    if (this.trailLine) {
      this.trailLine.geometry.dispose()
      ;(this.trailLine.material as THREE.Material).dispose()
    }
    
    if (this.boundingSphereMesh) {
      this.boundingSphereMesh.geometry.dispose()
      ;(this.boundingSphereMesh.material as THREE.Material).dispose()
    }
    
    if (this.labelSprite) {
      const material = this.labelSprite.material as THREE.SpriteMaterial
      material.map?.dispose()
      material.dispose()
    }
    
    if (this.statusIndicator) {
      this.statusIndicator.geometry.dispose()
      ;(this.statusIndicator.material as THREE.Material).dispose()
    }
  }
}
