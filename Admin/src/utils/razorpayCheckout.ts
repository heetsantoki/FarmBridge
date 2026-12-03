import axios from "axios";

declare global {
  interface Window {
    Razorpay: any;
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.getElementById("razorpay-checkout-js");
    if (existing) {
      existing.addEventListener("load", () => resolve(true));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const script = document.createElement("script");
    script.id = "razorpay-checkout-js";
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export interface RazorpaySuccessResult {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  paymentInstrument: string;
}

export interface OpenRazorpayParams {
  amountINR: number;
  description: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  notes?: Record<string, string>;
}

export async function openRazorpayCheckout({
  amountINR,
  description,
  prefill,
  notes,
}: OpenRazorpayParams): Promise<RazorpaySuccessResult> {
  const token = localStorage.getItem("token") || localStorage.getItem("authToken");

  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) {
    throw new Error("Unable to load Razorpay Checkout SDK. Please check your internet connection.");
  }

  // 1. Create Razorpay Order on Backend
  const orderRes = await axios.post(
    "http://localhost:5000/api/payments/create-order",
    { amount: amountINR, notes },
    { headers: { Authorization: `Bearer ${token}` } }
  );

  const { orderId, amount, currency, keyId } = orderRes.data;

  // 2. Open Official Razorpay Checkout Popup
  return new Promise((resolve, reject) => {
    const options = {
      key: keyId,
      amount,
      currency: currency || "INR",
      name: "FarmBridge",
      description,
      order_id: orderId,
      prefill: {
        name: prefill?.name || "",
        email: prefill?.email || "",
        contact: prefill?.contact || "",
      },
      theme: {
        color: "#1E3F2D",
      },
      modal: {
        ondismiss: () => {
          reject(new Error("PAYMENT_CANCELLED"));
        },
      },
      handler: async (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        try {
          const verifyRes = await axios.post(
            "http://localhost:5000/api/payments/verify",
            response,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          resolve({
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
            paymentInstrument: verifyRes.data?.paymentInstrument || "Razorpay Online",
          });
        } catch (err: any) {
          reject(new Error(err.response?.data?.message || "Payment verification failed"));
        }
      },
    };

    const rzp = new window.Razorpay(options);
    rzp.on("payment.failed", (resp: any) => {
      reject(new Error(resp?.error?.description || "Payment failed in Razorpay"));
    });
    rzp.open();
  });
}
