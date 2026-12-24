"use client";

import { useMutation } from "convex/react";
import { Image as ImageIcon, Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import type { Id } from "@/convex/_generated/dataModel";
import type { ImagePresetId } from "@/lib/image-config";

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api } from "@/convex/_generated/api";
import { IMAGE_SIZE_PRESETS } from "@/lib/image-config";

export type AdminManagedUser = {
  _id: Id<"userProfiles">;
  name: string;
  email: string;
  role: "admin" | "user";
  isActive: boolean;
  canUploadBlogs?: boolean;
  canShareBlogs?: boolean;
  permissions: {
    canUploadBlogs: boolean;
    canShareBlogs: boolean;
  };
  imageSettings: {
    maxImageUploadSizeBytes: number;
    imagePreset: ImagePresetId;
    maxImageWidth: number;
    maxImageHeight: number;
    avifQuality: number;
  };
};

type UserSettingsEditorProps = {
  user: AdminManagedUser;
  onClose: () => void;
};

export function UserSettingsEditor({ user, onClose }: UserSettingsEditorProps) {
  const updateUserPermissions = useMutation(
    api.users.adminUpdateUserPermissions,
  );
  const [isPending, startTransition] = useTransition();

  const [imagePreset, setImagePreset] = useState<ImagePresetId>(
    user.imageSettings.imagePreset,
  );
  const [maxUploadMb, setMaxUploadMb] = useState(
    String(
      Math.round(
        (user.imageSettings.maxImageUploadSizeBytes / (1024 * 1024)) * 100,
      ) / 100,
    ),
  );
  const [maxImageWidth, setMaxImageWidth] = useState(
    String(user.imageSettings.maxImageWidth),
  );
  const [maxImageHeight, setMaxImageHeight] = useState(
    String(user.imageSettings.maxImageHeight),
  );
  const [avifQuality, setAvifQuality] = useState(
    String(user.imageSettings.avifQuality),
  );

  function applyPreset(presetId: ImagePresetId) {
    const preset = IMAGE_SIZE_PRESETS[presetId];
    setImagePreset(presetId);
    setMaxImageWidth(String(preset.maxWidth));
    setMaxImageHeight(String(preset.maxHeight));
    setAvifQuality(String(preset.avifQuality));
  }

  function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedMb = Number(maxUploadMb);
    if (!Number.isFinite(parsedMb) || parsedMb < 0.1 || parsedMb > 50) {
      toast.error("Maximum upload size must be between 0.1 MB and 50 MB.");
      return;
    }

    startTransition(async () => {
      try {
        await updateUserPermissions({
          profileId: user._id,
          role: user.role,
          canUploadBlogs: true,
          canShareBlogs: true,
          isActive: user.isActive,
          maxImageUploadSizeBytes: Math.round(parsedMb * 1024 * 1024),
          imagePreset,
          maxImageWidth: Number(maxImageWidth),
          maxImageHeight: Number(maxImageHeight),
          avifQuality: Number(avifQuality),
        });
        toast.success(`Saved AVIF image limits for ${user.name}`);
        onClose();
      }
      catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "Failed to save image settings.",
        );
      }
    });
  }

  return (
    <form
      onSubmit={handleSave}
      className="space-y-4 rounded-lg border bg-muted/30 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold">
            AVIF Image Limit Settings for
            {" "}
            {user.name}
          </p>
          <p className="text-xs text-muted-foreground">
            Any image format is accepted and automatically converted to AVIF on
            the backend. If it exceeds the limit below, it is progressively
            compressed to fit.
          </p>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          Close
        </Button>
      </div>

      <div className="space-y-2">
        <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground uppercase">
          <ImageIcon className="size-3.5 text-primary" />
          AVIF Size Preset
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          {(Object.keys(IMAGE_SIZE_PRESETS) as Array<ImagePresetId>).map(
            (presetId) => {
              const preset = IMAGE_SIZE_PRESETS[presetId];
              const selected = imagePreset === presetId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  className={
                    selected
                      ? "rounded-lg border-2 border-primary bg-primary/5 p-3 text-left"
                      : "rounded-lg border bg-background p-3 text-left hover:bg-muted/50"
                  }
                >
                  <p className="text-sm font-semibold">{preset.label}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {preset.maxWidth}
                    ×
                    {preset.maxHeight}
                    px · AVIF Q
                    {preset.avifQuality}
                  </p>
                </button>
              );
            },
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field>
          <FieldLabel>Max AVIF Size (MB)</FieldLabel>
          <Input
            type="number"
            min={0.1}
            max={50}
            step={0.1}
            value={maxUploadMb}
            onChange={e => setMaxUploadMb(e.target.value)}
            required
          />
        </Field>
        <Field>
          <FieldLabel>Max Width (px)</FieldLabel>
          <Input
            type="number"
            min={200}
            max={4096}
            value={maxImageWidth}
            onChange={e => setMaxImageWidth(e.target.value)}
            required
          />
        </Field>
        <Field>
          <FieldLabel>Max Height (px)</FieldLabel>
          <Input
            type="number"
            min={200}
            max={4096}
            value={maxImageHeight}
            onChange={e => setMaxImageHeight(e.target.value)}
            required
          />
        </Field>
        <Field>
          <FieldLabel>AVIF Quality (35–95)</FieldLabel>
          <Input
            type="number"
            min={35}
            max={95}
            value={avifQuality}
            onChange={e => setAvifQuality(e.target.value)}
            required
          />
        </Field>
      </div>

      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={isPending}>
          {isPending
            ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Saving...
                </>
              )
            : (
                "Save Image Limits"
              )}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
