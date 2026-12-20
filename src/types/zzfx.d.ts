declare module 'zzfx' {
  export type ZzfxParams = Array<number | undefined>;

  export interface ZzfxApi {
    volume: number;
    sampleRate: number;
    x?: AudioContext;
    play: (...parameters: ZzfxParams) => AudioBufferSourceNode | undefined;
    playSamples: (
      sampleChannels: number[][],
      volumeScale?: number,
      rate?: number,
      pan?: number,
      loop?: boolean
    ) => AudioBufferSourceNode | undefined;
    buildSamples: (...parameters: ZzfxParams) => number[];
  }

  export const ZZFX: ZzfxApi;
  export function zzfx(...parameters: ZzfxParams): AudioBufferSourceNode | undefined;
}
