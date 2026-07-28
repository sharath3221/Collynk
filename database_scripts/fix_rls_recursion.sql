-- Drop the offending FOR ALL policies that cause infinite recursion on SELECT
DROP POLICY IF EXISTS "Admins can manage members" ON public.project_members;
DROP POLICY IF EXISTS "Admins can manage roles" ON public.project_roles;
DROP POLICY IF EXISTS "Admins can update progress" ON public.project_progress;
DROP POLICY IF EXISTS "Admins can manage tags" ON public.project_tags;
DROP POLICY IF EXISTS "Admins can manage skills" ON public.project_skills;

-- Recreate them as INSERT, UPDATE, DELETE (Since SELECT is already allowed for everyone with USING (true))

-- project_members
CREATE POLICY "Admins can insert members" ON public.project_members FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND creator_id = auth.uid()));
CREATE POLICY "Admins can update members" ON public.project_members FOR UPDATE USING (EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND creator_id = auth.uid()));
CREATE POLICY "Admins can delete members" ON public.project_members FOR DELETE USING (EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND creator_id = auth.uid()));

-- project_roles
CREATE POLICY "Admins can insert roles" ON public.project_roles FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND creator_id = auth.uid()));
CREATE POLICY "Admins can update roles" ON public.project_roles FOR UPDATE USING (EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND creator_id = auth.uid()));
CREATE POLICY "Admins can delete roles" ON public.project_roles FOR DELETE USING (EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND creator_id = auth.uid()));

-- project_progress
CREATE POLICY "Admins can insert progress" ON public.project_progress FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND creator_id = auth.uid()));
CREATE POLICY "Admins can update progress" ON public.project_progress FOR UPDATE USING (EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND creator_id = auth.uid()));
CREATE POLICY "Admins can delete progress" ON public.project_progress FOR DELETE USING (EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND creator_id = auth.uid()));

-- project_tags
CREATE POLICY "Admins can insert tags" ON public.project_tags FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND creator_id = auth.uid()));
CREATE POLICY "Admins can update tags" ON public.project_tags FOR UPDATE USING (EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND creator_id = auth.uid()));
CREATE POLICY "Admins can delete tags" ON public.project_tags FOR DELETE USING (EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND creator_id = auth.uid()));

-- project_skills
CREATE POLICY "Admins can insert skills" ON public.project_skills FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND creator_id = auth.uid()));
CREATE POLICY "Admins can update skills" ON public.project_skills FOR UPDATE USING (EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND creator_id = auth.uid()));
CREATE POLICY "Admins can delete skills" ON public.project_skills FOR DELETE USING (EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND creator_id = auth.uid()));
