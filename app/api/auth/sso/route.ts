import { NextRequest, NextResponse } from "next/server";
import axios from "axios";

import {
  readAccounts,
  writeAccounts,
  upsertActiveAccount,
  setRole,
  setToken,
  setCurrencyCookie,
  clearCurrencyCookie,
} from "@/lib/auth/accounts";

import { isAdminRole } from "@/lib/auth/roles";
import { sessionStatus } from "@/lib/auth/verifyAdmin";
import { currencyCodeForToken } from "@/lib/auth/sessionCurrency";

export const dynamic = "force-dynamic";

const BASE = process.env.NEXT_PUBLIC_API_URL;

type HandoffResponse = {
  status?: string;
  data?: {
    token?: string;
    userId?: string;
    role?: string;
    label?: string;
  };
};

type HandoffSession = {
  token: string;
  userId: string;
  role: string;
  label?: string;
};

// Redirect using a relative Location header to preserve the current domain.
const redirectTo = (path: string) =>
  new NextResponse(null, {
    status: 307,
    headers: {
      Location: path,
    },
  });

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");

  if (!code || !BASE) {
    return redirectTo("/login?error=sso");
  }

  let session: HandoffSession;

  // 1. Redeem the single-use handoff code.
  try {
    const res = await axios.post<HandoffResponse>(
      `${BASE}/business/auth/handoff/consume`,
      { code },
      {
        headers: {
          "Content-Type": "application/json",
          accept: "*/*",
          app: "user",
        },
        timeout: 10000,
      },
    );

    const data = res.data?.data;

    if (
      res.data?.status !== "success" ||
      typeof data?.token !== "string" ||
      !data.token ||
      typeof data.userId !== "string" ||
      !data.userId ||
      typeof data.role !== "string" ||
      !data.role
    ) {
      return redirectTo("/login?error=sso");
    }

    session = {
      token: data.token,
      userId: data.userId,
      role: data.role,
      label: data.label,
    };
  } catch (error) {
    console.error(
      "SSO handoff redemption failed:",
      axios.isAxiosError(error)
        ? (error.response?.data ?? error.message)
        : error,
    );

    return redirectTo("/login?error=sso");
  }

  // 2. Check whether the role is permitted in ReBuzz IQ.
  if (!isAdminRole(session.role)) {
    return redirectTo("/access-denied");
  }

  // 3. Verify the actual POS session.
  const status = await sessionStatus(session.token);

  if (status !== "ok") {
    if (status === "denied") {
      return redirectTo("/access-denied");
    }

    return redirectTo("/login?error=sso");
  }

  // 4. Fetch account information in parallel.
  const [currencyCode, businessName] = await Promise.all([
    currencyCodeForToken(session.token),

    axios
      .get(`${BASE}/business/aboutBusiness`, {
        headers: {
          Authorization: `Bearer ${session.token}`,
        },
        timeout: 10000,
      })
      .then(
        (res) => res.data?.data?.business?.businessName as string | undefined,
      )
      .catch(() => undefined),
  ]);

  // 5. Create the Backoffice session and redirect to dashboard.
  const response = redirectTo("/dashboard");

  setToken(response, session.token);
  setRole(response, session.role);

  if (currencyCode) {
    setCurrencyCookie(response, currencyCode);
  } else {
    clearCurrencyCookie(response);
  }

  // 6. Save the account and mark it as active.
  const updatedAccounts = upsertActiveAccount(readAccounts(req), {
    id: session.userId,
    label: session.label || "ReBuzz IQ account",
    businessName,
    role: session.role,
    token: session.token,
  });

  writeAccounts(response, updatedAccounts);

  return response;
}

// import { NextRequest, NextResponse } from "next/server";
// import axios from "axios";

// import {
//   readAccounts,
//   writeAccounts,
//   upsertActiveAccount,
//   setRole,
//   setToken,
//   setCurrencyCookie,
//   clearCurrencyCookie,
// } from "@/lib/auth/accounts";

// import { isAdminRole } from "@/lib/auth/roles";
// import { sessionStatus } from "@/lib/auth/verifyAdmin";
// import { currencyCodeForToken } from "@/lib/auth/sessionCurrency";

// export const dynamic = "force-dynamic";

// const BASE = process.env.NEXT_PUBLIC_API_URL;

// type HandoffResponse = {
//   status?: string;
//   data?: {
//     token?: string;
//     userId?: string;
//     role?: string;
//     label?: string;
//   };
// };

// type HandoffSession = {
//   token: string;
//   userId: string;
//   role: string;
//   label?: string;
// };

// export async function GET(req: NextRequest) {
//   const code = req.nextUrl.searchParams.get("code");

//   const redirect = (path: string) =>
//     NextResponse.redirect(new URL(path, req.url));

//   if (!code || !BASE) {
//     return redirect("/login?error=sso");
//   }

//   let session: HandoffSession;

//   // 1. Redeem the single-use handoff code.
//   try {
//     const res = await axios.post<HandoffResponse>(
//       `${BASE}/business/auth/handoff/consume`,
//       { code },
//       {
//         headers: {
//           "Content-Type": "application/json",
//           accept: "*/*",
//           app: "user",
//         },
//         timeout: 10000,
//       },
//     );

//     const data = res.data?.data;

//     if (
//       res.data?.status !== "success" ||
//       typeof data?.token !== "string" ||
//       !data.token ||
//       typeof data.userId !== "string" ||
//       !data.userId ||
//       typeof data.role !== "string" ||
//       !data.role
//     ) {
//       return redirect("/login?error=sso");
//     }

//     // Explicitly create a fully typed session after validation.
//     session = {
//       token: data.token,
//       userId: data.userId,
//       role: data.role,
//       label: data.label,
//     };
//   } catch (error) {
//     console.error(
//       "SSO handoff redemption failed:",
//       axios.isAxiosError(error)
//         ? (error.response?.data ?? error.message)
//         : error,
//     );

//     return redirect("/login?error=sso");
//   }

//   // 2. Check whether the role is permitted in ReBuzz IQ.
//   if (!isAdminRole(session.role)) {
//     return redirect("/access-denied");
//   }

//   // 3. Verify the actual POS session.
//   const status = await sessionStatus(session.token);

//   if (status !== "ok") {
//     if (status === "denied") {
//       return redirect("/access-denied");
//     }

//     return redirect("/login?error=sso");
//   }

//   // 4. Fetch account information in parallel.
//   const [currencyCode, businessName] = await Promise.all([
//     currencyCodeForToken(session.token),

//     axios
//       .get(`${BASE}/business/aboutBusiness`, {
//         headers: {
//           Authorization: `Bearer ${session.token}`,
//         },
//         timeout: 10000,
//       })
//       .then(
//         (res) => res.data?.data?.business?.businessName as string | undefined,
//       )
//       .catch(() => undefined),
//   ]);

//   // 5. Create the Backoffice session.
//   const response = NextResponse.redirect(new URL("/dashboard", req.url));

//   setToken(response, session.token);
//   setRole(response, session.role);

//   if (currencyCode) {
//     setCurrencyCookie(response, currencyCode);
//   } else {
//     clearCurrencyCookie(response);
//   }

//   // 6. Save the account and mark it as active.
//   const updatedAccounts = upsertActiveAccount(readAccounts(req), {
//     id: session.userId,
//     label: session.label || "ReBuzz IQ account",
//     businessName,
//     role: session.role,
//     token: session.token,
//   });

//   writeAccounts(response, updatedAccounts);

//   return response;
// }
