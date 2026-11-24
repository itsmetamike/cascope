const CORS = { 'access-control-allow-origin': '*' }

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', ...CORS } })

export const html = (body: string) =>
  new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8' } })

export const text = (body: string, status: number) => new Response(body, { status })

export const preflight = () =>
  new Response(null, {
    headers: { ...CORS, 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST' },
  })
