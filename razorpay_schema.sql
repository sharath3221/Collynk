-- Add price to events table
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS price NUMERIC DEFAULT 0;

-- Add payment fields to event_rsvps table
ALTER TABLE public.event_rsvps ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'completed' CHECK (payment_status IN ('pending', 'completed', 'failed'));
ALTER TABLE public.event_rsvps ADD COLUMN IF NOT EXISTS razorpay_payment_id TEXT;
ALTER TABLE public.event_rsvps ADD COLUMN IF NOT EXISTS razorpay_order_id TEXT;
