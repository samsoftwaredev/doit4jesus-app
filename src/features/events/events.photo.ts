import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { Platform } from "react-native";

import { supabase } from "@/lib/supabase";

const BUCKET = "event-images";
const MAX_WIDTH = 1600;

/**
 * Lets the host pick a photo and uploads it to their own folder. Returns its public address, or null when they
 * backed out.
 */
export async function pickAndUploadEventPhoto(): Promise<string | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({
    allowsEditing: true,
    aspect: [16, 9],
    mediaTypes: ["images"],
  });
  const asset = picked.assets?.[0];
  if (picked.canceled || !asset) return null;

  // Re-encoding keeps uploads small and drops the location metadata a phone photo carries.
  const context = ImageManipulator.manipulate(asset.uri);
  if (asset.width > MAX_WIDTH) context.resize({ width: MAX_WIDTH });
  const image = await (await context.renderAsync()).saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
  const bytes =
    Platform.OS === "web" ? await (await fetch(image.uri)).arrayBuffer() : await new File(image.uri).arrayBuffer();

  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) throw new Error("Sign in before adding a photo.");
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.jpg`;
  const bucket = supabase.storage.from(BUCKET);
  const { error } = await bucket.upload(path, bytes, { contentType: "image/jpeg" });
  if (error) throw error;
  return bucket.getPublicUrl(path).data.publicUrl;
}
