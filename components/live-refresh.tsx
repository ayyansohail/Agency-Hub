'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase-browser'

/**
 * Keeps a project's message thread live (US-18).
 *
 * Listens for new messages on one project through Supabase Realtime and
 * re-renders the page when one arrives, so nobody has to press refresh.
 * If Realtime can't connect, it falls back to checking every 5 seconds.
 *
 * Safe for clients: Realtime only sends a change to someone whose RLS
 * lets them read that row, so a client is never told about an internal
 * note. The refresh then re-reads the thread through the same RLS.
 *
 * Needs migration 011_realtime.sql (adds messages to Realtime).
 * Renders nothing. Connection status is logged to the browser console
 * as "[live messages] ...".
 */
export function LiveRefresh({ projectId }: { projectId: string }) {
  const router = useRouter()

  useEffect(() => {
    const supabase = createClient()
    let active = true
    let poll: ReturnType<typeof setInterval> | null = null

    const startPolling = () => {
      if (poll || !active) return
      poll = setInterval(() => router.refresh(), 5000)
    }

    // A fresh topic name each time. supabase.channel() hands back an
    // existing channel with the same name, and React runs this effect
    // twice in development: the second run would get the channel the
    // first run's cleanup is removing, and hear nothing.
    const topic = `messages:${projectId}:${Math.random().toString(36).slice(2)}`

    const channel = supabase.channel(topic).on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `project_id=eq.${projectId}`,
      },
      () => {
        if (active) router.refresh()
      }
    )

    // Hand Realtime the signed-in user's token first, so RLS knows who is
    // listening; without it the channel would be treated as signed out.
    supabase.realtime
      .setAuth()
      .catch(() => {})
      .then(() => {
        if (!active) return
        channel.subscribe((status, err) => {
          if (!active) return
          console.info('[live messages]', status, err?.message ?? '')
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') startPolling()
        })
      })

    return () => {
      active = false
      if (poll) clearInterval(poll)
      supabase.removeChannel(channel)
    }
  }, [projectId, router])

  return null
}
