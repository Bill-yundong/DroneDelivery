'use client'

import { useEffect, useRef, useState } from 'react'
import { Trajectory3DRenderer } from '@/modules/3d-renderer'
import { CoordinateConverter } from '@/modules/3d-renderer/utils/coordinateConverter'
import { TrajectoryPoint } from '@/modules/3d-renderer/renderers/TrajectoryRenderer'
import {
  Drone,
  DroneState,
  AirspaceZone,
  NoFlyZone,
  DroneStatus,
} from '@/types'

const centerLatLng = { lat: 39.9042, lng: 116.4074, alt: 0 }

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

const createMockDroneState = (
  droneId: string,
  lat: number,
  lng: number,
  alt: number,
  status: DroneStatus,
  batteryLevel: number
): DroneState => ({
  droneId,
  timestamp: Date.now(),
  position: { lat, lng, alt },
  velocity: { x: 5, y: 0, z: 0 },
  heading: 45,
  batteryLevel,
  status,
})

const mockDroneStates: Record<string, DroneState> = {
  'drone-001': createMockDroneState(
    'drone-001',
    39.9042 + 0.001,
    116.4074 + 0.0015,
    120,
    DroneStatus.CRUISING,
    85
  ),
  'drone-002': createMockDroneState(
    'drone-002',
    39.9042 - 0.0008,
    116.4074 + 0.001,
    95,
    DroneStatus.LANDING,
    62
  ),
  'drone-003': createMockDroneState(
    'drone-003',
    39.9042 + 0.0005,
    116.4074 - 0.0012,
    80,
    DroneStatus.CRUISING,
    78
  ),
}

const createTrajectoryPoint = (
  lat: number,
  lng: number,
  alt: number,
  isWaypoint: boolean = true
): TrajectoryPoint => ({
  position: { lat, lng, alt },
  isWaypoint,
})

const mockTrajectories: Record<string, TrajectoryPoint[]> = {
  'drone-001': [
    createTrajectoryPoint(39.9042, 116.4074, 0),
    createTrajectoryPoint(39.9044, 116.4076, 100),
    createTrajectoryPoint(39.9048, 116.4080, 100),
    createTrajectoryPoint(39.9052, 116.4089, 100),
    createTrajectoryPoint(39.9055, 116.4095, 100),
    createTrajectoryPoint(39.9058, 116.4100, 80),
    createTrajectoryPoint(39.9060, 116.4105, 50),
    createTrajectoryPoint(39.9062, 116.4110, 0),
  ],
  'drone-002': [
    createTrajectoryPoint(39.9042, 116.4074, 0),
    createTrajectoryPoint(39.9038, 116.4070, 100),
    createTrajectoryPoint(39.9035, 116.4065, 100),
    createTrajectoryPoint(39.9030, 116.4060, 100),
    createTrajectoryPoint(39.9028, 116.4055, 80),
    createTrajectoryPoint(39.9025, 116.4050, 0),
  ],
  'drone-003': [
    createTrajectoryPoint(39.9042, 116.4074, 0),
    createTrajectoryPoint(39.9045, 116.4068, 80),
    createTrajectoryPoint(39.9048, 116.4062, 80),
    createTrajectoryPoint(39.9050, 116.4058, 80),
    createTrajectoryPoint(39.9052, 116.4052, 0),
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
        { lat: 39.903, lng: 116.406 },
        { lat: 39.907, lng: 116.412 },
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
        { lat: 39.905, lng: 116.405 },
        { lat: 39.902, lng: 116.404 },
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
      center: { lat: 39.908, lng: 116.415 },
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
        { lat: 39.901, lng: 116.403 },
        { lat: 39.901, lng: 116.405 },
        { lat: 39.903, lng: 116.405 },
        { lat: 39.903, lng: 116.403 },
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

    try {
      const coordinateConverter = new CoordinateConverter({
        centerLatitude: centerLatLng.lat,
        centerLongitude: centerLatLng.lng,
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
        const trajectory = mockTrajectories[drone.id]
        if (trajectory && trajectory.length > 1) {
          renderer.addTrajectory(drone.id, trajectory)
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
                lat: state.position.lat + timeOffset * 0.0002,
                lng: state.position.lng + timeOffset * 0.0001,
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
        (s) =>
          s.status === DroneStatus.CRUISING ||
          s.status === DroneStatus.LANDING ||
          s.status === DroneStatus.TAKEOFF
      ).length
      setStats((prev) => ({
        ...prev,
        droneCount: mockDrones.length,
        activeFlights: activeCount,
      }))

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
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setLoading(false)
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
