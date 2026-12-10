import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { getPopupImageUrl } from '@/lib/popupImages';

// A pop-up is shown once each time the app is opened, for as long as the admin keeps it switched on.
const seenKey = (id: string) => `popup_seen:${id}`;
function wasSeen(id: string) {
  try {
    return sessionStorage.getItem(seenKey(id)) === '1';
  } catch {
    return false;
  }
}
function markSeen(id: string) {
  try {
    sessionStorage.setItem(seenKey(id), '1');
  } catch {
    // ignore
  }
}

export function AnnouncementPopup({ enabled = true }: { enabled?: boolean }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  const { data: popup } = useQuery({
    queryKey: ['active-popup', user?.id],
    enabled: !!user?.id,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('popup_announcements')
        .select('id, title, message, image_url')
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return { ...data, imageSrc: await getPopupImageUrl(data.image_url) };
    },
  });

  useEffect(() => {
    if (enabled && popup && !wasSeen(popup.id)) setOpen(true);
  }, [enabled, popup]);

  if (!popup) return null;

  const close = () => {
    markSeen(popup.id);
    setOpen(false);
  };

  return (
    <Dialog open={open && enabled} onOpenChange={(next) => (next ? setOpen(true) : close())}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-3xl p-0 overflow-hidden gap-0">
        {popup.imageSrc && (
          <img
            src={popup.imageSrc}
            alt={popup.title || 'Announcement'}
            className="w-full object-contain bg-muted"
            style={{ maxHeight: '60vh' }}
          />
        )}
        <div className="p-5 space-y-3 text-center">
          {popup.title ? (
            <DialogTitle className="text-lg font-bold text-foreground">{popup.title}</DialogTitle>
          ) : (
            <DialogTitle className="sr-only">Announcement</DialogTitle>
          )}
          {popup.message ? (
            <DialogDescription className="text-sm text-foreground/80 whitespace-pre-line">
              {popup.message}
            </DialogDescription>
          ) : (
            <DialogDescription className="sr-only">Announcement</DialogDescription>
          )}
          <Button className="w-full rounded-2xl" onClick={close}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
