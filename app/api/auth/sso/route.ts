import { NextRequest, NextResponse } from "next/server";
import axios from "axios";
import {
  readAccounts,
  writeAccounts,
  upsertActiveAccount,
  setToken,
  setRole,
  setCurrencyCookie,
  clearCurrencyCookie,
} from "@/lib/auth/accounts";
import { ACCESS_DENIED_PATH, isAdminRole } from "@/lib/auth/roles";
import { currencyCodeForToken } from "@/lib/auth/sessionCurrency";

const BASE = process.env.NEXT_PUBLIC_API_URL;

type Handoff = {
  token: string;
  userId: string;
  role?: string;
  label?: string;
};

/**
 * Arrive from the POS already signed in.
 *
 * The POS and this app authenticate against the same `/business/auth/login/pos`
 * endpoint, so a live POS session is already a valid session here — there is no
 * second account to log into, only a cookie to set. The POS asks the backend
 * for a 60-second single-use code, sends the browser to this route with it, and
 * this route redeems the code server-to-server for the session behind it.
 *
 * The code, not the token, travels in the URL on purpose: the token is good for
 * days, and a URL ends up in access logs and `Referer` headers. The code is
 * spent the first time it is redeemed and useless a minute later.
 *
 * Lives under `/api` so the middleware's matcher skips it — otherwise the
 * "no token on a non-public page" rule would bounce the handoff to `/login`
 * before it ever got the chance to set one.
 */
export const GET = async (req: NextRequest) => {
  const code = req.nextUrl.searchParams.get("code");

  // Every failure lands on the login form with a fixed marker the page turns
  // into a sentence. A reason read straight out of the URL would be an
  // open text slot on a trusted screen, so only the marker crosses.
  const failed = NextResponse.redirect(new URL("/login?error=sso", req.url));

  if (!code) return failed;

  let session: Handoff | undefined;
  try {
    const res = await axios.post(`${BASE}/business/auth/handoff/consume`, {
      code,
    });
    session = res.data?.data;
  } catch {
    // Expired, already spent, or the API is down — all the same to the person
    // holding the link: go back and start again.
    return failed;
  }

  if (!session?.token || !session.userId) return failed;

  // ── Role gate ──
  //
  // The same check the password login runs, for the same reason: a staff
  // account is a perfectly good POS session and still must not get a token
  // cookie here. Checked before anything is written, so a refusal leaves the
  // browser exactly as it arrived.
  if (!isAdminRole(session.role)) {
    return NextResponse.redirect(new URL(ACCESS_DENIED_PATH, req.url));
  }

  // Best-effort, and mirrors the login route: the switcher prefers a business
  // name and falls back to the login label when this fails.
  let businessName: string | undefined;
  try {
    const bizRes = await axios.get(`${BASE}/business/aboutBusiness`, {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    businessName = bizRes.data?.data?.business?.businessName ?? undefined;
  } catch {
    // non-fatal
  }

  const response = NextResponse.redirect(new URL("/dashboard", req.url));

  setToken(response, session.token);
  setRole(response, session.role);

  // This device may still hold the previous account's currency. Resolve the
  // incoming account's own so the first paint after the hop is right.
  const currencyCode = await currencyCodeForToken(session.token);
  if (currencyCode) {
    setCurrencyCookie(response, currencyCode);
  } else {
    clearCurrencyCookie(response);
  }

  // Record it in the switcher like a password login would, so hopping over
  // from the POS and signing in by hand leave the same trail.
  writeAccounts(
    response,
    upsertActiveAccount(readAccounts(req), {
      id: session.userId,
      label: session.label || "",
      businessName,
      role: session.role,
      token: session.token,
    }),
  );

  return response;
};
