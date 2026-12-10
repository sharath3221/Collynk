const { createClient } = require('@supabase/supabase-js');

// We use the service role key here to initialize the admin client for backend operations.
// It should NEVER be exposed to the frontend.
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.warn('[WARNING] SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY missing. Gamification APIs will fail.');
}

const supabaseAdmin = supabaseUrl && supabaseKey 
  ? createClient(supabaseUrl, supabaseKey) 
  : null;

/**
 * Express middleware to verify Supabase JWT
 */
const requireAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing or malformed Authorization header' });
    }

    const token = authHeader.split(' ')[1];
    
    if (!supabaseAdmin) {
      return res.status(500).json({ error: 'Backend Supabase client not configured' });
    }

    const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);

    if (error || !user) {
      return res.status(401).json({ error: 'Unauthorized: Invalid token' });
    }

    // Attach user to request object
    req.user = user;
    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    res.status(500).json({ error: 'Internal server error during authentication' });
  }
};

/**
 * Check if an authenticated user has system_admin privileges
 */
const checkIsAdmin = async (user) => {
  if (!user) return false;
  const adminIds = (process.env.ADMIN_USER_IDS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const adminEmails = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  if (adminIds.includes(user.id)) return true;
  if (user.email && adminEmails.includes(user.email.toLowerCase())) return true;

  if (!supabaseAdmin) return false;
  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  return profile?.role === 'system_admin';
};

/**
 * Express middleware requiring system_admin role
 */
const requireAdmin = async (req, res, next) => {
  await requireAuth(req, res, async () => {
    try {
      const isAdmin = await checkIsAdmin(req.user);
      if (!isAdmin) {
        return res.status(403).json({ error: 'Forbidden: System administrator privileges required' });
      }
      req.isAdmin = true;
      next();
    } catch (error) {
      console.error('Admin middleware error:', error);
      res.status(500).json({ error: 'Failed to verify administrator permissions' });
    }
  });
};

module.exports = {
  requireAuth,
  requireAdmin,
  checkIsAdmin,
  supabaseAdmin
};
