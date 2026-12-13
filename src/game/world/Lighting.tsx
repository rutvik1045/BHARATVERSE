import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { Color } from 'three';

import { resolvedShadows, useSettingsStore } from '../../store/useSettingsStore';
import { lightingFor } from './lighting';

interface Props {
  zoneId: string;
}

export function Lighting({ zoneId }: Props): React.JSX.Element {
  const preset = lightingFor(zoneId);
  const shadowSetting = useSettingsStore((state) => resolvedShadows(state));
  const gl = useThree((state) => state.gl);

  useEffect(() => {
    gl.toneMappingExposure = preset.exposure;
  }, [gl, preset.exposure]);

  const shadowMapSize = shadowSetting === 'high' ? 2048 : 1024;

  return (
    <>
      <color attach="background" args={[preset.sky]} />
      <fog attach="fog" args={[preset.fog, preset.fogNear, preset.fogFar]} />
      <hemisphereLight
        args={[new Color(preset.hemiSky), new Color(preset.hemiGround), preset.hemiIntensity]}
      />
      <ambientLight intensity={preset.ambientIntensity} />
      <directionalLight
        color={preset.sunColor}
        intensity={preset.sunIntensity}
        position={preset.sunPosition}
        castShadow={shadowSetting !== 'off'}
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-camera-left={-45}
        shadow-camera-right={45}
        shadow-camera-top={45}
        shadow-camera-bottom={-45}
        shadow-camera-near={1}
        shadow-camera-far={140}
        shadow-bias={-0.0006}
      />
      {shadowSetting === 'off' && (
        <directionalLight color={preset.sunColor} intensity={0.35} position={[0, -1, 0]} />
      )}
    </>
  );
}
