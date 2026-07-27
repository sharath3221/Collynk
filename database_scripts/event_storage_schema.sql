-- 1. Create the 'events' bucket
INSERT INTO storage.buckets (id, name, public) 
VALUES ('events', 'events', true)
ON CONFLICT (id) DO NOTHING;

-- 2. Allow authenticated users to insert/upload images
CREATE POLICY "Allow authenticated users to upload event images" 
ON storage.objects FOR INSERT 
TO authenticated 
WITH CHECK ( bucket_id = 'events' );

-- 3. Allow everyone to view/select images
CREATE POLICY "Allow public access to event images" 
ON storage.objects FOR SELECT 
TO public 
USING ( bucket_id = 'events' );

-- 4. Allow users to update their own uploaded images (optional but good practice)
CREATE POLICY "Allow users to update their own uploads"
ON storage.objects FOR UPDATE
TO authenticated
USING ( bucket_id = 'events' AND auth.uid() = owner )
WITH CHECK ( bucket_id = 'events' AND auth.uid() = owner );

-- 5. Allow users to delete their own uploaded images (optional)
CREATE POLICY "Allow users to delete their own uploads"
ON storage.objects FOR DELETE
TO authenticated
USING ( bucket_id = 'events' AND auth.uid() = owner );
