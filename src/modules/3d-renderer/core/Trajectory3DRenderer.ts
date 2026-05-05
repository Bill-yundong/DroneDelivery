import * as THREE from 'three'
import { SceneManager, SceneManagerConfig } from './SceneManager'
import { DroneRenderer, DroneRenderConfig } from '../renderers/DroneRenderer'
import { TrajectoryRenderer, TrajectoryPoint, TrajectoryRenderConfig } from '../renderers/TrajectoryRenderer'
import { AirspaceRenderer, AirspaceRenderConfig } from '../renderers/AirspaceRenderer'
import { CoordinateConverter } from '../utils/coordinateConverter'
import { Drone, DroneState, AirspaceZone, NoFlyZone, LatLngAlt } from '@/types'

export interface RendererConfig extends SceneManagerConfig {
  droneRenderConfig?: DroneRenderConfig
  trajectoryRenderConfig?: TrajectoryRenderConfig
  airspaceRenderConfig?: AirspaceRenderConfig
}

export interface RendererStats {
  droneCount: number
  trajectoryCount: number
  airspaceZoneCount: number
  noFlyZoneCount: number
  lastUpdateTime: number
}

export class Trajectory3DRenderer {
  private sceneManager: SceneManager
  private droneRenderers: Map<string, DroneRenderer> = new Map()
  private trajectoryRenderers: Map<string, TrajectoryRenderer> = new Map()
  private airspaceRenderer: AirspaceRenderer
  private config: RendererConfig
  private coordinateConverter: CoordinateConverter
  private lastUpdateTime: number = Date.now()
  private stats: RendererStats = {
    droneCount: 0,
    trajectoryCount: 0,
    airspaceZoneCount: 0,
    noFlyZoneCount: 0,
    lastUpdateTime: 0,
  }

  constructor(config: RendererConfig) {
    this.config = config
    this.sceneManager = new SceneManager(config)
    this.coordinateConverter = this.sceneManager.getCoordinateConverter()
    this.airspaceRenderer = new AirspaceRenderer(
      this.coordinateConverter,
      config.airspaceRenderConfig
    )
    
    this.sceneManager.addObject(this.airspaceRenderer.getAirspaceGroup())
    
    this.sceneManager.onUpdate((deltaTime) => this.update(deltaTime))
  }

  private update(deltaTime: number): void {
    this.droneRenderers.forEach((droneRenderer) => {
      droneRenderer.animate(deltaTime)
    })
    
    this.stats.lastUpdateTime = Date.now()
  }

  public addDrone(drone: Drone, config?: DroneRenderConfig): DroneRenderer {
    if (this.droneRenderers.has(drone.id)) {
      return this.droneRenderers.get(drone.id)!
    }
    
    const renderer = new DroneRenderer(
      drone,
      this.coordinateConverter,
      { ...this.config.droneRenderConfig, ...config }
    )
    
    this.droneRenderers.set(drone.id, renderer)
    this.sceneManager.addObject(renderer.getDroneGroup())
    this.stats.droneCount = this.droneRenderers.size
    
    return renderer
  }

  public removeDrone(droneId: string): boolean {
    const renderer = this.droneRenderers.get(droneId)
    if (!renderer) return false
    
    this.sceneManager.removeObject(renderer.getDroneGroup())
    renderer.dispose()
    this.droneRenderers.delete(droneId)
    this.stats.droneCount = this.droneRenderers.size
    
    return true
  }

  public updateDroneState(droneId: string, state: DroneState): boolean {
    const renderer = this.droneRenderers.get(droneId)
    if (!renderer) return false
    
    renderer.updatePosition(state)
    return true
  }

  public addTrajectory(
    id: string,
    points: TrajectoryPoint[],
    config?: TrajectoryRenderConfig
  ): TrajectoryRenderer {
    if (this.trajectoryRenderers.has(id)) {
      const renderer = this.trajectoryRenderers.get(id)!
      renderer.updatePoints(points)
      return renderer
    }
    
    const renderer = new TrajectoryRenderer(
      points,
      this.coordinateConverter,
      { ...this.config.trajectoryRenderConfig, ...config }
    )
    
    this.trajectoryRenderers.set(id, renderer)
    this.sceneManager.addObject(renderer.getTrajectoryGroup())
    this.stats.trajectoryCount = this.trajectoryRenderers.size
    
    return renderer
  }

  public removeTrajectory(id: string): boolean {
    const renderer = this.trajectoryRenderers.get(id)
    if (!renderer) return false
    
    this.sceneManager.removeObject(renderer.getTrajectoryGroup())
    renderer.dispose()
    this.trajectoryRenderers.delete(id)
    this.stats.trajectoryCount = this.trajectoryRenderers.size
    
    return true
  }

