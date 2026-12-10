import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ImagePlus, Loader2, MessageSquare, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { getPopupImageUrl, POPUP_IMAGE_BUCKET } from '@/lib/popupImages';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export default function AdminPopups() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const { data: popups, isLoading } = useQuery({
    queryKey: ['admin-popups'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('popup_announcements')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return Promise.all(data.map(async (row) => ({ ...row, imageSrc: await getPopupImageUrl(row.image_url) })));
    },
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-popups'] });
    queryClient.invalidateQueries({ queryKey: ['active-popup'] });
  };

  const pickImage = (file: File | null) => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    if (!file) {
      setImage(null);
      setImagePreview(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (!file.type.startsWith('image/')) {
      toast.error('Please choose an image file');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error('Image is too large. The limit is 5 MB.');
      return;
    }
    setImage(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const createPopup = useMutation({
    mutationFn: async () => {
      let imagePath: string | null = null;
      if (image) {
        const extension = (image.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
        imagePath = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${extension || 'jpg'}`;
        const { error: uploadError } = await supabase.storage
          .from(POPUP_IMAGE_BUCKET)
          .upload(imagePath, image, { contentType: image.type });
        if (uploadError) throw uploadError;
      }
      const { error } = await supabase.from('popup_announcements').insert({
        title: title.trim() || null,
        message: message.trim() || null,
        image_url: imagePath,
        is_active: true,
        created_by: user?.id ?? null,
      });
      if (error) {
        if (imagePath) await supabase.storage.from(POPUP_IMAGE_BUCKET).remove([imagePath]);
        throw error;
      }
    },
    onSuccess: () => {
      toast.success('Pop-up is now showing to users');
      setTitle('');
      setMessage('');
      pickImage(null);
      refresh();
    },
    onError: (error) => {
      console.error('Create pop-up error:', error);
      toast.error('Could not save the pop-up');
    },
  });

  const toggleActive = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const { error } = await supabase.from('popup_announcements').update({ is_active: isActive }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: () => toast.error('Could not update the pop-up'),
  });

  const deletePopup = useMutation({
    mutationFn: async ({ id, imagePath }: { id: string; imagePath: string | null }) => {
      const { error } = await supabase.from('popup_announcements').delete().eq('id', id);
      if (error) throw error;
      if (imagePath) await supabase.storage.from(POPUP_IMAGE_BUCKET).remove([imagePath]);
    },
    onSuccess: () => {
      toast.success('Pop-up deleted');
      refresh();
    },
    onError: () => toast.error('Could not delete the pop-up'),
  });

  const canSave = (message.trim().length > 0 || !!image) && !createPopup.isPending;
  const newestActiveId = popups?.find((p) => p.is_active)?.id;

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Pop-up Messages</h1>
          <p className="text-muted-foreground">
            Show a message or an image in the middle of the screen when users open the app.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5" /> New pop-up
              </CardTitle>
              <CardDescription>Write a message, add an image, or both.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="popup-title">Title (optional)</Label>
                <Input
                  id="popup-title"
                  value={title}
                  maxLength={80}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ramadan promo"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="popup-message">Message</Label>
                <Textarea
                  id="popup-message"
                  value={message}
                  maxLength={600}
                  rows={4}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="What should users know?"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="popup-image">Image (optional)</Label>
                <input
                  id="popup-image"
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => pickImage(e.target.files?.[0] ?? null)}
                />
                {imagePreview ? (
                  <div className="relative rounded-xl border overflow-hidden bg-muted">
                    <img src={imagePreview} alt="Selected" className="w-full max-h-64 object-contain" />
                    <Button
                      type="button"
                      size="icon"
                      variant="secondary"
                      className="absolute top-2 right-2 h-8 w-8"
                      onClick={() => pickImage(null)}
                      aria-label="Remove image"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <Button type="button" variant="outline" className="w-full" onClick={() => fileInputRef.current?.click()}>
                    <ImagePlus className="h-4 w-4 mr-2" /> Choose image
                  </Button>
                )}
              </div>
              <Button className="w-full" disabled={!canSave} onClick={() => createPopup.mutate()}>
                {createPopup.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                Show to users
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Your pop-ups</CardTitle>
              <CardDescription>Users see the newest one that is switched on.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {isLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : !popups?.length ? (
                <p className="text-sm text-muted-foreground py-8 text-center">No pop-ups yet.</p>
              ) : (
                popups.map((popup) => (
                  <div key={popup.id} className="flex gap-3 rounded-xl border p-3">
                    {popup.imageSrc ? (
                      <img src={popup.imageSrc} alt="" className="h-16 w-16 rounded-lg object-cover bg-muted flex-shrink-0" />
                    ) : (
                      <div className="h-16 w-16 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                        <MessageSquare className="h-5 w-5 text-muted-foreground" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium truncate">{popup.title || (popup.message ? 'Message' : 'Image')}</p>
                        {popup.id === newestActiveId && <Badge>Showing now</Badge>}
                      </div>
                      {popup.message && <p className="text-sm text-muted-foreground line-clamp-2">{popup.message}</p>}
                      <p className="text-xs text-muted-foreground mt-1">
                        {format(new Date(popup.created_at), 'MMM d, yyyy h:mm a')}
                      </p>
                    </div>
                    <div className="flex flex-col items-end justify-between gap-2">
                      <Switch
                        checked={popup.is_active}
                        onCheckedChange={(checked) => toggleActive.mutate({ id: popup.id, isActive: checked })}
                        aria-label={`Show "${popup.title || 'pop-up'}" to users`}
                      />
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => deletePopup.mutate({ id: popup.id, imagePath: popup.image_url })}
                        aria-label="Delete pop-up"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminLayout>
  );
}
