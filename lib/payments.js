// Online payment gateway integration point.
//
// No gateway is wired up yet: the school must register their own account
// (Razorpay, Cashfree, etc.) in the school's own name, with their own bank
// account -- not the developer's. Once they hand over live API keys, the
// real checkout call goes here. Every "Pay Now" button in the Parent Portal
// already calls this single function, so enabling online payments later is
// a matter of filling in this function, not restructuring the app.
//
// Expected future shape: kick off a checkout session with the gateway, and
// on success insert a row into `payments` with mode = 'Online' (ideally via
// a verified server-side webhook, not directly from the client).
export async function initiateOnlinePayment(studentId, term, headId, amount) {
  return {
    ok: false,
    message: "Online payments aren't enabled yet — please pay at the school office.",
  };
}
