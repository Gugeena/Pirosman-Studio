// Which file extensions each export format can be saved as. Mirrors
// RenderSettings::validate in crates/pirosman-core/src/render.rs. Import-free so
// `npm test` can run it directly.
import type { AudioCodec, VideoCodec } from "./api";

const VIDEO: Record<Exclude<VideoCodec, "none">, string[]> = {
  h264: ["mp4", "mov", "mkv"], hevc: ["mp4", "mov", "mkv"], av1: ["mp4", "mkv"], mpeg4: ["mp4", "mkv", "avi"],
  prores: ["mov"], dnxhr: ["mov", "mxf"], png: ["png"],
};

export function extensionsFor(video: VideoCodec, audio: AudioCodec): string[] {
  if (video === "none") return [audio === "pcm" ? "wav" : audio === "flac" ? "flac" : "m4a"];
  if (audio === "flac") return VIDEO[video].filter((x) => x === "mp4" || x === "mkv");
  if (audio === "pcm") return VIDEO[video].filter((x) => x !== "mp4");
  return VIDEO[video];
}

/** `output`, with its extension replaced only if the chosen codecs cannot use it. */
export function fitOutput(output: string, video: VideoCodec, audio: AudioCodec): string {
  const ok = extensionsFor(video, audio);
  if (!ok.length || ok.some((x) => output.toLowerCase().endsWith("." + x))) return output;
  return output.replace(/\.[A-Za-z0-9]+$/, "") + "." + ok[0];
}
