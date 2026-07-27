-- 1. Create Posts table
CREATE TABLE IF NOT EXISTS public.posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  image_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Create Post Likes table
CREATE TABLE IF NOT EXISTS public.post_likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(post_id, user_id)
);

-- 3. Enable RLS
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_likes ENABLE ROW LEVEL SECURITY;

-- 4. Posts Policies (Globally visible)
DROP POLICY IF EXISTS "Anyone can view posts" ON public.posts;
CREATE POLICY "Anyone can view posts" 
  ON public.posts FOR SELECT 
  TO authenticated 
  USING (true);

DROP POLICY IF EXISTS "Users can create posts" ON public.posts;
CREATE POLICY "Users can create posts" 
  ON public.posts FOR INSERT 
  TO authenticated 
  WITH CHECK (author_id = auth.uid());

DROP POLICY IF EXISTS "Users can delete their own posts" ON public.posts;
CREATE POLICY "Users can delete their own posts" 
  ON public.posts FOR DELETE 
  TO authenticated 
  USING (author_id = auth.uid());

-- 5. Post Likes Policies
DROP POLICY IF EXISTS "Anyone can view likes" ON public.post_likes;
CREATE POLICY "Anyone can view likes" 
  ON public.post_likes FOR SELECT 
  TO authenticated 
  USING (true);

DROP POLICY IF EXISTS "Users can like posts" ON public.post_likes;
CREATE POLICY "Users can like posts" 
  ON public.post_likes FOR INSERT 
  TO authenticated 
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can unlike posts" ON public.post_likes;
CREATE POLICY "Users can unlike posts" 
  ON public.post_likes FOR DELETE 
  TO authenticated 
  USING (user_id = auth.uid());

-- 6. Storage Bucket for Post Images
INSERT INTO storage.buckets (id, name, public) 
VALUES ('posts', 'posts', true)
ON CONFLICT (id) DO NOTHING;

-- 7. Storage Policies for Posts bucket
DROP POLICY IF EXISTS "Allow authenticated users to upload post images" ON storage.objects;
CREATE POLICY "Allow authenticated users to upload post images" 
ON storage.objects FOR INSERT 
TO authenticated 
WITH CHECK ( bucket_id = 'posts' );

DROP POLICY IF EXISTS "Allow public access to post images" ON storage.objects;
CREATE POLICY "Allow public access to post images" 
ON storage.objects FOR SELECT 
TO public 
USING ( bucket_id = 'posts' );
