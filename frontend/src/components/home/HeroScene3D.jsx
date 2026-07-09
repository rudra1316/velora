import { Suspense, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Float, RoundedBox, Sparkles, Torus } from '@react-three/drei'

function FloatingDoc({ position, rotation = [0, 0, 0], color, scale = 1, parallax = 0 }) {
  const ref = useRef()

  useFrame((state) => {
    if (!ref.current) return
    const t = state.clock.elapsedTime
    ref.current.rotation.y = rotation[1] + Math.sin(t * 0.35 + position[0]) * 0.15 + parallax * 0.08
    ref.current.rotation.x = rotation[0] + Math.cos(t * 0.25) * 0.05 - parallax * 0.05
  })

  return (
    <Float speed={1.8} rotationIntensity={0.35} floatIntensity={0.9}>
      <RoundedBox
        ref={ref}
        args={[1.15, 1.55, 0.07]}
        radius={0.05}
        smoothness={4}
        position={position}
        scale={scale}
      >
        <meshStandardMaterial color={color} metalness={0.15} roughness={0.35} />
      </RoundedBox>
    </Float>
  )
}

function OrbitRing() {
  const ref = useRef()
  useFrame((state) => {
    if (!ref.current) return
    ref.current.rotation.z = state.clock.elapsedTime * 0.12
  })

  return (
    <group ref={ref}>
      <Torus args={[2.35, 0.018, 12, 80]} rotation={[Math.PI / 2.2, 0, 0]}>
        <meshBasicMaterial color="#22c55e" transparent opacity={0.35} />
      </Torus>
      <Torus args={[1.85, 0.012, 12, 64]} rotation={[Math.PI / 2.5, 0.4, 0]}>
        <meshBasicMaterial color="#4ade80" transparent opacity={0.25} />
      </Torus>
    </group>
  )
}

function Scene({ mouseX, mouseY }) {
  const groupRef = useRef()
  const cameraParallax = useRef({ x: 0, y: 0 })

  useFrame((state) => {
    const mx = mouseX?.get?.() ?? 0
    const my = mouseY?.get?.() ?? 0
    const targetX = mx / 500
    const targetY = my / 400

    cameraParallax.current.x += (targetX - cameraParallax.current.x) * 0.06
    cameraParallax.current.y += (targetY - cameraParallax.current.y) * 0.06

    if (groupRef.current) {
      groupRef.current.rotation.y = cameraParallax.current.x * 0.55
      groupRef.current.rotation.x = -cameraParallax.current.y * 0.35
      groupRef.current.position.x = cameraParallax.current.x * 0.65
      groupRef.current.position.y = -cameraParallax.current.y * 0.45
    }

    state.camera.position.x = cameraParallax.current.x * 0.35
    state.camera.position.y = -cameraParallax.current.y * 0.25
    state.camera.lookAt(0, 0, 0)
  })

  const p = mouseX?.get?.() ? mouseX.get() / 500 : 0

  return (
    <group ref={groupRef}>
      <Sparkles count={60} scale={10} size={2.5} speed={0.35} color="#4ade80" opacity={0.5} />
      <OrbitRing />
      <FloatingDoc position={[-2.2, 0.5, -0.5]} rotation={[0.08, 0.35, 0.05]} color="#dcfce7" scale={0.85} parallax={p} />
      <FloatingDoc position={[2.4, -0.3, -0.6]} rotation={[-0.05, -0.4, 0.08]} color="#bbf7d0" scale={0.7} parallax={p} />
      <FloatingDoc position={[0.5, -1.4, 0.1]} rotation={[0.12, 0.15, -0.06]} color="#86efac" scale={0.55} parallax={p} />
      <FloatingDoc position={[-1.2, 1.5, -0.8]} rotation={[0, 0.5, 0.1]} color="#f0fdf4" scale={0.5} parallax={p} />
      <FloatingDoc position={[1.8, 1.2, -1.2]} rotation={[0.05, -0.2, 0.05]} color="#d1fae5" scale={0.45} parallax={p} />
      <FloatingDoc position={[-2.5, -1, -0.3]} rotation={[-0.08, 0.25, 0]} color="#ecfdf5" scale={0.4} parallax={p} />
    </group>
  )
}

function SceneFallback() {
  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <div className="w-48 h-48 rounded-full bg-emerald-200/30 blur-3xl animate-pulse-soft" />
    </div>
  )
}

export default function HeroScene3D({ className = '', mouseX, mouseY, fullBleed = false }) {
  return (
    <div className={`relative ${fullBleed ? 'absolute inset-0' : ''} ${className}`}>
      <Suspense fallback={<SceneFallback />}>
        <Canvas
          camera={{ position: [0, 0, fullBleed ? 7.5 : 6.2], fov: fullBleed ? 48 : 42 }}
          dpr={[1, 1.5]}
          gl={{ alpha: true, antialias: true }}
          style={{ background: 'transparent', width: '100%', height: '100%' }}
        >
          <color attach="background" args={['transparent']} />
          <ambientLight intensity={0.65} />
          <directionalLight position={[4, 6, 5]} intensity={1.1} color="#bbf7d0" />
          <directionalLight position={[-4, -2, 3]} intensity={0.45} color="#16a34a" />
          <pointLight position={[0, 0, 4]} intensity={0.6} color="#86efac" />
          <Scene mouseX={mouseX} mouseY={mouseY} />
        </Canvas>
      </Suspense>
    </div>
  )
}