  public addAirspaceZone(zone: AirspaceZone): void {
    this.airspaceRenderer.addAirspaceZone(zone)
    this.stats.airspaceZoneCount++
  }

  public removeAirspaceZone(zoneId: string): void {
    this.airspaceRenderer.removeAirspaceZone(zoneId)
    this.stats.airspaceZoneCount = Math.max(0, this.stats.airspaceZoneCount - 1)
  }

  public addNoFlyZone(zone: NoFlyZone): void {
    this.airspaceRenderer.addNoFlyZone(zone)
    this.stats.noFlyZoneCount++
  }

  public removeNoFlyZone(zoneId: string): void {
    this.airspaceRenderer.removeNoFlyZone(zoneId)
    this.stats.noFlyZoneCount = Math.max(0, this.stats.noFlyZoneCount - 1)
  }

  public clearAllAirspace(): void {
    this.airspaceRenderer.clearAll()
    this.stats.airspaceZoneCount = 0
    this.stats.noFlyZoneCount = 0
  }

  public focusOnDrone(droneId: string, distance: number = 200): boolean {
    const renderer = this.droneRenderers.get(droneId)
    if (!renderer) return false
    
    const group = renderer.getDroneGroup()
    this.sceneManager.controls.target.copy(group.position)
    this.sceneManager.camera.position.set(
      group.position.x + distance,
      group.position.y + distance,
      group.position.z + distance
    )
    this.sceneManager.controls.update()
    
    return true
  }

  public focusOnPosition(latLngAlt: LatLngAlt, distance: number = 200): void {
    this.sceneManager.focusOnPosition(latLngAlt, distance)
  }

  public getDroneRenderer(droneId: string): DroneRenderer | undefined {
    return this.droneRenderers.get(droneId)
  }

  public getTrajectoryRenderer(trajectoryId: string): TrajectoryRenderer | undefined {
    return this.trajectoryRenderers.get(trajectoryId)
  }

  public getStats(): RendererStats {
    return { ...this.stats }
  }

  public getCoordinateConverter(): CoordinateConverter {
    return this.coordinateConverter
  }

  public getSceneManager(): SceneManager {
    return this.sceneManager
  }

  public setDroneConfig(config: Partial<DroneRenderConfig>): void {
    this.droneRenderers.forEach((renderer) => {
      renderer.setConfig(config)
    })
  }

  public setTrajectoryConfig(config: Partial<TrajectoryRenderConfig>): void {
    this.trajectoryRenderers.forEach((renderer) => {
      renderer.setConfig(config)
    })
  }

  public setAirspaceConfig(config: Partial<AirspaceRenderConfig>): void {
    this.airspaceRenderer.setConfig(config)
  }

  public toggleGrid(visible: boolean): void {
    this.sceneManager.toggleGrid(visible)
  }

  public toggleAxes(visible: boolean): void {
    this.sceneManager.toggleAxes(visible)
  }

  public setBackground(color: number): void {
    this.sceneManager.setBackground(color)
  }

  public updateDrones(drones: Drone[], states: Record<string, DroneState>): void {
    drones.forEach((drone) => {
      if (!this.droneRenderers.has(drone.id)) {
        this.addDrone(drone)
      }
      const state = states[drone.id]
      if (state) {
        this.updateDroneState(drone.id, state)
      }
    })
  }

  public resize(width?: number, height?: number): void {
    if (width !== undefined && height !== undefined) {
      this.sceneManager.resize(width, height)
    } else {
      const canvas = this.sceneManager.renderer.domElement
      const parent = canvas.parentElement
      if (parent) {
        this.sceneManager.resize(parent.clientWidth, parent.clientHeight)
      }
    }
  }

  public render(): void {
    // SceneManager 已自动通过 requestAnimationFrame 渲染
    // 此方法为兼容保留
  }

  public getCanvas(): HTMLCanvasElement {
    return this.sceneManager.getCanvas()
  }

  public clearAll(): void {
    this.droneRenderers.forEach((renderer, id) => {
      this.sceneManager.removeObject(renderer.getDroneGroup())
      renderer.dispose()
    })
    this.droneRenderers.clear()
    
    this.trajectoryRenderers.forEach((renderer, id) => {
      this.sceneManager.removeObject(renderer.getTrajectoryGroup())
      renderer.dispose()
    })
    this.trajectoryRenderers.clear()
    
    this.clearAllAirspace()
    
    this.stats.droneCount = 0
    this.stats.trajectoryCount = 0
  }

  public dispose(): void {
    this.clearAll()
    this.airspaceRenderer.dispose()
    this.sceneManager.dispose()
  }
}
