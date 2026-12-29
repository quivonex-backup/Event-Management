import {
  ApiError,
  apiRequest,
  SESSION_KEYS,
  type SessionType,
} from "./client";

export type SupplierApprovalStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "BLOCKED"
  | null;

export type AuthUser = {
  id: number;
  email: string;
  phone: string;
  first_name: string;
  last_name: string;
  role: string;
  is_customer?: boolean;
  is_supplier?: boolean;
  supplier_status?: SupplierApprovalStatus;
  is_verified: boolean;
  photo?: string | null;
  photo_url?: string | null;
  date_joined?: string;
};

export type AuthSession = {
  access: string;
  refresh: string;
  user: AuthUser;
};

type LoginInput = {
  email: string;
  password: string;
};

type RegisterInput = {
  email: string;
  password: string;
  otp_token: string;
  full_name?: string;
  phone?: string;
};

type MessageResponse = {
  message: string;
};

type SendRegistrationOTPResponse = MessageResponse & {
  email: string;
  expires_in_seconds: number;
  resend_after_seconds: number;
};

type VerifyRegistrationOTPResponse = MessageResponse & {
  email: string;
  otp_token: string;
  otp_token_expires_at: string;
};

export function getSession(sessionType: SessionType): AuthSession | null {
  try {
    const stored = sessionStorage.getItem(SESSION_KEYS[sessionType]);

    if (!stored) return null;

    const data = JSON.parse(stored);

    if (
      typeof data?.access !== "string" ||
      typeof data.refresh !== "string" ||
      typeof data.user?.id !== "number"
    ) {
      return null;
    }

    return data as AuthSession;
  } catch {
    return null;
  }
}

export function clearSession(sessionType: SessionType): void {
  sessionStorage.removeItem(SESSION_KEYS[sessionType]);
}

export function saveSession(
  session: AuthSession,
  sessionType: SessionType = "user",
): void {
  sessionStorage.setItem(SESSION_KEYS[sessionType], JSON.stringify(session));
}

export async function login(
  input: LoginInput,
  sessionType: SessionType = "user",
): Promise<AuthSession> {
  const data = await apiRequest<AuthSession>("auth/login/", {
    method: "POST",
    body: {
      email: input.email.trim().toLowerCase(),
      password: input.password,
    },
  });

  if (
    typeof data?.access !== "string" ||
    typeof data.refresh !== "string" ||
    typeof data.user?.id !== "number"
  ) {
    throw new Error("The login service returned an unexpected response.");
  }

  if (data.user.role === "ADMIN") {
    throw new ApiError(
      "Admin accounts must sign in through the Admin Panel.",
      403,
    );
  }

  saveSession(data, sessionType);

  return data;
}

export async function logout(sessionType: SessionType = "user"): Promise<void> {
  const session = getSession(sessionType);

  if (session) {
    await apiRequest<MessageResponse>("auth/logout/", {
      method: "POST",
      session: sessionType,
      body: {
        refresh: session.refresh,
      },
    });
  }

  if (getSession(sessionType)?.refresh === session?.refresh) clearSession(sessionType);
}

const inFlightCurrentUser = new Map<SessionType, Promise<AuthUser>>();

export function getCurrentUser(
  sessionType: SessionType = "user",
  signal?: AbortSignal,
): Promise<AuthUser> {
  if (!signal) {
    const existing = inFlightCurrentUser.get(sessionType);
    if (existing) return existing;
    const request = apiRequest<AuthUser>("auth/me/", {
      session: sessionType,
    }).finally(() => {
      inFlightCurrentUser.delete(sessionType);
    });
    inFlightCurrentUser.set(sessionType, request);
    return request;
  }
  return apiRequest<AuthUser>("auth/me/", {
    session: sessionType,
    signal,
  });
}

export function updateAccount(
  patch: Partial<Pick<AuthUser, "first_name" | "last_name" | "phone">>,
  sessionType: SessionType = "user",
): Promise<AuthUser> {
  return apiRequest<AuthUser>("auth/me/", {
    method: "PATCH",
    session: sessionType,
    body: patch,
  });
}

export function uploadAccountPhoto(
  file: File,
  sessionType: SessionType = "user",
): Promise<AuthUser> {
  const form = new FormData();
  form.append("file", file);
  return apiRequest<AuthUser>("auth/me/photo/upload/", {
    method: "POST",
    session: sessionType,
    body: form,
  });
}

export function deleteAccountPhoto(
  sessionType: SessionType = "user",
): Promise<AuthUser> {
  return apiRequest<AuthUser>("auth/me/photo/delete/", {
    method: "POST",
    session: sessionType,
    body: {},
  });
}

export function sendVerificationOTP(
  sessionType: SessionType = "user",
): Promise<MessageResponse> {
  return apiRequest<MessageResponse>("auth/otp/send/", {
    method: "POST",
    session: sessionType,
    body: {},
  });
}

export function verifyAccountOTP(
  otp: string,
  sessionType: SessionType = "user",
): Promise<{ message: string; user: AuthUser }> {
  return apiRequest<{ message: string; user: AuthUser }>("auth/otp/verify/", {
    method: "POST",
    session: sessionType,
    body: { otp: otp.trim() },
  });
}

export function sendRegistrationOTP(
  email: string,
): Promise<SendRegistrationOTPResponse> {
  return apiRequest("auth/register/otp/send/", {
    method: "POST",
    body: {
      email: email.trim().toLowerCase(),
    },
  });
}

export function verifyRegistrationOTP(
  email: string,
  otp: string,
): Promise<VerifyRegistrationOTPResponse> {
  return apiRequest("auth/register/otp/verify/", {
    method: "POST",
    body: {
      email: email.trim().toLowerCase(),
      otp: otp.trim(),
    },
  });
}

export function registerAccount(input: RegisterInput): Promise<AuthUser> {
  return apiRequest("auth/register/", {
    method: "POST",
    body: {
      ...input,
      email: input.email.trim().toLowerCase(),
    },
  });
}

export function forgotPassword(email: string): Promise<MessageResponse> {
  return apiRequest("auth/password/forgot/", {
    method: "POST",
    body: {
      email: email.trim().toLowerCase(),
    },
  });
}

export function resetPassword(input: {
  email: string;
  otp: string;
  new_password: string;
}): Promise<MessageResponse> {
  return apiRequest("auth/password/reset/", {
    method: "POST",
    body: {
      ...input,
      email: input.email.trim().toLowerCase(),
      otp: input.otp.trim(),
    },
  });
}

export function changePassword(
  oldPassword: string,
  newPassword: string,
  sessionType: SessionType = "user",
): Promise<MessageResponse> {
  return apiRequest("auth/password/change/", {
    method: "POST",
    session: sessionType,
    body: {
      old_password: oldPassword,
      new_password: newPassword,
    },
  });
}
