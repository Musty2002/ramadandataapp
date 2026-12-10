CREATE POLICY "Signed-in users view popup images" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'popup-images');