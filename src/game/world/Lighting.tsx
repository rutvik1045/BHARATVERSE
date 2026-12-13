import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { Color } from 'three';

import { useSettingsStore } from '../../store/useSettingsStore';
import { profileFor, tierFromSettings } from '../perf/quality';
import { lightingFor } from './lighting';

interface Props {
  zoneId: string;
}

export function Lighting({ zoneId }: Props): React.JSX.Element {
  const preset = lightingFor(zoneId);
  const tier = useSettingsStore(tierFromSettings);
  const profile = profileFor(tier);
  const shadowSetting = useSettingsStore((state) => state.shadows);
  const gl = useThree((state) => state.gl);

  useEffect(() => {
    gl.toneMappingExposure = preset.exposure;
  }, [gl, preset.exposure]);

  const shadowsOn = shadowSetting !== 'off' && profile.shadows !== 'off';
  const shadowMapSize = profile.shadowMapSize;

  return (
    <>
      <color attach="background" args={[preset.sky]} />
      <fog
        attach="fog"
        args={[preset.fog, preset.fogNear, preset.fogFar * profile.fogScale]}
      />
      <hemisphereLight
        args={[new Color(preset.hemiSky), new Color(preset.hemiGround), preset.hemiIntensity]}
      />
      <ambientLight intensity={preset.ambientIntensity} />
      <directionalLight
        color={preset.sunColor}
        intensity={preset.sunIntensity}
        position={preset.sunPosition}
        castShadow={shadowsOn}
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
      {!shadowsOn && (
        <directionalLight color={preset.sunColor} intensity={0.35} position={[0, -1, 0]} />
      )}
    </>
  );
}
