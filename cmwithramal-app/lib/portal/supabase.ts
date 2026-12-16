interface SupabaseConfig {
  url: string;
  serviceKey: string;
}

function getSupabaseConfig(): SupabaseConfig {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local."
    );
  }

  return { url, serviceKey };
}

function buildHeaders(serviceKey: string, extra?: HeadersInit): HeadersInit {
  return {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

export async function supabaseRpc<T>(
  fnName: string,
  params: Record<string, unknown>
): Promise<T> {
  const { url, serviceKey } = getSupabaseConfig();
  const res = await fetch(`${url}/rest/v1/rpc/${fnName}`, {
    method: "POST",
    headers: buildHeaders(serviceKey),
    body: JSON.stringify(params),
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase RPC (${fnName}) failed: ${res.status} ${text}`);
  }

  return (await res.json()) as T;
}

export async function supabaseSelect<T>(
  table: string,
  queryString: string
): Promise<T[]> {
  const { url, serviceKey } = getSupabaseConfig();
  const res = await fetch(`${url}/rest/v1/${table}?${queryString}`, {
    method: "GET",
    headers: buildHeaders(serviceKey),
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase select (${table}) failed: ${res.status} ${text}`);
  }

  return (await res.json()) as T[];
}

export async function supabaseInsert<T>(
  table: string,
  payload: Record<string, unknown>
): Promise<T[]> {
  const { url, serviceKey } = getSupabaseConfig();
  const res = await fetch(`${url}/rest/v1/${table}`, {
    method: "POST",
    headers: buildHeaders(serviceKey, { Prefer: "return=representation" }),
    body: JSON.stringify(payload),
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase insert (${table}) failed: ${res.status} ${text}`);
  }

  return (await res.json()) as T[];
}

export async function supabaseUpdate<T>(
  table: string,
  filterQuery: string,
  payload: Record<string, unknown>
): Promise<T[]> {
  const { url, serviceKey } = getSupabaseConfig();
  const res = await fetch(`${url}/rest/v1/${table}?${filterQuery}`, {
    method: "PATCH",
    headers: buildHeaders(serviceKey, { Prefer: "return=representation" }),
    body: JSON.stringify(payload),
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase update (${table}) failed: ${res.status} ${text}`);
  }

  return (await res.json()) as T[];
}

export async function supabaseUpsert<T>(
  table: string,
  payload: Record<string, unknown>,
  onConflict: string
): Promise<T[]> {
  const { url, serviceKey } = getSupabaseConfig();
  const res = await fetch(
    `${url}/rest/v1/${table}?on_conflict=${encodeURIComponent(onConflict)}`,
    {
      method: "POST",
      headers: buildHeaders(serviceKey, {
        Prefer: "resolution=merge-duplicates,return=representation",
      }),
      body: JSON.stringify(payload),
      cache: "no-store",
    }
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase upsert (${table}) failed: ${res.status} ${text}`);
  }

  return (await res.json()) as T[];
}

export async function supabaseDelete(
  table: string,
  filterQuery: string
): Promise<void> {
  const { url, serviceKey } = getSupabaseConfig();
  const res = await fetch(`${url}/rest/v1/${table}?${filterQuery}`, {
    method: "DELETE",
    headers: buildHeaders(serviceKey),
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase delete (${table}) failed: ${res.status} ${text}`);
  }
}
