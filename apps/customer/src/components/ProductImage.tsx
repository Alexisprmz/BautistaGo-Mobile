import React, { useState, useEffect } from "react";
import { Image, Text, type ImageStyle, type StyleProp, type TextStyle } from "react-native";
import { DEFAULT_API_HOST } from "@bautistago/api-client";

interface ProductImageProps {
  imageUrl?: string | null;
  fallbackEmoji: string;
  imageStyle: StyleProp<ImageStyle>;
  emojiStyle: StyleProp<TextStyle>;
}

/**
 * Resuelve la URL de imagen del producto (absoluta o relativa al backend)
 * y muestra un emoji de respaldo si no hay imagen o falla la carga.
 */
export function resolveProductImageUrl(imageUrl?: string | null): string | null {
  const trimmed = imageUrl?.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:")
  ) {
    return trimmed;
  }
  return trimmed.startsWith("/") ? `${DEFAULT_API_HOST}${trimmed}` : `${DEFAULT_API_HOST}/${trimmed}`;
}

export function ProductImage({ imageUrl, fallbackEmoji, imageStyle, emojiStyle }: ProductImageProps) {
  const [failed, setFailed] = useState(false);
  const resolvedUri = resolveProductImageUrl(imageUrl);

  useEffect(() => {
    setFailed(false);
  }, [resolvedUri]);

  if (resolvedUri && !failed) {
    return (
      <Image
        source={{ uri: resolvedUri }}
        style={imageStyle}
        resizeMode="cover"
        onError={() => setFailed(true)}
      />
    );
  }

  return <Text style={emojiStyle}>{fallbackEmoji}</Text>;
}
