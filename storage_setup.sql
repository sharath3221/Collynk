-- 1. Create the 'events' bucket if it doesn't exist
INSERT INTO storage.buckets (id, name, public) 
VALUES ('events', 'events', true)
ON CONFLICT (id) DO NOTHING;

-- 2. Create the 'clubs' bucket if it doesn't exist
INSERT INTO storage.buckets (id, name, public) 
VALUES ('clubs', 'clubs', true)
ON CONFLICT (id) DO NOTHING;

-- 3. Set up Storage Policies for the 'events' bucket
-- Allow anyone to read the images
CREATE POLICY "Public Access events" ON storage.objects FOR SELECT USING (bucket_id = 'events');

-- Allow authenticated users to upload images
CREATE POLICY "Auth Upload events" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'events');

-- Allow users to update their own uploads (optional but helpful)
CREATE POLICY "Auth Update events" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'events');

-- 4. Set up Storage Policies for the 'clubs' bucket
CREATE POLICY "Public Access clubs" ON storage.objects FOR SELECT USING (bucket_id = 'clubs');
CREATE POLICY "Auth Upload clubs" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'clubs');
CREATE POLICY "Auth Update clubs" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'clubs');
