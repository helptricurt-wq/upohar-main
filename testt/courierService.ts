
import { CourierStats, CourierProfile } from './types';

// Use Apache-hosted PHP proxy. Use absolute URL so dev server (localhost:3001) can reach PHP on Apache (port 80)
const apiBase = (typeof window !== 'undefined' && window.location.hostname === 'localhost' && window.location.port === '3001')
  ? 'http://localhost/testt/courier-proxy.php'
  : '/testt/courier-proxy.php';

export const checkCustomerReliability = async (phone: string): Promise<CourierStats | null> => {
  alert('Courier check triggered!');
  if (!phone || phone.length < 10) return null;
  const cleanPhone = phone.replace(/[^0-9]/g, '');

  try {
    const response = await fetch(apiBase, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: cleanPhone })
    });

    if (!response.ok) throw new Error("Backend connection failed");

    const json = await response.json();
    console.log('Raw courier proxy response:', json);

    // Normalize BDCourier API response into our internal shape
    if (json.status === 'success') {
      const data = json.data || {};
      const summary = data.summary || {};

      const totalOrders = Number(summary.total_parcel ?? 0);
      const totalSuccess = Number(summary.success_parcel ?? 0);
      const totalCancel = Number(
        summary.cancelled_parcel !== undefined
          ? summary.cancelled_parcel
          : Math.max(totalOrders - totalSuccess, 0)
      );

      // Build per-courier breakdown (pathao, steadfast, etc.)
      const couriersList: CourierProfile[] = [];
      for (const [key, value] of Object.entries(data)) {
        if (key === 'summary') continue;
        if (!value || typeof value !== 'object') continue;
        const anyVal: any = value;
        const name = anyVal.name || key;
        const tp = Number(anyVal.total_parcel ?? 0);
        const sp = Number(anyVal.success_parcel ?? 0);
        couriersList.push({
          courier: name,
          logo: anyVal.logo || '',
          total_orders: tp,
          total_success: sp,
          total_cancel: Number(anyVal.cancelled_parcel ?? (tp - sp))
        });
      }

      const successRate =
        summary.success_ratio !== undefined
          ? Number(summary.success_ratio)
          : totalOrders > 0
            ? (totalSuccess / totalOrders) * 100
            : 0;
      const isRisk = totalCancel > 2 && successRate < 70;

      const mappedResult = {
        phone: cleanPhone,
        couriers: couriersList,
        status: 'success',
        totalOrders,
        totalSuccess,
        totalCancel,
        successRate,
        isRisk,
        history:
          totalOrders > 0
            ? `Node.js Scan: Validated ${totalOrders} total transactions. Found ${totalCancel} breaches and ${totalSuccess} successful delivery protocols.`
            : `No prior transaction history found in the Node.js central database.`
      };
      console.log('Mapped courier result:', mappedResult);
      return mappedResult;
    } else if (json.status === 'error') {
      // Handle "Phone number not found" as 0 results
      return {
        phone: cleanPhone,
        couriers: [],
        status: 'success', // Treat as success for UI to render
        totalOrders: 0,
        totalSuccess: 0,
        totalCancel: 0,
        successRate: 0,
        isRisk: false,
        history: "No prior transaction history found via API."
      };
    }
    return null;
  } catch (error) {
    console.error("Courier Service Error:", error);
    return null;
  }
};
