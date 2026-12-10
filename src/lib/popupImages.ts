import { supabase } from '@/integrations/supabase/client';

export const POPUP_IMAGE_BUCKET = 'popup-images';

/** Pop-up images are private files, so they are shown through a short-lived link. */
export async function getPopupImageUrl(path: string | null): Promise<string | null> {
  if (!path) return null;
  const { data, error } = await supabase.storage.from(POPUP_IMAGE_BUCKET).createSignedUrl(path, 60 * 60);
  if (error) {
    console.error('[popup] image link error:', error);
    return null;
  }
  return data.signedUrl;
}
