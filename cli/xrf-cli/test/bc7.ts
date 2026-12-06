import { expect } from "@jest/globals";

/** Peak signal-to-noise ratio, in decibels, every BC7 encode of the UI test sheet stays above. */
const BC7_MIN_PSNR: number = 47;

/** Root mean square error, in 8-bit steps, every channel of a BC7 encode of the UI test sheet stays below. */
const BC7_MAX_CHANNEL_RMSE: number = 1.75;

/**
 * The quality fields a `dds convert` report gives a written or weighed format.
 */
export interface IEncodedQuality {
  psnr: number;
  channelRmse: Array<number>;
}

/**
 * Property matchers for a BC7 report entry: its quality fields recorded by type, every other field by value.
 *
 * @remarks
 * The BC7 encoder runs whichever SIMD kernel the CPU supports (SSE, AVX2, AVX-512, Neon), and each picks other block
 * modes, so BC7 bytes and their exact error differ between correct runs on different machines. `expectBc7Quality`
 * checks what they must agree on.
 */
export const BC7_QUALITY_MATCHERS = {
  psnr: expect.any(Number),
  channelRmse: expect.any(Array),
};

/**
 * Asserts a BC7 encode of the UI test sheet is as faithful as every supported CPU makes it.
 *
 * @param entry - A BC7 entry of a `dds convert` report.
 */
export function expectBc7Quality(entry: IEncodedQuality): void {
  expect(entry.psnr).toBeGreaterThan(BC7_MIN_PSNR);
  expect(entry.channelRmse).toHaveLength(4);

  for (const rmse of entry.channelRmse) {
    expect(rmse).toBeLessThan(BC7_MAX_CHANNEL_RMSE);
  }
}
