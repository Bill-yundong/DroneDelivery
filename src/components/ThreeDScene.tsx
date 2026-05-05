'use client'

import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { Trajectory3DRenderer } from '@/modules/3d-renderer'
import { CoordinateConverter } from '@/modules/3d-renderer/utils/coordinateConverter'
import {
  Drone,
  DroneState,
  Waypoint,
  AirspaceZone,
  NoFlyZone,
} from '@/types'

const mockDrones: Drone[] = [
  {
    id: 'drone-001',
    name: '配送机-001',
    model: 'DJI M300',
    maxPayload: 2.5,
    maxFlightTime: 40,
    maxSpeed: 15,
  },
  {
    id: 'drone-002',
    name: '配送机-002',
    model: 'DJI Mini 3',
    maxPayload: 1.0,
    maxFlightTime: 47,
    maxSpeed: 16,
  },
  {
    id: 'drone-003',
    name: '配送机-003',
    model: 'DJI M300',
    maxPayload: 2.5,
    maxFlightTime: 40,
    maxSpeed: 15,
  },
]

const centerLatLng = { latitude: 39.9042, longitude: 116.4074, altitude: 0 }

const mockDroneStates: Record<string, DroneState> = {
  'drone-001': {
    droneId: 'drone-001',
    position: {
      latitude: 39.9042 + 0.001,
      longitude: 116.4074 + 0.0015,
      altitude: 120,
    },
    velocity: { x: 8, y: 2, z: 0 },
    heading: 45,
    batteryLevel: 85,
    status: 'flying',
    currentWaypoint: 3,
    totalWaypoints: 8,
    estimatedArrival: Date.now() + 1800000,
    timestamp: Date.now(),
  },
  'drone-002': {
    droneId: 'drone-002',
    position: {
      latitude: 39.9042 - 0.0008,
      longitude: 116.4074 + 0.001,
      altitude: 95,
    },
    velocity: { x: -5, y: 3, z: -1 },
    heading: 120,
    batteryLevel: 62,
    status: 'landing',
    currentWaypoint: 5,
    totalWaypoints: 6,
    estimatedArrival: Date.now() + 300000,
    timestamp: Date.now(),
  },
  'drone-003': {
    droneId: 'drone-003',
    position: {
      latitude: 39.9042 + 0.0005,
      longitude: 116.4074 - 0.0012,
      altitude: 80,
    },
    velocity: { x: 6, y: -2, z: 1 },
    heading: 300,
    batteryLevel: 78,
    status: 'flying',
    currentWaypoint: 2,
    totalWaypoints: 5,
    estimatedArrival: Date.now() + 900000,
    timestamp: Date.now(),
  },
}

const mockWaypoints: Record<string, Waypoint[]> = {
  'drone-001': [
    { index: 0, latitude: 39.9042, longitude: 116.4074, altitude: 0 },
    { index: 1, latitude: 39.9044, longitude: 116.4076, altitude: 100 },
    { index: 2, latitude: 39.9048, longitude: 116.4080, altitude: 100 },
    { index: 3, latitude: 39.9052, longitude: 116.4089, altitude: 100 },
    { index: 4, latitude: 39.9055, longitude: 116.4095, altitude: 100 },
    { index: 5, latitude: 39.9058, longitude: 116.4100, altitude: 80 },
    { index: 6, latitude: 39.9060, longitude: 116.4105, altitude: 50 },
    { index: 7, latitude: 39.9062, longitude: 116.4110, altitude: 0 },
  ],
  'drone-002': [
    { index: 0, latitude: 39.9042, longitude: 116.4074, altitude: 0 },
    { index: 1, latitude: 39.9038, longitude: 116.4070, altitude: 100 },
    { index: 2, latitude: 39.9035, longitude: 116.4065, altitude: 100 },
    { index: 3, latitude: 39.9030, longitude: 116.4060, altitude: 100 },
    { index: 4, latitude: 39.9028, longitude: 116.4055, altitude: 80 },
    { index: 5, latitude: 39.9025, longitude: 116.4050, altitude: 0 },
  ],
  'drone-003': [
    { index: 0, latitude: 39.9042, longitude: 116.4074, altitude: 0 },
    { index: 1, latitude: 39.9045, longitude: 116.4068, altitude: 80 },
    { index: 2, latitude: 39.9048, longitude: 116.4062, altitude: 80 },
    { index: 3, latitude: 39.9050, longitude: 116.4058, altitude: 80 },
    { index: 4, latitude: 39.9052, longitude: 116.4052, altitude: 0 },
  ],
}

