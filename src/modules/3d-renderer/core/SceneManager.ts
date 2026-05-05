import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CoordinateConverter } from '../utils/coordinateConverter'
import { LatLngAlt } from '@/types'

export interface SceneManagerConfig {
  container: HTMLElement
  referencePoint?: LatLngAlt
  scale?: number
  backgroundColor?: number
  showGrid?: boolean
  showAxes?: boolean
  antialias?: boolean
}

export class SceneManager {
  private container: HTMLElement
  private coordinateConverter: CoordinateConverter
  private config: SceneManagerConfig
  
  public scene: THREE.Scene
  public camera: THREE.PerspectiveCamera
  public renderer: THREE.WebGLRenderer
  public controls: OrbitControls
  public clock: THREE.Clock
  
  private gridHelper?: THREE.GridHelper
  private axesHelper?: THREE.AxesHelper
  private animationFrameId: number | null = null
  private onUpdateCallbacks: Array<(deltaTime: number) => void> = []

  constructor(config: SceneManagerConfig) {
    this.container = config.container
    this.config = config
    this.coordinateConverter = new CoordinateConverter(
      config.referencePoint || { lat: 39.9042, lng: 116.4074, alt: 0 },
      config.scale || 0.01
    )
    this.clock = new THREE.Clock()
    
    this.scene = this.createScene()
    this.camera = this.createCamera()
    this.renderer = this.createRenderer()
    this.controls = this.createControls()
    
    this.setupLighting()
    this.setupHelpers()
    this.setupEventListeners()
    this.animate()
  }

  private createScene(): THREE.Scene {
    const scene = new THREE.Scene()
    scene.background = new THREE.Color(this.config.backgroundColor || 0x0a0a1a)
    return scene
  }

  private createCamera(): THREE.PerspectiveCamera {
    const aspect = this.container.clientWidth / this.container.clientHeight
    const camera = new THREE.PerspectiveCamera(60, aspect, 0.1, 1000000)
    camera.position.set(500, 500, 500)
    return camera
  }

  private createRenderer(): THREE.WebGLRenderer {
    const renderer = new THREE.WebGLRenderer({
      antialias: this.config.antialias ?? true,
      alpha: true,
    })
    renderer.setSize(this.container.clientWidth, this.container.clientHeight)
    renderer.setPixelRatio(window.devicePixelRatio)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.container.appendChild(renderer.domElement)
    return renderer
  }

  private createControls(): OrbitControls {
    const controls = new OrbitControls(this.camera, this.renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.05
    controls.screenSpacePanning = true
    controls.minDistance = 10
    controls.maxDistance = 5000
    controls.maxPolarAngle = Math.PI / 2.1
    return controls
  }

  private setupLighting(): void {
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4)
    this.scene.add(ambientLight)

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8)
    directionalLight.position.set(100, 200, 100)
    directionalLight.castShadow = true
    directionalLight.shadow.mapSize.width = 2048
    directionalLight.shadow.mapSize.height = 2048
    directionalLight.shadow.camera.near = 0.5
    directionalLight.shadow.camera.far = 1000
    directionalLight.shadow.camera.left = -500
    directionalLight.shadow.camera.right = 500
    directionalLight.shadow.camera.top = 500
    directionalLight.shadow.camera.bottom = -500
    this.scene.add(directionalLight)

    const hemisphereLight = new THREE.HemisphereLight(0x87ceeb, 0x333333, 0.3)
    this.scene.add(hemisphereLight)
  }

  private setupHelpers(): void {
    if (this.config.showGrid !== false) {
      this.gridHelper = new THREE.GridHelper(1000, 100, 0x444444, 0x222222)
      this.scene.add(this.gridHelper)
    }

    if (this.config.showAxes) {
      this.axesHelper = new THREE.AxesHelper(100)
      this.scene.add(this.axesHelper)
    }
  }

  private setupEventListeners(): void {
    const handleResize = () => {
      const width = this.container.clientWidth
      const height = this.container.clientHeight
      
      this.camera.aspect = width / height
      this.camera.updateProjectionMatrix()
      this.renderer.setSize(width, height)
    }

    window.addEventListener('resize', handleResize)
  }

  private animate(): void {
    this.animationFrameId = requestAnimationFrame(() => this.animate())
    
    const deltaTime = this.clock.getDelta()
    
    this.controls.update()
    
    for (const callback of this.onUpdateCallbacks) {
      callback(deltaTime)
    }
    
    this.renderer.render(this.scene, this.camera)
  }

  public onUpdate(callback: (deltaTime: number) => void): void {
    this.onUpdateCallbacks.push(callback)
  }

  public offUpdate(callback: (deltaTime: number) => void): void {
    const index = this.onUpdateCallbacks.indexOf(callback)
    if (index > -1) {
      this.onUpdateCallbacks.splice(index, 1)
    }
  }

  public addObject(object: THREE.Object3D): void {
    this.scene.add(object)
  }

  public removeObject(object: THREE.Object3D): void {
    this.scene.remove(object)
  }

  public getCoordinateConverter(): CoordinateConverter {
    return this.coordinateConverter
  }

  public focusOnPosition(latLngAlt: LatLngAlt, distance: number = 200): void {
    const worldPos = this.coordinateConverter.latLngAltToWorld(latLngAlt)
    this.controls.target.set(worldPos.x, worldPos.y, worldPos.z)
    this.camera.position.set(
      worldPos.x + distance,
      worldPos.y + distance,
      worldPos.z + distance
    )
    this.controls.update()
  }

  public setGridSize(size: number, divisions: number): void {
    if (this.gridHelper) {
      this.scene.remove(this.gridHelper)
    }
    this.gridHelper = new THREE.GridHelper(size, divisions, 0x444444, 0x222222)
    this.scene.add(this.gridHelper)
  }

  public toggleGrid(visible: boolean): void {
    if (this.gridHelper) {
      this.gridHelper.visible = visible
    }
  }

  public toggleAxes(visible: boolean): void {
    if (this.axesHelper) {
      this.axesHelper.visible = visible
    }
  }

  public setBackground(color: number): void {
    this.scene.background = new THREE.Color(color)
  }

  public getCanvas(): HTMLCanvasElement {
    return this.renderer.domElement
  }

  public resize(width: number, height: number): void {
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height)
  }

  public dispose(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId)
    }
    
    this.controls.dispose()
    this.renderer.dispose()
    
    if (this.container.contains(this.renderer.domElement)) {
      this.container.removeChild(this.renderer.domElement)
    }
    
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose()
        if (object.material instanceof THREE.Material) {
          object.material.dispose()
        } else if (Array.isArray(object.material)) {
          object.material.forEach((m) => m.dispose())
        }
      }
    })
  }
}
