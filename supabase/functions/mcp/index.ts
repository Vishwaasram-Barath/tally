// Claude custom connector. Every query runs as the signed-in user, so row-level security applies.
import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { createMcpHandler } from '@modelcontextprotocol/server'
import { pipeline } from '@supabase/middleware'
import { withOAuthProtectedResource, withSupabase } from '@supabase/server'
import { nibbledgerServer } from './tools.ts'

Deno.serve(
  pipeline([withOAuthProtectedResource(), withSupabase({ auth: 'user' })], async (req, { supabase }) => {
    const handler = createMcpHandler(() => nibbledgerServer(supabase), { onerror: (e: unknown) => console.error(e) })
    return handler.fetch(req)
  }),
)
