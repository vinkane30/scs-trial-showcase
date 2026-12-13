"use client";
import { createContext, useContext } from "react";
import type { Photo, PhotoPair, Video } from "@/lib/types";

type Ctx = { queue: { status: string }[] };
const MediaCtx = createContext<Ctx>({ queue: [] });
export function useMedia() {
  return useContext(MediaCtx);
}
export function MediaProvider(props: {
  trialId: string;
  initialPhotos: Photo[];
  initialPairs: PhotoPair[];
  initialVideos: Video[];
  initialUrls: Record<string, string>;
  children: React.ReactNode;
}) {
  return <MediaCtx.Provider value={{ queue: [] }}>{props.children}</MediaCtx.Provider>;
}
