'use server'

import { redirect } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase'
import { requireStaff } from '@/lib/auth'
import { canManageClients } from '@/lib/permissions'
import { checkPhone } from '@/lib/validation'

// US-05: Client companies CRUD
// FR-PRJ-16: Optional company contact phone

function fail(path: string, message: string): never {
  redirect(
    `${path}?error=${encodeURIComponent(message)}`
  )
}

function readClientForm(
  formData: FormData,
  backTo: string
) {
  const companyName = String(
    formData.get('company_name') ?? ''
  ).trim()

  const contactEmail = String(
    formData.get('contact_email') ?? ''
  ).trim()

  const rawPhone = String(
    formData.get('contact_phone') ?? ''
  ).trim()

  if (!companyName) {
    fail(backTo, 'Enter a company name')
  }

  if (companyName.length > 200) {
    fail(backTo, 'Keep the company name under 200 characters')
  }

  if (
    contactEmail &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)
  ) {
    fail(backTo, 'Enter a valid contact email')
  }

  let contactPhone: string | null = null

  if (rawPhone) {
    const result = checkPhone(rawPhone)

    if (!result.ok) {
      fail(backTo, result.error)
    }

    contactPhone = result.phone
  }

  return {
    company_name: companyName,
    contact_email: contactEmail || null,
    contact_phone: contactPhone,
  }
}

// CREATE CLIENT COMPANY

export async function createClient(formData: FormData) {
  const { membership } = await requireStaff()

  if (!canManageClients(membership.role)) {
    redirect('/clients')
  }

  const supabase = await createServerSupabase()
  const values = readClientForm(formData, '/clients/new')

  const { data, error } = await supabase
    .from('client_companies')
    .insert({
      ...values,
      org_id: membership.orgId,
      is_archived: false,
    })
    .select('id')
    .single()

  if (error || !data) {
    fail('/clients/new', 'Could not create the client company')
  }

  redirect(
    `/clients?saved=${encodeURIComponent('Client company created')}`
  )
}

// UPDATE CLIENT COMPANY

export async function updateClient(formData: FormData) {
  const { membership } = await requireStaff()

  if (!canManageClients(membership.role)) {
    redirect('/clients')
  }

  const id = String(formData.get('id') ?? '')
  const backTo = `/clients/${id}/edit`

  const supabase = await createServerSupabase()

  const { data: existing } = await supabase
    .from('client_companies')
    .select('id')
    .eq('id', id)
    .eq('org_id', membership.orgId)
    .eq('is_archived', false)
    .maybeSingle()

  if (!existing) {
    fail('/clients', 'Client company not found')
  }

  const values = readClientForm(formData, backTo)

  const { data, error } = await supabase
    .from('client_companies')
    .update(values)
    .eq('id', id)
    .eq('org_id', membership.orgId)
    .eq('is_archived', false)
    .select('id')
    .maybeSingle()

  if (error || !data) {
    fail(backTo, 'Could not update the client company')
  }

  redirect(
    `/clients/${id}?saved=${encodeURIComponent('Client company updated')}`
  )
}

// ARCHIVE CLIENT COMPANY

export async function archiveClient(formData: FormData) {
  const { membership } = await requireStaff()

  if (!canManageClients(membership.role)) {
    redirect('/clients')
  }

  const id = String(formData.get('id') ?? '')

  if (formData.get('confirm_archive') !== 'yes') {
    fail(`/clients/${id}/edit`, 'Confirm the archive action')
  }

  const supabase = await createServerSupabase()

  const { data, error } = await supabase
    .from('client_companies')
    .update({ is_archived: true })
    .eq('id', id)
    .eq('org_id', membership.orgId)
    .eq('is_archived', false)
    .select('id')
    .maybeSingle()

  if (error || !data) {
    fail(`/clients/${id}/edit`, 'Could not archive the client company')
  }

  redirect(
    `/clients?saved=${encodeURIComponent('Client company archived')}`
  )
}