-- ==============================================================================
-- CAMPUS CONNECT - FEEDBACK & RATINGS TRIGGER
-- ==============================================================================
-- This script creates a secure database trigger that automatically increments
-- a user's total_likes or total_dislikes whenever a feedback row is inserted.
-- This prevents users from trying to update other users' profiles directly (which
-- is blocked by Row Level Security).

-- 1. Create the function that will run when feedback is inserted
CREATE OR REPLACE FUNCTION update_profile_feedback_counts()
RETURNS TRIGGER AS $$
BEGIN
  -- If the rating is 5 (UP), increment total_likes on the target user
  IF NEW.rating = 5 THEN
    UPDATE profiles
    SET total_likes = COALESCE(total_likes, 0) + 1
    WHERE id = NEW.target_id;
    
  -- If the rating is 1 (DOWN), increment total_dislikes on the target user
  ELSIF NEW.rating = 1 THEN
    UPDATE profiles
    SET total_dislikes = COALESCE(total_dislikes, 0) + 1
    WHERE id = NEW.target_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Drop the trigger if it already exists so this script is idempotent
DROP TRIGGER IF EXISTS on_feedback_inserted ON feedback;

-- 3. Create the trigger to fire AFTER an insert on the feedback table
CREATE TRIGGER on_feedback_inserted
AFTER INSERT ON feedback
FOR EACH ROW
EXECUTE FUNCTION update_profile_feedback_counts();
