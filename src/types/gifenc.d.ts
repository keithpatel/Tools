declare module "gifenc" {
  export interface GifPaletteColor extends Array<number> {}
  export interface GifEncoderOptions {
    auto?: boolean;
    initialCapacity?: number;
  }
  export interface GifFrameOptions {
    palette?: number[][];
    delay?: number;
    repeat?: number;
    first?: boolean;
    transparent?: boolean;
    transparentIndex?: number;
    dispose?: number;
  }
  export interface GifEncoderInstance {
    writeFrame(
      index: Uint8Array | Uint16Array | number[],
      width: number,
      height: number,
      options?: GifFrameOptions
    ): void;
    finish(): void;
    bytes(): Uint8Array;
  }
  export function GIFEncoder(options?: GifEncoderOptions): GifEncoderInstance;
  export function quantize(rgba: Uint8ClampedArray | Uint8Array, maxColors: number): number[][];
  export function applyPalette(rgba: Uint8ClampedArray | Uint8Array, palette: number[][]): Uint8Array;
}
