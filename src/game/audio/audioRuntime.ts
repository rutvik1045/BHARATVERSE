// The only place that talks to a backend. Tests instantiate this class with the
// silent backend; the browser uses the Web Audio backend. All decisions come
// from `planAudio`, so behaviour is identical in tests and in the game.
import { planAudio, initialPlannerState, BED_FADE_SEC, MUSIC_FADE_IN_SEC, MUSIC_FADE_OUT_SEC, bedForZone, type AudioPlan } from './audioPlan';
import { busTargets, type MixerSettings } from './mixerMath';
import type { AudioBackend } from './synthBackend';

export class AudioRuntime {
  private planner = initialPlannerState();
  private mixer: MixerSettings;
  private bed: string | null = null;
  private music: string | null = null;
  private duck: string | null = null;
  lastPlan: AudioPlan | null = null;

  constructor(
    readonly backend: AudioBackend,
    mixer: MixerSettings,
  ) {
    this.mixer = mixer;
    backend.setBusGains(busTargets(mixer, null), 0.1);
  }

  get plannedState() {
    return this.planner;
  }

  setMixer(mixer: MixerSettings): void {
    this.mixer = mixer;
    this.backend.setBusGains(busTargets(mixer, this.planner.duck), 0.15);
  }

  tick(dtSeconds: number, snapshot: Parameters<typeof planAudio>[1]): AudioPlan {
    const { state, plan } = planAudio(this.planner, snapshot, dtSeconds);
    this.planner = state;

    if (plan.duck !== this.duck) {
      this.duck = plan.duck;
      this.backend.setBusGains(busTargets(this.mixer, plan.duck), 0.25);
    }
    if (plan.bed !== this.bed) {
      this.bed = plan.bed;
      this.backend.setBed(plan.bed, BED_FADE_SEC);
    }
    if (plan.music !== this.music) {
      this.music = plan.music;
      this.backend.setMusic(plan.music, MUSIC_FADE_IN_SEC, MUSIC_FADE_OUT_SEC);
    }
    for (const cue of plan.cues) this.backend.playCue(cue.cue, cue);

    this.lastPlan = plan;
    return plan;
  }

  resetScene(): void {
    this.bed = null;
    this.music = null;
    this.duck = null;
    this.backend.setBed(null, 0.2);
    this.backend.setMusic(null, 0, 0.2);
  }

  dispose(): void {
    this.backend.dispose();
  }
}

/** Zone → bed, re-exported so the HUD/overlay can label what is playing. */
export { bedForZone };
