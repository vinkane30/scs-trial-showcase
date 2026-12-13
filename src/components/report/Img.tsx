import type { Photo } from "@/lib/types";

function widthAt(p: Photo, longEdge: number) {
  const scale = Math.min(1, longEdge / Math.max(p.width, p.height));
  return Math.round(p.width * scale);
}

export function srcSet(p: Photo, urls: Record<string, string>) {
  const parts: string[] = [];
  if (urls[p.path_sm]) parts.push(`${urls[p.path_sm]} ${widthAt(p, 640)}w`);
  if (urls[p.path_md]) parts.push(`${urls[p.path_md]} ${widthAt(p, 1280)}w`);
  if (urls[p.path_full]) parts.push(`${urls[p.path_full]} ${p.width}w`);
  return parts.join(", ");
}

/** Responsive photo from our three pre-made sizes. No server-side image processing needed. */
export default function Img({
  photo,
  urls,
  sizes,
  className,
  priority = false,
  alt,
}: {
  photo: Photo;
  urls: Record<string, string>;
  sizes: string;
  className?: string;
  priority?: boolean;
  alt?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={urls[photo.path_md] ?? urls[photo.path_sm]}
      srcSet={srcSet(photo, urls)}
      sizes={sizes}
      width={photo.width}
      height={photo.height}
      alt={alt ?? photo.caption ?? ""}
      loading={priority ? "eager" : "lazy"}
      decoding={priority ? "sync" : "async"}
      fetchPriority={priority ? "high" : "auto"}
      className={className}
    />
  );
}