const mockAirspaceZones: AirspaceZone[] = [
  {
    id: 'zone-delivery-a1',
    name: '配送走廊 A1',
    type: 'delivery',
    geometry: {
      type: 'corridor',
      centerLine: [
        { latitude: 39.903, longitude: 116.406 },
        { latitude: 39.907, longitude: 116.412 },
      ],
      width: 200,
      minAltitude: 50,
      maxAltitude: 150,
    },
    active: true,
    priority: 1,
    createdAt: Date.now() - 86400000,
    updatedAt: Date.now() - 3600000,
  },
  {
    id: 'zone-delivery-b1',
    name: '配送走廊 B1',
    type: 'delivery',
    geometry: {
      type: 'corridor',
      centerLine: [
        { latitude: 39.905, longitude: 116.405 },
        { latitude: 39.902, longitude: 116.404 },
      ],
      width: 200,
      minAltitude: 50,
      maxAltitude: 150,
    },
    active: true,
    priority: 1,
    createdAt: Date.now() - 86400000,
    updatedAt: Date.now() - 3600000,
  },
]

const mockNoFlyZones: NoFlyZone[] = [
  {
    id: 'no-fly-airport',
    name: '机场保护区',
    reason: 'airport',
    geometry: {
      type: 'circle',
      center: { latitude: 39.908, longitude: 116.415 },
      radius: 1000,
      minAltitude: 0,
      maxAltitude: 500,
    },
    active: true,
    startTime: Date.now() - 86400000,
    endTime: undefined,
    createdAt: Date.now() - 86400000,
    updatedAt: Date.now() - 3600000,
  },
  {
    id: 'no-fly-stadium',
    name: '体育馆临时禁飞',
    reason: 'temporary',
    geometry: {
      type: 'polygon',
      coordinates: [
        { latitude: 39.901, longitude: 116.403 },
        { latitude: 39.901, longitude: 116.405 },
        { latitude: 39.903, longitude: 116.405 },
        { latitude: 39.903, longitude: 116.403 },
      ],
      minAltitude: 0,
      maxAltitude: 200,
    },
    active: true,
    startTime: Date.now() - 7200000,
    endTime: Date.now() + 7200000,
    createdAt: Date.now() - 86400000,
    updatedAt: Date.now() - 3600000,
  },
]

