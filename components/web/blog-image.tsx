import Image from "next/image";

import {
  FALLBACK_BLOG_IMAGE,
  RESPONSIVE_IMAGE_SIZES,
} from "@/lib/image-config";
import { cn } from "@/lib/utils";

type BlogImageProps = {
  src?: string | null;
  alt: string;
  variant?: "card" | "hero";
  priority?: boolean;
  className?: string;
};

export function BlogImage({
  src,
  alt,
  variant = "card",
  priority = false,
  className,
}: BlogImageProps) {
  const sizes
    = variant === "hero"
      ? RESPONSIVE_IMAGE_SIZES.articleHero
      : RESPONSIVE_IMAGE_SIZES.card;

  return (
    <Image
      src={src ?? FALLBACK_BLOG_IMAGE}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      loading={priority ? undefined : "lazy"}
      quality={80}
      className={cn("object-cover", className)}
    />
  );
}
