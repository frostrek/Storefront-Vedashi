import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { POST } from '../app/api/internal/tosmi-chat-identity/route.ts';
import { confirmsOrderUpdateCustomer, takeOrderUpdateConsent } from '../app/checkout/order-update-consent.ts';

const shop = 'https://shop.vedashiherbals.com';

function identityRequest(site = shop) {
    return new Request(`${site}/account/chat-identity?backend=https://other.example`, {
        method: 'POST',
        headers: {
            Origin: site,
            'Content-Type': 'application/json',
            Cookie: 'other=example; access_token=fixture',
        },
        body: JSON.stringify({ nonce: 'N'.repeat(43) }),
    });
}

test('chat uses only the configured HTTPS API and does not follow redirects', async t => {
    process.env.NEXT_PUBLIC_TOSMI_STORE_ID = 'fixture';
    process.env.NEXT_PUBLIC_SITE_URL = shop;
    const fetch = t.mock.method(globalThis, 'fetch', async destination => {
        if (destination.hostname === new URL(shop).hostname) {
            return Response.json({ data: { assertion: 'fixture-assertion' } });
        }
        return new Response(null, { status: 302, headers: { Location: 'https://other.example' } });
    });

    for (const api of [shop, 'https://api.vedashiherbals.com/backend/']) {
        process.env.NEXT_PUBLIC_API_URL = api;
        const result = await POST(identityRequest());
        assert.deepEqual(await result.json(), { data: { assertion: api === shop ? 'fixture-assertion' : null } });
        const [destination, options] = fetch.mock.calls.at(-1).arguments;
        assert.equal(String(destination), `${api.replace(/\/$/, '')}/api/tosmi/chat-identity`);
        assert.equal(options.headers.Cookie, 'access_token=fixture');
        assert.equal(options.redirect, 'error');
    }
    assert.equal(fetch.mock.callCount(), 2);
});

test('chat returns null without forwarding to unsafe or unconfigured addresses', async t => {
    process.env.NEXT_PUBLIC_TOSMI_STORE_ID = 'fixture';
    const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({}));
    const cases = [
        [shop, undefined],
        [shop, 'not-a-url'],
        [shop, 'http://api.vedashiherbals.com'],
        [shop, 'https://other.example'],
        [shop, 'https://notvedashiherbals.com'],
        [shop, 'https://vedashiherbals.com.other.example'],
        [shop, 'https://example@api.vedashiherbals.com'],
        [shop, 'https://api.vedashiherbals.com/path?next=elsewhere'],
        ['https://shop.example.co.uk', 'https://other.co.uk'],
        ['https://shop.github.io', 'https://other.github.io'],
    ];

    for (const [site, api] of cases) {
        process.env.NEXT_PUBLIC_SITE_URL = site;
        if (api === undefined) delete process.env.NEXT_PUBLIC_API_URL;
        else process.env.NEXT_PUBLIC_API_URL = api;
        const result = await POST(identityRequest(site));
        assert.deepEqual(await result.json(), { data: { assertion: null } }, String(api));
    }
    assert.equal(fetch.mock.callCount(), 0);
});

test('the public chat path falls through to the existing account page with no store ID', async () => {
    delete process.env.NEXT_PUBLIC_TOSMI_STORE_ID;
    const { default: disabled } = await import('../next.config.ts?disabled');
    assert.ok(!(await disabled.rewrites()).some(rule => rule.source === '/account/chat-identity'));
    assert.ok(!existsSync(new URL('../app/account/chat-identity/route.ts', import.meta.url)));
    assert.ok(existsSync(new URL('../app/account/[[...tab]]/page.tsx', import.meta.url)));
    assert.equal((await POST(identityRequest())).status, 404);

    process.env.NEXT_PUBLIC_TOSMI_STORE_ID = 'fixture';
    const { default: enabled } = await import('../next.config.ts?enabled');
    assert.equal((await enabled.rewrites()).find(rule => rule.source === '/account/chat-identity')?.destination,
        '/api/internal/tosmi-chat-identity');
});

test('checkout requires a successful server response for the current customer', async () => {
    const body = { success: true, data: { customer_id: 'current' } };
    assert.equal(await confirmsOrderUpdateCustomer(Response.json(body), 'current'), true);
    assert.equal(await confirmsOrderUpdateCustomer(Response.json(body), 'cached'), false);
    assert.equal(await confirmsOrderUpdateCustomer(Response.json(body, { status: 401 }), 'current'), false);
    assert.equal(await confirmsOrderUpdateCustomer(Response.json({ success: false }), 'current'), false);
    assert.equal(await confirmsOrderUpdateCustomer(Response.json({
        success: true, data: { id: 'current', role: 'admin' },
    }), 'current'), false);
});

test('checkout consumes each tick once and clears it even without wording', () => {
    const checkbox = { checked: true };
    const wording = 'I agree to receive WhatsApp order updates.';
    assert.deepEqual(takeOrderUpdateConsent(checkbox, wording), {
        whatsapp_order_updates: true,
        whatsapp_order_updates_wording: wording,
    });
    assert.equal(checkbox.checked, false);
    assert.deepEqual(takeOrderUpdateConsent(checkbox, wording), {});
    checkbox.checked = true;
    assert.deepEqual(takeOrderUpdateConsent(checkbox), {});
    assert.equal(checkbox.checked, false);
});