export default function ThreeDScene() {
  const containerRef = useRef<HTMLDivElement>(null)
  const rendererRef = useRef<Trajectory3DRenderer | null>(null)
  const animationRef = useRef<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [stats, setStats] = useState({
    droneCount: 0,
    activeFlights: 0,
    fps: 0,
  })

  useEffect(() => {
    if (!containerRef.current) return

    const coordinateConverter = new CoordinateConverter({
      centerLatitude: centerLatLng.latitude,
      centerLongitude: centerLatLng.longitude,
      scale: 50000,
    })

    const renderer = new Trajectory3DRenderer({
      container: containerRef.current,
      coordinateConverter,
      showGrid: true,
      showAxes: true,
      enableControls: true,
    })

    rendererRef.current = renderer
    setLoading(false)

    renderer.updateDrones(
      mockDrones,
      Object.fromEntries(
        mockDrones.map((d) => [d.id, mockDroneStates[d.id]!])
      )
    )

    mockDrones.forEach((drone) => {
      const waypoints = mockWaypoints[drone.id]
      if (waypoints && waypoints.length > 1) {
        renderer.addTrajectory(drone.id, waypoints)
      }
    })

    mockAirspaceZones.forEach((zone) => {
      renderer.addAirspaceZone(zone)
    })

    mockNoFlyZones.forEach((zone) => {
      renderer.addNoFlyZone(zone)
    })

    let lastTime = performance.now()
    let frameCount = 0
    let fpsTimer = 0

    const animate = (time: number) => {
      animationRef.current = requestAnimationFrame(animate)

      const delta = time - lastTime
      lastTime = time

      frameCount++
      fpsTimer += delta
      if (fpsTimer >= 1000) {
        setStats((prev) => ({
          ...prev,
          fps: Math.round((frameCount * 1000) / fpsTimer),
        }))
        frameCount = 0
        fpsTimer = 0
      }

      const states: Record<string, DroneState> = {}
      mockDrones.forEach((drone) => {
        const state = mockDroneStates[drone.id]
        if (state) {
          const timeOffset = Math.sin(time * 0.0003 + parseInt(drone.id.split('-')[1]))
          states[drone.id] = {
            ...state,
            position: {
              ...state.position,
              latitude: state.position.latitude + timeOffset * 0.0002,
              longitude: state.position.longitude + timeOffset * 0.0001,
            },
            batteryLevel: Math.max(0, state.batteryLevel - time * 0.00001),
          }
        }
      })

      renderer.updateDrones(mockDrones, states)
      renderer.render()
    }

    animationRef.current = requestAnimationFrame(animate)

    const activeCount = Object.values(mockDroneStates).filter(
      (s) => s.status === 'flying' || s.status === 'landing' || s.status === 'takeoff'
    ).length
    setStats((prev) => ({ ...prev, droneCount: mockDrones.length, activeFlights: activeCount }))

    const handleResize = () => {
      if (rendererRef.current) {
        rendererRef.current.resize()
      }
    }
    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
      if (rendererRef.current) {
        rendererRef.current.dispose()
      }
    }
  }, [])

  return (
    <div className="relative w-full h-full bg-slate-900">
      <div ref={containerRef} className="w-full h-full" />

      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900/90 z-10">
          <div className="text-center">
            <div className="w-16 h-16 mx-auto mb-4 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-slate-400">初始化 3D 场景...</p>
          </div>
        </div>
      )}

      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900/90 z-10">
          <div className="text-center p-6 bg-red-500/10 border border-red-500/30 rounded-xl max-w-md">
            <div className="text-4xl mb-3">⚠️</div>
            <p className="text-red-400 font-medium mb-2">3D 场景加载失败</p>
            <p className="text-slate-400 text-sm">{error}</p>
          </div>
        </div>
      )}

      <div className="absolute top-4 left-4 z-10">
        <div className="bg-slate-900/80 backdrop-blur-sm border border-slate-700 rounded-lg p-3 space-y-2">
          <div className="flex items-center justify-between space-x-4">
            <span className="text-xs text-slate-400">无人机</span>
            <span className="text-sm text-white font-medium">
              {stats.activeFlights} / {stats.droneCount}
            </span>
          </div>
          <div className="flex items-center justify-between space-x-4">
            <span className="text-xs text-slate-400">帧率</span>
            <span className="text-sm text-green-400 font-medium">{stats.fps} FPS</span>
          </div>
        </div>
      </div>

      <div className="absolute top-4 right-4 z-10">
        <div className="bg-slate-900/80 backdrop-blur-sm border border-slate-700 rounded-lg p-3">
          <p className="text-xs text-slate-400 mb-2">操作提示</p>
          <div className="space-y-1 text-xs text-slate-300">
            <p>🖱️ 左键拖动: 旋转视角</p>
            <p>🖱️ 右键拖动: 平移视角</p>
            <p>🖱️ 滚轮: 缩放</p>
          </div>
        </div>
      </div>

      <div className="absolute bottom-4 left-4 z-10">
        <div className="bg-slate-900/80 backdrop-blur-sm border border-slate-700 rounded-lg p-3">
          <p className="text-xs text-slate-400 mb-2">图例</p>
          <div className="space-y-1.5">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 rounded-full bg-green-500" />
              <span className="text-xs text-slate-300">飞行中</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 rounded-full bg-yellow-500" />
              <span className="text-xs text-slate-300">降落中</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 rounded-full bg-blue-500" />
              <span className="text-xs text-slate-300">待命</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 rounded bg-cyan-500/50" />
              <span className="text-xs text-slate-300">配送走廊</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 rounded bg-red-500/50" />
              <span className="text-xs text-slate-300">禁飞区</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
