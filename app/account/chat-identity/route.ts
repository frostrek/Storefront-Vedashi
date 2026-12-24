const noStore = { 'Cache-Control': 'no-store' };

function identityResponse(assertion: string | null = null, status = 200) {
    return Response.json({ data: { assertion } }, { status, headers: noStore });
}

function isNonce(value: unknown): value is string {
    return typeof value === 'string' && value.length === 43 && /^[A-Za-z0-9_-]+$/.test(value);
}

export async function POST(request: Request) {
    if (!process.env.NEXT_PUBLIC_TOSMI_STORE_ID?.trim()) return identityResponse(null, 404);

    const site = process.env.NEXT_PUBLIC_SITE_URL || 'https://vedashiherbals.com';
    const origin = request.headers.get('origin');
    if (!origin?.startsWith('https://') || !URL.canParse(site) || origin !== new URL(site).origin) {
        return identityResponse(null, 403);
    }

    const contentType = request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
    if (contentType !== 'application/json') return identityResponse(null, 400);

    const body = await request.json().catch(() => null);
    const nonce: unknown = body?.nonce;
    if (!isNonce(nonce) || Object.keys(body).length !== 1) return identityResponse(null, 400);

    const session = request.headers.get('cookie')?.match(/(?:^|;\s*)(access_token=[^;]+)/)?.[1];
    const backend = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/$/, '');
    if (!session || !backend) return identityResponse();

    try {
        const response = await fetch(`${backend}/api/tosmi/chat-identity`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Cookie: session, Origin: origin },
            body: JSON.stringify({ nonce }),
            cache: 'no-store',
            redirect: 'error',
            signal: AbortSignal.timeout(5_000),
        });
        if (!response.ok) return identityResponse();

        const { data } = await response.json();
        const assertion = data?.assertion;
        return identityResponse(typeof assertion === 'string' && assertion.length > 0 && assertion.length <= 2048
            ? assertion : null);
    } catch {
        return identityResponse();
    }
}
