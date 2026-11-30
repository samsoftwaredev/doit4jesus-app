/* eslint-disable react/no-unknown-property -- React Three Fiber maps scene props to Three.js objects. */
import { useEffect, useRef } from "react";
import { MathUtils, type Group, type Mesh } from "three";

import { useFrame, useThree, type RootState } from "@/features/churches/church-globe-renderer";

import {
  getBlinkScale,
  getBobOffset,
  getPoseTargets,
  getWaveOffset,
  getWingFlapAngle,
  type GuidePose,
} from "./angel-animation";

export type GabiAngelSceneProps = {
  pose: GuidePose;
  reduceMotion: boolean;
};

const COLORS = {
  blush: "#FF9DB0",
  cream: "#FFF6E3",
  eye: "#2E1F1B",
  gold: "#FFD24D",
  hair: "#F2B84B",
  skin: "#FFDDBF",
  wing: "#FFFFFF",
  wingShade: "#D8E8FF",
} as const;

/** Time constant for gliding between poses; larger is snappier. */
const GLIDE_LAMBDA = 3.2;
const ARM_LAMBDA = 6;
const HALO_TILT = Math.PI / 2.4;

/** Selects the invalidate function so reduced-motion mode can redraw after a pose change. */
function selectInvalidate(state: RootState): RootState["invalidate"] {
  return state.invalidate;
}

/** One feathered wing: three layered ellipsoids that fan out from the shoulder. */
function Wing({ side }: { side: -1 | 1 }) {
  return (
    <>
      <mesh position={[side * 0.5, 0.18, 0]} rotation={[0, 0, side * -0.55]} scale={[0.34, 0.8, 0.12]}>
        <sphereGeometry args={[0.6, 20, 16]} />
        <meshStandardMaterial color={COLORS.wing} roughness={0.7} />
      </mesh>
      <mesh position={[side * 0.72, -0.08, -0.02]} rotation={[0, 0, side * -0.95]} scale={[0.3, 0.68, 0.11]}>
        <sphereGeometry args={[0.6, 20, 16]} />
        <meshStandardMaterial color={COLORS.wingShade} roughness={0.7} />
      </mesh>
      <mesh position={[side * 0.8, -0.38, -0.04]} rotation={[0, 0, side * -1.25]} scale={[0.26, 0.55, 0.1]}>
        <sphereGeometry args={[0.6, 20, 16]} />
        <meshStandardMaterial color={COLORS.wing} roughness={0.7} />
      </mesh>
    </>
  );
}

/** A chubby arm that hangs from a shoulder pivot so rotating the group lifts it. */
function Arm({ armRef, side }: { armRef: React.RefObject<Group | null>; side: -1 | 1 }) {
  return (
    <group position={[side * 0.58, -0.22, 0.14]} ref={armRef}>
      <mesh position={[0, -0.2, 0]} scale={[0.9, 1.25, 0.9]}>
        <sphereGeometry args={[0.17, 18, 14]} />
        <meshStandardMaterial color={COLORS.cream} roughness={0.7} />
      </mesh>
      <mesh position={[0, -0.43, 0.02]}>
        <sphereGeometry args={[0.135, 18, 14]} />
        <meshStandardMaterial color={COLORS.skin} roughness={0.6} />
      </mesh>
    </group>
  );
}

