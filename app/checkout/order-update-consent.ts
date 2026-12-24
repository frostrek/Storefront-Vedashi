export async function confirmsOrderUpdateCustomer(response: Response, customerId: string) {
    if (!response.ok) return false;

    const { success, data } = await response.json();
    return success === true && (data?.customer_id ?? data?.id) === customerId
        && !['admin', 'Super Admin', 'owner'].includes(data?.role);
}

export function takeOrderUpdateConsent(checkbox: Pick<HTMLInputElement, 'checked'> | null, wording?: string) {
    const checked = checkbox?.checked;
    if (checkbox) checkbox.checked = false;

    return checked && wording ? {
        whatsapp_order_updates: true,
        whatsapp_order_updates_wording: wording,
    } : {};
}
