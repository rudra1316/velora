import { Suspense, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Float, RoundedBox, Sparkles, Torus } from '@react-three/drei'

function FloatingDoc({ position, rotation = [0, 0, 0], color, scale = 1 }) {
  const ref = useRef()

  useFrame((state) => {
    if (!ref.current) return
    const t = state.clock.elapsedTime
    ref.current.rotation.y = rotation[1] + Math.sin(t * 0.4 + position[0]) * 0.12
    ref.current.rotation.x = rotation[0] + Math.cos(t * 0.3) * 0.06
  })

  return (
    <Float speed={1.5} rotationIntensity={0.3} floatIntensity={0.75}>
      <RoundedBox
        ref={ref}
        args={[1.1, 1.45, 0.06]}
        radius={0.04}
        smoothness={4}
        position={position}
        scale={scale}
      >
        <meshStandardMaterial color={color} metalness={0.2} roughness={0.3} emissive={color} emissiveIntensity={0.08} />
      </RoundedBox>
    </Float>
  )
}

function OrbitRing() {
  const ref = useRef()
  useFrame((state) => {
    if (!ref.current) return
    ref.current.rotation.z = state.clock.elapsedTime * 0.1
  })

  return (
    <group ref={ref} position={[1.2, 0, 0]}>
      <Torus args={[1.6, 0.014, 10, 64]} rotation={[Math.PI / 2.3, 0.2, 0]}>
        <meshBasicMaterial color="#4ade80" transparent opacity={0.4} />
      </Torus>
      <Torus args={[1.15, 0.01, 10, 48]} rotation={[Math.PI / 2.8, -0.3, 0.2]}>
        <meshBasicMaterial color="#86efac" transparent opacity={0.28} />
      </Torus>
    </group>
  )
}

function Scene() {
  const groupRef = useRef()

  useFrame((state) => {
    if (!groupRef.current) return
    const t = state.clock.elapsedTime
    groupRef.current.rotation.y = Math.sin(t * 0.15) * 0.2
    groupRef.current.position.y = Math.sin(t * 0.25) * 0.08
  })

  return (
    <group ref={groupRef} position={[0.8, 0, 0]}>
      <Sparkles count={45} scale={8} size={2} speed={0.3} color="#86efac" opacity={0.45} />
      <OrbitRing />
      <FloatingDoc position={[0.2, 0.3, 0]} rotation={[0.06, 0.2, 0.04]} color="#ecfdf5" scale={1} />
      <FloatingDoc position={[1.8, -0.5, -0.4]} rotation={[-0.04, -0.35, 0.06]} color="#bbf7d0" scale={0.72} />
      <FloatingDoc position={[-0.6, -1.1, 0.2]} rotation={[0.1, 0.15, -0.05]} color="#dcfce7" scale={0.58} />
      <FloatingDoc position={[2.2, 0.9, -0.6]} rotation={[0, -0.25, 0.08]} color="#d1fae5" scale={0.48} />
    </group>
  )
}

function SceneFallback() {
  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <div className="h-56 w-56 rounded-full bg-emerald-400/20 blur-3xl animate-pulse-soft" />
    </div>
  )
}

export default function AuthScene3D() {
  return (
    <div className="auth-panel-3d">
      <Suspense fallback={<SceneFallback />}>
        <Canvas
          camera={{ position: [0, 0, 5.5], fov: 45 }}
          dpr={[1, 1.5]}
          gl={{ alpha: true, antialias: true }}
          style={{ background: 'transparent', width: '100%', height: '100%' }}
        >
          <ambientLight intensity={0.55} />
          <directionalLight position={[3, 5, 4]} intensity={1} color="#bbf7d0" />
          <directionalLight position={[-3, -1, 2]} intensity={0.35} color="#16a34a" />
          <pointLight position={[2, 1, 3]} intensity={0.5} color="#86efac" />
          <Scene />
        </Canvas>
      </Suspense>
    </div>
  )
}