/** Procedural, chubby, smiling cherub: round robe, oversized head, rosy cheeks, halo, and flapping wings. */
export function GabiAngelScene({ pose, reduceMotion }: GabiAngelSceneProps) {
  const invalidate = useThree(selectInvalidate);
  const bodyRef = useRef<Group>(null);
  const leftWingRef = useRef<Group>(null);
  const rightWingRef = useRef<Group>(null);
  const leftArmRef = useRef<Group>(null);
  const rightArmRef = useRef<Group>(null);
  const haloRef = useRef<Mesh>(null);
  const leftEyeRef = useRef<Mesh>(null);
  const rightEyeRef = useRef<Mesh>(null);
  const poseRef = useRef(pose);
  poseRef.current = pose;

  /** Applies a pose immediately and redraws; used when animation is off and nothing runs every frame. */
  useEffect(
    function applyStaticPose() {
      if (!reduceMotion) return;
      const targets = getPoseTargets(pose);
      if (bodyRef.current) {
        bodyRef.current.position.set(targets.offsetX, targets.offsetY, 0);
        bodyRef.current.rotation.z = targets.tilt;
      }
      if (leftArmRef.current) leftArmRef.current.rotation.z = targets.armLeft;
      if (rightArmRef.current) rightArmRef.current.rotation.z = targets.armRight;
      if (leftWingRef.current) leftWingRef.current.rotation.y = -0.45;
      if (rightWingRef.current) rightWingRef.current.rotation.y = 0.45;
      invalidate();
    },
    [invalidate, pose, reduceMotion],
  );

  /** Advances the flying hover, wing flap, blink, arm pose, and glide between poses by elapsed time. */
  function animate(state: RootState, deltaSeconds: number): void {
    const time = state.clock.elapsedTime;
    const targets = getPoseTargets(poseRef.current);

    const body = bodyRef.current;
    if (body) {
      body.position.x = MathUtils.damp(body.position.x, targets.offsetX, GLIDE_LAMBDA, deltaSeconds);
      body.position.y = MathUtils.damp(
        body.position.y,
        targets.offsetY + getBobOffset(time),
        GLIDE_LAMBDA * 2,
        deltaSeconds,
      );
      body.rotation.z = MathUtils.damp(
        body.rotation.z,
        targets.tilt + Math.sin(time * 1.3) * 0.03,
        GLIDE_LAMBDA,
        deltaSeconds,
      );
    }

    const flap = getWingFlapAngle(time, false);
    if (leftWingRef.current) leftWingRef.current.rotation.y = -0.45 - flap;
    if (rightWingRef.current) rightWingRef.current.rotation.y = 0.45 + flap;

    const waveOffset = getWaveOffset(time, poseRef.current, false);
    if (leftArmRef.current) {
      leftArmRef.current.rotation.z = MathUtils.damp(
        leftArmRef.current.rotation.z,
        targets.armLeft,
        ARM_LAMBDA,
        deltaSeconds,
      );
    }
    if (rightArmRef.current) {
      rightArmRef.current.rotation.z = MathUtils.damp(
        rightArmRef.current.rotation.z,
        targets.armRight + waveOffset,
        ARM_LAMBDA,
        deltaSeconds,
      );
    }

    const blink = getBlinkScale(time);
    if (leftEyeRef.current) leftEyeRef.current.scale.y = 1.25 * blink;
    if (rightEyeRef.current) rightEyeRef.current.scale.y = 1.25 * blink;

    if (haloRef.current) haloRef.current.rotation.x = HALO_TILT + Math.sin(time * 1.7) * 0.08;
  }

  useFrame(animate);

  return (
    <>
      <ambientLight intensity={1.35} />
      <directionalLight color="#FFF2D6" intensity={1.8} position={[2.5, 3, 4]} />
      <pointLight color="#9CC8FF" intensity={0.9} position={[-3, 1, 2]} />
      <pointLight color="#FFD9A0" intensity={0.6} position={[0, -2.5, 2]} />

      <group position={[0, -0.1, 0]}>
        <group ref={bodyRef}>
          {/* Wings sit behind the body and flap around their shoulder pivots. */}
          <group position={[-0.32, -0.05, -0.34]} ref={leftWingRef} rotation={[0, -0.45, 0]} scale={1.3}>
            <Wing side={-1} />
          </group>
          <group position={[0.32, -0.05, -0.34]} ref={rightWingRef} rotation={[0, 0.45, 0]} scale={1.3}>
            <Wing side={1} />
          </group>

          {/* Round robe with a gold sash. */}
          <mesh position={[0, -0.6, 0]} scale={[1.12, 1.08, 1]}>
            <sphereGeometry args={[0.58, 32, 24]} />
            <meshStandardMaterial color={COLORS.cream} roughness={0.75} />
          </mesh>
          <mesh position={[0, -0.5, 0.02]} rotation={[Math.PI / 2, 0, 0]} scale={[1.27, 1.15, 1]}>
            <torusGeometry args={[0.52, 0.05, 12, 40]} />
            <meshStandardMaterial color={COLORS.gold} emissive="#7A5A00" emissiveIntensity={0.35} roughness={0.35} />
          </mesh>

          <Arm armRef={leftArmRef} side={-1} />
          <Arm armRef={rightArmRef} side={1} />

          {/* Tiny dangling feet. */}
          <mesh position={[-0.2, -1.22, 0.16]} scale={[1, 0.7, 1.2]}>
            <sphereGeometry args={[0.13, 16, 12]} />
            <meshStandardMaterial color={COLORS.skin} roughness={0.6} />
          </mesh>
          <mesh position={[0.2, -1.22, 0.16]} scale={[1, 0.7, 1.2]}>
            <sphereGeometry args={[0.13, 16, 12]} />
            <meshStandardMaterial color={COLORS.skin} roughness={0.6} />
          </mesh>

          {/* Oversized head. */}
          <group position={[0, 0.5, 0]}>
            <mesh scale={[1, 0.95, 0.96]}>
              <sphereGeometry args={[0.74, 40, 32]} />
              <meshStandardMaterial color={COLORS.skin} roughness={0.55} />
            </mesh>

            {/* Golden curls. */}
            {[
              [0, 0.7, 0.12, 0.26],
              [-0.34, 0.62, 0.1, 0.22],
              [0.34, 0.62, 0.1, 0.22],
              [-0.6, 0.38, 0.0, 0.19],
              [0.6, 0.38, 0.0, 0.19],
              [-0.16, 0.74, 0.26, 0.17],
              [0.2, 0.72, 0.26, 0.17],
            ].map(([x, y, z, radius], index) => (
              <mesh key={index} position={[x, y, z]}>
                <sphereGeometry args={[radius, 18, 14]} />
                <meshStandardMaterial color={COLORS.hair} roughness={0.5} />
              </mesh>
            ))}

            {/* Eyes with highlights. */}
            <mesh position={[-0.26, 0.06, 0.66]} ref={leftEyeRef} scale={[1, 1.25, 0.6]}>
              <sphereGeometry args={[0.095, 18, 14]} />
              <meshStandardMaterial color={COLORS.eye} roughness={0.2} />
            </mesh>
            <mesh position={[0.26, 0.06, 0.66]} ref={rightEyeRef} scale={[1, 1.25, 0.6]}>
              <sphereGeometry args={[0.095, 18, 14]} />
              <meshStandardMaterial color={COLORS.eye} roughness={0.2} />
            </mesh>
            <mesh position={[-0.235, 0.11, 0.71]}>
              <sphereGeometry args={[0.03, 10, 8]} />
              <meshBasicMaterial color="#FFFFFF" />
            </mesh>
            <mesh position={[0.285, 0.11, 0.71]}>
              <sphereGeometry args={[0.03, 10, 8]} />
              <meshBasicMaterial color="#FFFFFF" />
            </mesh>

            {/* Rosy cheeks, nose, and a big happy smile. */}
            <mesh position={[-0.44, -0.12, 0.56]} scale={[1.3, 0.8, 0.45]}>
              <sphereGeometry args={[0.12, 16, 12]} />
              <meshStandardMaterial color={COLORS.blush} roughness={0.8} />
            </mesh>
            <mesh position={[0.44, -0.12, 0.56]} scale={[1.3, 0.8, 0.45]}>
              <sphereGeometry args={[0.12, 16, 12]} />
              <meshStandardMaterial color={COLORS.blush} roughness={0.8} />
            </mesh>
            <mesh position={[0, -0.04, 0.72]}>
              <sphereGeometry args={[0.05, 12, 10]} />
              <meshStandardMaterial color="#F5B58F" roughness={0.6} />
            </mesh>
            <mesh position={[0, -0.16, 0.7]} rotation={[0, 0, Math.PI]}>
              <torusGeometry args={[0.15, 0.024, 10, 20, Math.PI]} />
              <meshStandardMaterial color="#9A4A3A" roughness={0.5} />
            </mesh>
          </group>

          {/* Floating halo. */}
          <mesh position={[0, 1.55, -0.05]} ref={haloRef} rotation={[HALO_TILT, 0, 0]}>
            <torusGeometry args={[0.42, 0.055, 14, 40]} />
            <meshStandardMaterial color={COLORS.gold} emissive="#FFB300" emissiveIntensity={0.6} roughness={0.3} />
          </mesh>
        </group>
      </group>
    </>
  );
}
